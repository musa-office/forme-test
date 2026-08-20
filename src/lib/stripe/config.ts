import { STRIPE_SECRET_KEY, STRIPE_CHECKOUT_MODE, STRIPE_AUTOMATIC_TAX } from 'astro:env/server';
import { PUBLIC_STRIPE_PUBLISHABLE_KEY } from 'astro:env/client';

/**
 * Stripe configuration and **Demo Mode**.
 *
 * The theme has to be fully browsable, add-to-cart-able and checkout-able with
 * an empty `.env`. A buyer evaluating it, a designer restyling it, and CI all
 * need `npm run build` to succeed without credentials — so nothing in the
 * prerendered path may touch Stripe, and the checkout must degrade to
 * something honest rather than something broken.
 *
 * Demo Mode is therefore not a flag anyone sets. It is simply the absence of
 * keys, detected here and nowhere else.
 */

/** True when Stripe is configured well enough to create a real session. */
export function isStripeConfigured(): boolean {
  return Boolean(STRIPE_SECRET_KEY && PUBLIC_STRIPE_PUBLISHABLE_KEY);
}

/** True when the theme should show its demo checkout instead. */
export function isDemoMode(): boolean {
  return !isStripeConfigured();
}

/**
 * Guard for server routes. Returns a reason when Stripe cannot be used, so the
 * endpoint can answer with something a developer can act on instead of a 500.
 */
export function stripeUnavailableReason(): string | null {
  if (!STRIPE_SECRET_KEY && !PUBLIC_STRIPE_PUBLISHABLE_KEY) {
    return 'No Stripe keys configured. Set STRIPE_SECRET_KEY and PUBLIC_STRIPE_PUBLISHABLE_KEY in .env — see docs/STRIPE_SETUP.md.';
  }
  if (!STRIPE_SECRET_KEY) return 'STRIPE_SECRET_KEY is not set.';
  if (!PUBLIC_STRIPE_PUBLISHABLE_KEY) return 'PUBLIC_STRIPE_PUBLISHABLE_KEY is not set.';

  // A publishable key in the browser and a secret key from a different account
  // fails in a way that is very hard to read from the client, so catch the
  // common live/test mismatch here.
  const secretMode = STRIPE_SECRET_KEY.startsWith('sk_live_') ? 'live' : 'test';
  const publicMode = PUBLIC_STRIPE_PUBLISHABLE_KEY.startsWith('pk_live_') ? 'live' : 'test';
  if (secretMode !== publicMode) {
    return `Stripe key mismatch: secret key is ${secretMode} mode but the publishable key is ${publicMode} mode.`;
  }

  return null;
}

export const STRIPE = {
  /**
   * `embedded` mounts Stripe's payment UI inside this theme's own checkout
   * step; `hosted` redirects to checkout.stripe.com. Embedded keeps the
   * shopper on the theme's design, which is the point of buying a theme.
   */
  checkoutMode: STRIPE_CHECKOUT_MODE,

  /**
   * Off by default. Stripe Tax needs an origin address and tax registrations
   * configured in the dashboard first; enabling it before that makes every
   * session creation throw.
   */
  automaticTax: STRIPE_AUTOMATIC_TAX,

  /**
   * Pinned so a Stripe-side API change cannot alter behaviour on a redeploy.
   *
   * This must match the version the installed SDK's types are generated
   * against — `stripe@22` ships `2026-07-29.dahlia`. Pinning an older string
   * type-checks but makes the runtime and the types disagree, which shows up
   * as fields that exist in one and not the other. When upgrading the SDK,
   * update this together with it and re-read Stripe's changelog.
   */
  apiVersion: '2026-07-29.dahlia' as const,
} as const;
