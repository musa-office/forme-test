import Stripe from 'stripe';
import { STRIPE_SECRET_KEY } from 'astro:env/server';
import { STRIPE } from './config';

/**
 * The Stripe client.
 *
 * Created lazily and cached. Lazily because the module graph must stay
 * importable with no keys — `src/lib/stripe/config.ts` is read by the
 * prerendered checkout page, and constructing a client at module scope would
 * throw during `astro build` on a credential-free machine, which is exactly
 * the build Demo Mode exists to protect.
 *
 * On Cloudflare Workers each isolate gets its own instance; that is fine, the
 * client is a thin HTTP wrapper with no connection pool to share.
 */

let client: Stripe | null = null;

export function getStripe(): Stripe {
  if (client) return client;

  if (!STRIPE_SECRET_KEY) {
    // Callers are expected to check isDemoMode() first. Reaching here means a
    // code path skipped that check, so fail loudly rather than returning a
    // client that 401s on every call.
    throw new Error('getStripe() called without STRIPE_SECRET_KEY. Check isDemoMode() first.');
  }

  client = new Stripe(STRIPE_SECRET_KEY, {
    apiVersion: STRIPE.apiVersion,
    // Workers and other edge runtimes have no Node http module; the fetch
    // client is the portable one and works on Node too.
    httpClient: Stripe.createFetchHttpClient(),
    appInfo: {
      name: 'Forme (Astro theme)',
      version: '1.0.0',
    },
    // Stripe's own retry handling. Network blips on session creation would
    // otherwise surface to the shopper as a failed checkout.
    maxNetworkRetries: 2,
  });

  return client;
}

/**
 * Turns a Stripe error into something safe to show a shopper.
 *
 * Stripe's raw messages sometimes contain account-level detail ("No such
 * price: price_123"), which is useful in a log and wrong in a checkout panel.
 * Card errors are the exception — those messages are written for shoppers and
 * are more helpful than anything generic.
 */
export function toPublicError(error: unknown): string {
  if (error instanceof Stripe.errors.StripeCardError) {
    return error.message;
  }
  if (error instanceof Stripe.errors.StripeInvalidRequestError) {
    return 'This order could not be started. Please try again, or contact us if it keeps happening.';
  }
  if (error instanceof Stripe.errors.StripeConnectionError) {
    return 'Could not reach the payment provider. Please try again in a moment.';
  }
  return 'Something went wrong starting your payment. Please try again.';
}
