# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

**Forme** — an Astro 7 furniture commerce theme, ported from a seven-file
static HTML theme that still sits one directory up (`../frome-*.html`,
`../Image/`). The originals are the reference for visual intent and are never
edited.

## Commands

```bash
npm run dev            # :4321
npm run build          # Cloudflare adapter (default)
npm run check          # astro check — 0 errors is the standard
npm run check:all      # the above + classes, bindings, icons, nesting, states
npm run check:links    # crawl every route + asset, fails on any 404
npm run check:mobile   # every route at 390px: overflow, tiny text, tap targets
npm run check:pages    # Playwright audit: console errors, failed requests, a11y
npm run verify         # check + build
```

`ASTRO_ADAPTER=node|vercel|netlify npm run build` targets another host.

To exercise API routes you need a real server, not `astro preview`:

```bash
ASTRO_ADAPTER=node npm run build
HOST=127.0.0.1 PORT=4410 node ./dist/server/entry.mjs
```

On Windows Git Bash, prefix path arguments with `MSYS_NO_PATHCONV=1` or `/shop`
is rewritten to `C:/Program Files/Git/shop`.

## Non-negotiables

These are load-bearing. Changing one silently breaks something important.

1. **The client never decides prices.** Cart lines store slug + variant +
   quantity, never an amount. `src/lib/commerce/pricing.ts` re-prices
   everything server-side before a Stripe session exists. `/catalog.json` is
   display-only.

2. **No card fields in this document.** The source collected PAN, expiry and
   CVC in its own inputs; they were deleted, along with the CSS that dressed
   them. Stripe's iframe is what keeps a shop PCI SAQ-A eligible.

3. **`/order-confirmation` has no side effects.** It is a receipt the shopper
   may never load. Fulfilment belongs in `src/pages/api/webhooks/stripe.ts`,
   which Stripe retries until it succeeds.

4. **Webhooks verify the raw body**, with `constructEventAsync` +
   `createSubtleCryptoProvider` (Workers have no `node:crypto`). Events are
   marked handled *after* the handler succeeds, never before.

5. **Demo Mode is the absence of keys**, detected only in
   `src/lib/stripe/config.ts`. `npm run build` must succeed with an empty
   `.env`, so nothing in a prerendered path may touch Stripe.

6. **Money is integer minor units** everywhere (`src/lib/money.ts`). Major
   units appear only in product Markdown and in JSON-LD.

7. **Tokens must expire.** `readSignedToken` rejects a missing or non-numeric
   `exp`; treating it as "never expires" once made an immortal credential
   possible.

## Architecture

```
src/lib/catalog/theme-adapter.ts   Markdown → ThemeProduct. The swap point for
                                   Shopify/Medusa/any backend.
src/lib/commerce/pricing.ts        Server-side pricing. Security boundary.
src/lib/stripe/                    client, config (Demo Mode), line-items
src/lib/cart/cart-store.ts         localStorage + cross-tab, no prices stored
src/lib/orders/store.ts            none | memory | kv
src/lib/account/                   magic-link crypto, stateless sessions
src/config/site.ts                 nav, footer, copy
src/config/commerce.ts             delivery, thresholds, promo codes
```

Content is Markdown under `src/content/{products,journal,pages}` with Zod
schemas in `src/content.config.ts`. Prices there are **major units**.

CSS is token-driven BEM, ported verbatim. Import order in `global.css` —
tokens → base → layout → typography → buttons → animation — is a dependency
order, not a preference. Tailwind is loaded **without Preflight**; the theme's
own reset in `base.css` would fight it.

## Working on this codebase

**Diff before consolidating.** The source's seven copies of everything had
drifted. Every consolidation in `docs/` was decided by counting actual usage in
the markup, not by reading one file. `.section--sand` had four different values
and zero uses; the free-delivery threshold had three values (€200 / €500 /
€2,000).

**Check whether a thing is used before porting it.** About a third of the
about-page CSS was dead — leftovers from an earlier design.

**`docs/` records the reasoning, not just the outcome.** When changing
something structural, read the relevant doc first; it usually explains why the
obvious alternative was rejected.

**Do not add rate limiting or single-use magic links without a shared store.**
Both need one, and a limiter that resets per isolate reads as protection while
providing none. See `docs/ACCOUNTS.md`.

## Known state

- Stripe integration is **written and error-path tested, but never run against
  real keys.** Session creation reaches Stripe's API and fails at
  authentication with fake keys, which proves the request serialises; the happy
  path needs `sk_test_…` to confirm.
- `ORDER_STORE=none` is the default: Stripe is the system of record and
  `seenEvent` always returns false, so non-repeatable side effects need a real
  store.
- The photography is Unsplash placeholder material. Replace before selling.
