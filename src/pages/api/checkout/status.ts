import type { APIRoute } from 'astro';
import { getStripe, toPublicError } from '@/lib/stripe/client';
import { isDemoMode } from '@/lib/stripe/config';

/**
 * GET /api/checkout/status?session_id=cs_…
 *
 * Reads a completed Checkout Session back so the receipt can show what was
 * bought. Called by /order-confirmation.
 *
 * **This is a read. It fulfils nothing.** The receipt page is allowed to be
 * missed entirely — a shopper can close the tab the moment Stripe redirects —
 * so anything that must happen after payment belongs to the webhook (M10).
 *
 * Only a narrow projection of the session is returned. The raw object carries
 * payment-intent ids, customer ids and internal metadata that a receipt has no
 * use for and that should not be handed to a browser on the strength of a
 * guessable-looking id.
 */
export const prerender = false;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export const GET: APIRoute = async ({ url }) => {
  const sessionId = url.searchParams.get('session_id');

  // Stripe session ids are `cs_` followed by an opaque string. Checking the
  // shape avoids turning a typo into an API call.
  if (!sessionId || !/^cs_[A-Za-z0-9_]{10,120}$/.test(sessionId)) {
    return json({ error: 'Missing or malformed session id.' }, 400);
  }

  if (isDemoMode()) {
    return json({ error: 'Stripe is not configured.' }, 503);
  }

  try {
    const session = await getStripe().checkout.sessions.retrieve(sessionId, {
      expand: ['line_items'],
    });

    // An unpaid session means the shopper reached the receipt without
    // completing payment — say so rather than showing a confirmation.
    const paid = session.payment_status === 'paid' || session.status === 'complete';

    return json({
      paid,
      status: session.status,
      paymentStatus: session.payment_status,
      email: session.customer_details?.email ?? null,
      amountTotal: session.amount_total,
      currency: session.currency,
      lines:
        session.line_items?.data.map((item) => ({
          name: item.description,
          quantity: item.quantity,
          amount: item.amount_total,
        })) ?? [],
    });
  } catch (error) {
    console.error('[checkout] Could not retrieve session:', error);
    return json({ error: toPublicError(error) }, 502);
  }
};
