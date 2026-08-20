import type Stripe from 'stripe';
import { getStripe } from '@/lib/stripe/client';
import { isDemoMode } from '@/lib/stripe/config';
import { orderReference } from './store';
import type { Order, OrderLine } from './types';

/**
 * Reads a customer's order history straight from Stripe.
 *
 * This is what makes `ORDER_STORE=none` — the default — mean something. The
 * claim is "Stripe is the system of record"; without this the account page
 * could only offer a link to the billing portal, so a shopper who had just
 * paid saw an empty page and no evidence their order existed.
 *
 * Read-only, and slower than a local store (two API calls). A shop with real
 * traffic should set `ORDER_STORE=kv` and let the webhook maintain an index;
 * this is the no-infrastructure path, not the fast one.
 */

const MAX_SESSIONS = 20;

/** Turns one paid Checkout Session into an Order. */
function toOrder(session: Stripe.Checkout.Session, fallbackEmail?: string): Order {
  const lines: OrderLine[] =
    session.line_items?.data.map((item) => {
      // The slug was written into product metadata when the session was
      // created, so a line can be linked back to its catalog entry. It only
      // arrives when `data.line_items.price.product` was expanded.
      const product = item.price?.product;
      const slug = typeof product === 'object' && product && !('deleted' in product) ? (product.metadata?.slug ?? '') : '';

      return {
        slug,
        name: item.description ?? '',
        quantity: item.quantity ?? 1,
        unitPrice: item.price?.unit_amount ?? 0,
        lineTotal: item.amount_total,
      };
    }) ?? [];

  const address = session.collected_information?.shipping_details?.address ?? null;

  return {
    id: session.id,
    reference: orderReference(session.id),
    status: 'paid',
    createdAt: new Date(session.created * 1000).toISOString(),
    email: session.customer_details?.email ?? fallbackEmail ?? null,
    customerName: session.collected_information?.shipping_details?.name ?? null,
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
    deliveryMethod:
      typeof session.metadata?.delivery_method === 'string' ? session.metadata.delivery_method : null,
    paymentIntentId: typeof session.payment_intent === 'string' ? session.payment_intent : null,
    customerId: typeof session.customer === 'string' ? session.customer : null,
  };
}

/** Fetches a single order from Stripe. Does NOT check who it belongs to. */
export async function orderFromStripe(sessionId: string): Promise<Order | null> {
  if (isDemoMode()) return null;

  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId, {
      // `price.product` carries the slug, which is what lets the detail page
      // show a thumbnail and link back to the product.
      expand: ['line_items.data.price.product'],
    });
    if (session.payment_status !== 'paid') return null;
    return toOrder(session);
  } catch {
    // A non-existent id throws; that is a "not found", not a server error.
    return null;
  }
}

export async function ordersFromStripe(email: string, limit = 10): Promise<Order[]> {
  if (isDemoMode()) return [];

  const stripe = getStripe();

  // Sessions cannot be filtered by email, only by customer — so the customer
  // has to be resolved first. This is why the checkout sets
  // `customer_creation: 'always'`.
  const customers = await stripe.customers.list({ email: email.toLowerCase(), limit: 1 });
  const customer = customers.data[0];
  if (!customer) return [];

  const sessions = await stripe.checkout.sessions.list({
    customer: customer.id,
    limit: MAX_SESSIONS,
    expand: ['data.line_items'],
  });

  return sessions.data
    .filter((session) => session.payment_status === 'paid')
    .slice(0, limit)
    .map((session) => toOrder(session, email));
}
