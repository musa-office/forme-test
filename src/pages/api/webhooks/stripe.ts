import type { APIRoute } from 'astro';
import Stripe from 'stripe';
import { STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET } from 'astro:env/server';
import { getStripe } from '@/lib/stripe/client';
import { getOrderStore, orderReference, setKVBinding } from '@/lib/orders/store';
import type { Order, OrderLine } from '@/lib/orders/types';

/**
 * POST /api/webhooks/stripe
 *
 * Where everything that must happen after a successful payment happens.
 *
 * Stripe calls this; the shopper never does. That is the whole point: a
 * shopper can close the tab the instant they pay, so `/order-confirmation`
 * cannot be trusted to run. Stripe retries this endpoint until it gets a 2xx,
 * which makes it the only place a side effect will reliably occur.
 *
 * Three rules for anything added here:
 *
 *   1. **Verify the signature first.** An unverified webhook is an open door
 *      to anyone who can guess the URL — and the URL is in the client bundle's
 *      sibling routes, so assume it is known.
 *   2. **Be idempotent.** Stripe *will* deliver the same event twice. Check
 *      the event ledger before doing anything that cannot be repeated.
 *   3. **Answer 2xx quickly.** Slow handlers get retried on top of themselves.
 *      Long work belongs in a queue, not in the response path.
 */
export const prerender = false;

/** Events this handler acts on. Anything else is acknowledged and ignored. */
const HANDLED = new Set<Stripe.Event['type']>([
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'charge.refunded',
]);

export const POST: APIRoute = async ({ request, locals }) => {
  // Note this checks the SECRET key, not isDemoMode(). Demo Mode also requires
  // a publishable key, which is a browser concern — a webhook has nothing to do
  // with it, and tying the two together would take the endpoint down on a
  // server whose only missing value is one the server never uses.
  if (!STRIPE_SECRET_KEY) {
    return new Response('Stripe is not configured.', { status: 503 });
  }

  if (!STRIPE_WEBHOOK_SECRET) {
    // Refusing is deliberate. Processing unverified events because the secret
    // is missing would be worse than not processing them at all.
    console.error('[webhook] STRIPE_WEBHOOK_SECRET is not set — rejecting.');
    return new Response('Webhook secret not configured.', { status: 503 });
  }

  const signature = request.headers.get('stripe-signature');
  if (!signature) return new Response('Missing stripe-signature header.', { status: 400 });

  // The RAW body. Parsing to JSON and re-serialising changes the bytes and the
  // signature will not match — this is the single most common way to get a
  // webhook endpoint that "mysteriously" always 400s.
  const payload = await request.text();

  let event: Stripe.Event;
  try {
    const stripe = getStripe();
    // constructEventAsync + SubtleCrypto, not constructEvent: Cloudflare
    // Workers and other edge runtimes have no Node crypto module, and the
    // synchronous version silently depends on it.
    event = await stripe.webhooks.constructEventAsync(
      payload,
      signature,
      STRIPE_WEBHOOK_SECRET,
      undefined,
      Stripe.createSubtleCryptoProvider(),
    );
  } catch (error) {
    // 400, not 500: a bad signature is the caller's problem and Stripe should
    // not retry it.
    console.error('[webhook] Signature verification failed:', error);
    return new Response('Invalid signature.', { status: 400 });
  }

  // Cloudflare exposes bindings per request, so hand KV to the store here.
  const runtime = (locals as { runtime?: { env?: Record<string, unknown> } }).runtime;
  if (runtime?.env?.ORDERS) setKVBinding(runtime.env.ORDERS);

  const store = getOrderStore();

  // Idempotency, read-only. With ORDER_STORE=none this always returns false —
  // see the note in store.ts about what that means for non-repeatable side
  // effects.
  if (await store.seenEvent(event.id)) {
    return new Response('Already processed.', { status: 200 });
  }

  try {
    if (HANDLED.has(event.type)) {
      await handleEvent(event, store);
    }
  } catch (error) {
    // 500 asks Stripe to retry — and the event is deliberately NOT marked
    // handled, so the retry actually runs. Marking it before the handler would
    // poison the retry: Stripe redelivers, the ledger says "already done", and
    // a paid order is silently never recorded.
    console.error(`[webhook] Handler failed for ${event.type} (${event.id}):`, error);
    return new Response('Handler error.', { status: 500 });
  }

  // Only now, once the work has actually succeeded.
  await store.markEventHandled(event.id);

  return new Response('OK', { status: 200 });
};

async function handleEvent(event: Stripe.Event, store: ReturnType<typeof getOrderStore>): Promise<void> {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded': {
      const session = event.data.object;

      // A completed session is not necessarily a paid one: bank debits and
      // vouchers complete first and pay later, and arrive again as
      // async_payment_succeeded. Fulfilling on `completed` alone ships goods
      // for payments that can still fail.
      if (session.payment_status !== 'paid') {
        console.info(`[webhook] Session ${session.id} completed but is ${session.payment_status}; waiting.`);
        return;
      }

      const order = await buildOrder(session);
      await store.save(order);
      await fulfil(order);
      return;
    }

    case 'checkout.session.async_payment_failed': {
      const session = event.data.object;
      const existing = await store.get(session.id);
      if (existing) await store.save({ ...existing, status: 'cancelled' });
      return;
    }

    case 'charge.refunded': {
      const charge = event.data.object;
      const paymentIntentId = typeof charge.payment_intent === 'string' ? charge.payment_intent : null;
      if (!paymentIntentId) return;

      // A charge carries no session id, so the session has to be found by its
      // payment intent. (Reading `charge.metadata.session_id` looks tidier and
      // silently never matches — session metadata is not copied onto charges.)
      const sessions = await getStripe().checkout.sessions.list({
        payment_intent: paymentIntentId,
        limit: 1,
      });
      const sessionId = sessions.data[0]?.id;
      if (!sessionId) return;

      const existing = await store.get(sessionId);
      if (existing) await store.save({ ...existing, status: 'refunded' });
      return;
    }
  }
}

/** Expands the session into the theme's own order shape. */
async function buildOrder(session: Stripe.Checkout.Session): Promise<Order> {
  const stripe = getStripe();

  // The session on the event has no line items; they must be fetched.
  const lineItems = await stripe.checkout.sessions.listLineItems(session.id, { limit: 100 });

  const lines: OrderLine[] = lineItems.data.map((item) => ({
    slug: (item.price?.product as Stripe.Product | undefined)?.metadata?.slug ?? '',
    name: item.description ?? '',
    quantity: item.quantity ?? 1,
    unitPrice: item.price?.unit_amount ?? 0,
    lineTotal: item.amount_total,
  }));

  const address = session.collected_information?.shipping_details?.address ?? null;

  return {
    id: session.id,
    reference: orderReference(session.id),
    status: 'paid',
    createdAt: new Date(session.created * 1000).toISOString(),
    email: session.customer_details?.email ?? null,
    customerName: session.collected_information?.shipping_details?.name ?? session.customer_details?.name ?? null,
    lines,
    subtotal: session.amount_subtotal ?? 0,
    delivery: session.total_details?.amount_shipping ?? 0,
    total: session.amount_total ?? 0,
    currency: (session.currency ?? 'eur').toUpperCase(),
    shippingAddress: address
      ? [address.line1, address.line2, address.city, address.postal_code, address.country]
          .filter(Boolean)
          .join(', ')
      : null,
    deliveryMethod: typeof session.metadata?.delivery_method === 'string' ? session.metadata.delivery_method : null,
    paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : null,
    customerId: typeof session.customer === 'string' ? session.customer : null,
  };
}

/**
 * Fulfilment.
 *
 * Empty by design — what "fulfil" means is specific to the shop, and guessing
 * would be worse than leaving it obvious where the work goes.
 *
 * ADD YOUR WORK HERE, not on /order-confirmation. That page is a receipt the
 * shopper may never load.
 *
 * Anything NOT naturally repeatable — sending an email, decrementing stock,
 * issuing a coupon, calling a warehouse — needs `ORDER_STORE` set to something
 * that can remember event ids. With the default `none`, `seenEvent` always
 * returns false and a Stripe retry will run this function again.
 */
async function fulfil(order: Order): Promise<void> {
  console.info(
    `[webhook] Order ${order.reference} paid — ${order.lines.length} line(s), ${order.total} ${order.currency}.`,
  );

  // Examples of what belongs here:
  //   await sendConfirmationEmail(order);
  //   await decrementStock(order.lines);
  //   await notifyFulfilmentPartner(order);
}
