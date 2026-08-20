# Stripe setup

The theme works with no Stripe account at all — that is Demo Mode, and it is
the supported state for evaluating, designing and building. This is what to do
when you want to take real money.

## 1. Keys

Stripe Dashboard → **Developers → API keys**. Copy both:

```bash
cp .env.example .env
```

```
STRIPE_SECRET_KEY=sk_test_…
PUBLIC_STRIPE_PUBLISHABLE_KEY=pk_test_…
```

Stay on test keys until the whole flow works. Test card `4242 4242 4242 4242`,
any future expiry, any CVC.

**Both keys must be from the same account and the same mode.** A test secret
key with a live publishable key is the most common setup mistake and produces
an error that is unreadable from the browser, so the checkout refuses to start
and logs the exact reason instead.

### Two different lifetimes — this catches people out

| Variable | Read | Changing it |
|---|---|---|
| `PUBLIC_*` | **Build time**, inlined into the browser bundle | Requires a **rebuild** |
| everything else | **Runtime**, from the process environment | Restart is enough |

The standalone Node server (`node ./dist/server/entry.mjs`) does **not** read
`.env`. Your host supplies the runtime variables — Vercel, Netlify and
Cloudflare all have an environment-variables panel. `astro dev` and
`astro build` do read `.env`.

## 2. Check it worked

```bash
npm run build && npm run preview
```

Add something to the cart, go to checkout, reach the payment step. You should
see Stripe's payment form rather than the "Demo mode" notice.

If something is wrong, the server log says what. The shopper never sees key
material — Stripe's own errors are translated to plain messages in
`src/lib/stripe/client.ts`.

## 3. Webhooks (M10)

```bash
stripe listen --forward-to localhost:4321/api/webhooks/stripe
```

That prints a signing secret (`whsec_…`) — put it in `STRIPE_WEBHOOK_SECRET`.
In production, create the endpoint in Dashboard → Developers → Webhooks and use
the secret it gives you there.

Without the secret the endpoint rejects everything, which is deliberate: an
unverified webhook is an open door to anyone who can guess the URL.

## 4. Going live

- Swap both keys for `sk_live_` / `pk_live_` and **rebuild** (the publishable
  key is baked in).
- Create a live-mode webhook endpoint; test and live secrets are different.
- Set your shipping countries in `ALLOWED_COUNTRIES`
  (`src/pages/api/checkout/session.ts`) — Stripe validates addresses against
  this list, so it is your delivery policy in one place.
- Decide about tax. `STRIPE_AUTOMATIC_TAX=true` needs an origin address and tax
  registrations configured in the dashboard first; enabling it before that
  makes every session creation fail.

## How the money is decided

Worth understanding before changing anything in `src/lib/commerce/pricing.ts`.

The browser sends **only** what it wants to buy — slug, variant, quantity. The
server looks each line up in the same catalog the pages were built from,
recomputes every amount, and builds the Stripe session from that. Prices in
`localStorage` and in `/catalog.json` are for display; nothing the shopper can
edit is trusted.

Tested against a running server: a client that posts `unitPrice: 1` for a
€2,480 chair is charged €2,480; `quantity: 9999` is clamped to 10; unknown
slugs and unavailable variants are rejected.

**The theme's promo codes are cosmetic.** `FORME10` and friends come from the
source theme and only affect what the cart *displays*. Stripe does not see
them, because a discount that came from `localStorage` is not a discount. For
real discounts use Stripe Coupons and Promotion Codes — `allow_promotion_codes`
is already enabled, so a code created in the dashboard works at checkout with
no further changes.

## Prices are not mirrored into Stripe

Line items are built with `price_data`, so the catalog stays the single source
of truth and a shop owner never has to keep Markdown and the Stripe dashboard
in step.

If you would rather manage Prices in Stripe, `toLineItems()` in
`src/lib/stripe/line-items.ts` is the only function to change — swap the
`price_data` block for `{ price: 'price_…', quantity }`. Nothing else knows how
line items are built.

## `ui_mode` was renamed

API version `2026-07-29.dahlia` rejects the old values outright:

| Most tutorials still say | This API version needs |
|---|---|
| `ui_mode: 'embedded'` | `ui_mode: 'embedded_page'` |
| `ui_mode: 'hosted'` | `ui_mode: 'hosted_page'` |

The error is `The ui_mode value 'embedded' is no longer supported`, and it only
appears once real keys are configured — a fake key fails at authentication
first, so this cannot be caught without a live test key.

`STRIPE_CHECKOUT_MODE` in `.env` keeps the short names because they read better
there; `src/pages/api/checkout/session.ts` is the one place they are
translated.

