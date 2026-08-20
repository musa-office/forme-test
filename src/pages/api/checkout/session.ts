import type { APIRoute } from 'astro';
import type Stripe from 'stripe';
import { parseLines, priceOrder } from '@/lib/commerce/pricing';
import { isDemoMode, STRIPE, stripeUnavailableReason } from '@/lib/stripe/config';
import { getStripe, toPublicError } from '@/lib/stripe/client';
import { toLineItems, toMetadata, toShippingOptions } from '@/lib/stripe/line-items';

/**
 * Where the theme will ship to. Stripe validates the shopper's address against
 * this list, so it is also the shop's delivery policy in one place.
 * Mirrors the country list on the checkout form.
 */
const ALLOWED_COUNTRIES: Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[] =
  ['GB', 'DE', 'FR', 'NL', 'BE', 'CH', 'AT', 'SE', 'DK', 'IE'];

/**
 * POST /api/checkout/session
 *
 * The payment seam. The browser posts what it wants to buy; this route decides
 * what that costs and returns whatever the payment step needs to render.
 *
 * M8 ships the Demo Mode half: with no Stripe keys, it returns a fully priced
 * order and `mode: "demo"`, so the entire checkout is clickable and testable
 * without credentials. M9 adds the branch that turns the same priced order
 * into a Stripe Checkout Session and returns a client secret.
 *
 * The contract does not change between the two — which is the point of doing
 * it in this order. The client already handles both shapes.
 */
export const prerender = false;

interface RequestBody {
  lines?: unknown;
  deliveryMethod?: unknown;
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      // A pricing response is per-request and must never be cached by a CDN
      // sitting in front of this route.
      'Cache-Control': 'no-store',
    },
  });
}

export const POST: APIRoute = async ({ request }) => {
  let body: RequestBody;
  try {
    body = (await request.json()) as RequestBody;
  } catch {
    return json({ error: 'Malformed request body.' }, 400);
  }

  // Everything from here is treated as hostile input — see pricing.ts.
  const lines = parseLines(body.lines);
  if (lines.length === 0) {
    return json({ error: 'Your cart is empty.' }, 400);
  }

  const deliveryMethod = body.deliveryMethod === 'express' ? 'express' : 'standard';
  const order = await priceOrder(lines, { deliveryMethod });

  if (order.lines.length === 0) {
    return json({ error: 'None of these pieces are available any more.', rejected: order.rejected }, 409);
  }

  if (isDemoMode()) {
    // Not an error: this is the theme's supported no-credentials state. The
    // reason is included so a developer who *meant* to configure Stripe can
    // see why they did not.
    return json({
      mode: 'demo',
      reason: stripeUnavailableReason(),
      order,
    });
  }

  // ── Stripe ──────────────────────────────────────────────────────────
  //
  // Keys are present, but they may still be wrong — most often a test secret
  // key paired with a live publishable key. Stripe's own error for that is
  // opaque from the client side, so catch it here where the reason can be
  // stated plainly in the server log.
  const misconfigured = stripeUnavailableReason();
  if (misconfigured) {
    console.error('[checkout] Stripe is misconfigured:', misconfigured);
    return json({ error: 'Payment is not correctly configured on this site.', reason: misconfigured }, 500);
  }

  const siteUrl = new URL(request.url).origin;

  try {
    const stripe = getStripe();

    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      // `embedded_page` keeps the shopper on this theme's checkout;
      // `hosted_page` redirects to checkout.stripe.com. Both are supported
      // because a buyer may prefer the hosted page's built-in localisation and
      // wallet support.
      //
      // NOTE THE `_page` SUFFIX. Stripe renamed these values — the older
      // `embedded` / `hosted`, which most tutorials still show, are rejected
      // outright by API version 2026-07-29.dahlia. The theme's own
      // STRIPE_CHECKOUT_MODE keeps the short names because they read better in
      // a .env file; this is the one place they are translated.
      ui_mode: STRIPE.checkoutMode === 'hosted' ? 'hosted_page' : 'embedded_page',

      line_items: toLineItems(order, { siteUrl }),
      shipping_options: toShippingOptions(order, deliveryMethod),

      // Stripe Tax is opt-in: it throws unless an origin address and
      // registrations are configured in the dashboard first.
      automatic_tax: { enabled: STRIPE.automaticTax },

      // Always create a Customer, rather than Stripe's `if_required` default.
      //
      // Without one there is nothing for the Customer Portal to open and
      // nothing to look an order history up against — a shopper could pay
      // successfully and then find an empty account page, which is what
      // happened the first time this was tested with real keys.
      //
      // It also means a returning shopper's receipts collect under one
      // customer instead of scattering across unlinked payments.
      customer_creation: 'always',

      // Let a shopper enter a Stripe-managed promotion code. The theme's own
      // demo codes are cosmetic and deliberately not honoured here — a
      // discount that came from localStorage is not a discount.
      allow_promotion_codes: true,

      shipping_address_collection: {
        allowed_countries: ALLOWED_COUNTRIES,
      },

      metadata: toMetadata(order, { delivery_method: deliveryMethod }),

      ...(STRIPE.checkoutMode === 'hosted'
        ? {
            success_url: `${siteUrl}/order-confirmation?session_id={CHECKOUT_SESSION_ID}`,
            cancel_url: `${siteUrl}/checkout`,
          }
        : {
            // Embedded mode returns here after payment. Stripe substitutes the
            // session id into the placeholder.
            return_url: `${siteUrl}/order-confirmation?session_id={CHECKOUT_SESSION_ID}`,
          }),
    });

    return json({
      mode: STRIPE.checkoutMode === 'hosted' ? 'hosted' : 'embedded',
      clientSecret: session.client_secret,
      // Only used by hosted mode; harmless to include either way.
      url: session.url,
      order,
    });
  } catch (error) {
    // The full error goes to the server log where an operator can see it; the
    // shopper gets something readable and non-revealing.
    console.error('[checkout] Stripe session creation failed:', error);
    return json({ error: toPublicError(error) }, 502);
  }
};
