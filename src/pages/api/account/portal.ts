import type { APIRoute } from 'astro';
import { getSession } from '@/lib/account/session';
import { getStripe, toPublicError } from '@/lib/stripe/client';
import { isDemoMode } from '@/lib/stripe/config';

/**
 * POST /api/account/portal
 *
 * Hands the customer to Stripe's Customer Portal — where they can see every
 * invoice, download receipts, update their billing details and manage saved
 * payment methods.
 *
 * This theme deliberately does NOT rebuild any of that. Payment methods and
 * invoices are Stripe's data; reimplementing the screens would mean a second
 * copy that drifts, and handling card details again after the checkout was
 * carefully arranged not to.
 *
 * The customer is matched by the email on their session. If Stripe has no
 * customer with that address the portal cannot be opened — which is correct:
 * someone who has never bought anything has nothing to manage.
 */
export const prerender = false;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export const POST: APIRoute = async ({ cookies, request }) => {
  const session = await getSession(cookies);
  if (!session) return json({ error: 'Not signed in.' }, 401);

  if (isDemoMode()) {
    return json({ error: 'Stripe is not configured, so the billing portal is unavailable.' }, 503);
  }

  try {
    const stripe = getStripe();

    // Look the customer up by the email the session proves control of. The
    // session is the authorisation; Stripe's id is never accepted from the
    // client, which would let anyone open anyone's portal.
    const customers = await stripe.customers.list({ email: session.email, limit: 1 });
    const customer = customers.data[0];

    if (!customer) {
      return json({ error: 'No orders found for this address yet.' }, 404);
    }

    const portal = await stripe.billingPortal.sessions.create({
      customer: customer.id,
      return_url: new URL('/account', request.url).href,
    });

    return json({ url: portal.url });
  } catch (error) {
    console.error('[account] Could not open the billing portal:', error);
    return json({ error: toPublicError(error) }, 502);
  }
};
