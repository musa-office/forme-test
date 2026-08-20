<p align="center">
<img src="public/favicon.png" alt="Forme Logo" width="120" />
</p>
<h1 align="center">Forme — Astro Furniture Commerce Theme</h1>
<p align="center">
  An editorial furniture storefront built on Astro 7 with a Markdown product catalog and Stripe Embedded Checkout — server-priced orders, magic-link accounts, and a theme that runs fully clickable with no credentials at all.
</p>
<p align="center">
<a href="#features">Features</a> ·
<a href="#getting-started">Getting Started</a> ·
<a href="#environment-variables">Environment</a> ·
<a href="#customization">Customization</a> ·
<a href="#deployment">Deployment</a>
</p>
<p align="center">
<img src="public/og-image.jpg" alt="Forme Preview" width="100%" />
</p>

---

## Features

- **Astro 7, prerendered by default** — every page a shopper browses is static and CDN-cacheable. Only `/api/*`, `/account/*` and `/order-confirmation` are server-rendered.
- **Demo Mode is the default state** — `npm install && npm run dev` and the whole shop works: browse, add to cart, run checkout end to end. No database, no Stripe account, no `.env`. Checkout says plainly that no payment is taken.
- **Markdown catalog** — 19 products in `src/content/products/*.md` with Zod-validated frontmatter. Adding a product is copying a file; a `compareAtPrice` below `price` fails the build instead of rendering "-12% off".
- **Stripe Embedded Checkout** — Stripe's payment UI mounts inside the theme's own checkout step, so the stepper, order summary and trust badges stay. `STRIPE_CHECKOUT_MODE=hosted` redirects to `checkout.stripe.com` instead.
- **Prices are decided on the server** — the browser sends slugs and quantities, never amounts. `src/lib/commerce/pricing.ts` re-prices every line from the catalog before a Stripe session exists.
- **No card fields in this document** — Stripe renders them in an iframe on its own domain, which is what keeps a shop PCI SAQ-A eligible.
- **Webhook-only fulfilment** — `/order-confirmation` is a read-only receipt with no side effects. Stripe retries the webhook until it succeeds, so closing the tab after paying cannot lose an order.
- **Passwordless accounts** — magic-link sign-in with HMAC-signed stateless cookies (Web Crypto, no `node:crypto`), Stripe-backed order history, and the Stripe Customer Portal for payment methods.
- **Client cart across three surfaces** — one `localStorage` store drives the header badge, the drawer and `/cart`, syncs across tabs, and stores no prices.
- **Faceted shop** — real build-time facet counts, URL-as-state filtering (`?category=…&sort=…&page=2`), plus prerendered `/categories/[slug]` and `/collections/[slug]` for SEO.
- **Token-driven BEM CSS** — hand-written, ported verbatim from the source theme, deduplicated into one set of components. Tailwind v4 is loaded **without Preflight**.
- **Self-hosted fonts and images** — Cormorant Garamond + Satoshi through Astro's Fonts API; every image through `astro:assets`. No external font or CDN request at runtime, and offline builds work.
- **Six repo-specific checkers** — `npm run check:all` verifies types, that every class is defined, that every icon sets `width`/`height`, that no element carries a descendant's class, and that every state class is both toggled and styled.

---

## Tech Stack

| Dependency | Version | Purpose |
| --- | --- | --- |
| Astro | ^7.1.1 | Framework — prerendered pages + on-demand API routes |
| @astrojs/cloudflare | ^14.1.2 | Default adapter (Workers) |
| @astrojs/node · vercel · netlify | ^11 · ^11 · ^8 | Alternative adapters, selected by `ASTRO_ADAPTER` |
| stripe | ^22.5.0 | Server SDK — Checkout Sessions, webhooks, Customer Portal |
| @stripe/stripe-js | ^9.13.0 | Embedded Checkout mount, loaded only at the payment step |
| tailwindcss + @tailwindcss/vite | 4.2.4 | Utility layer, **without Preflight** |
| @astrojs/sitemap | ^3.7.3 | `sitemap-index.xml` |
| playwright | ^1.62.1 | Dev-only — powers the page and mobile audits |

Two runtime dependencies do the commerce work. There is no React, no state library, no ORM and no database.

---

## Getting Started

### Prerequisites

- **Node.js >= 22.12.0** and npm.
- A **Stripe account** — optional. Without one the theme runs in Demo Mode.

### 1. Install & run

```bash
npm install
npm run dev          # http://localhost:4321
```

That is the whole setup. The shop is fully browsable, add-to-cart works, and checkout runs end to end — it just does not take a payment, and says so.

### 2. Take real payments

```bash
cp .env.example .env   # then fill in your Stripe keys
```

1. Stripe Dashboard → **Developers → API keys**. Copy the test keys (`sk_test_…`, `pk_test_…`) into `STRIPE_SECRET_KEY` and `PUBLIC_STRIPE_PUBLISHABLE_KEY`. Both must be from the **same account and the same mode** — a test/live mismatch is refused with an explanation in the server log.
2. Forward webhooks locally so orders are fulfilled:
   ```bash
   stripe listen --forward-to localhost:4321/api/webhooks/stripe
   ```
   Copy the printed `whsec_…` into `STRIPE_WEBHOOK_SECRET`.
3. Pay with `4242 4242 4242 4242`. The real test is closing the tab the moment you pay — the webhook must still deliver the order.

Full walkthrough in [`docs/STRIPE_SETUP.md`](docs/STRIPE_SETUP.md).

### 3. Sell your own furniture

Replace `src/content/products/*.md` and the photography in `src/assets/images/`. Nothing else reads them.

---

## Environment Variables

**Every variable is optional.** `astro:env` validates at build time, so a required-but-empty variable would make a credential-free build impossible — which is the one thing this theme must be able to do.

> ⚠️ `PUBLIC_*` variables are inlined into the browser bundle **at build time**. Changing one needs a rebuild, and anyone can read it. Only the Stripe publishable key belongs there.

### Payments

| Variable | Description |
| --- | --- |
| `STRIPE_SECRET_KEY` | Server key. Unset ⇒ Demo Mode. |
| `PUBLIC_STRIPE_PUBLISHABLE_KEY` | Browser key for Embedded Checkout. The only `PUBLIC_` secret-adjacent value. |
| `STRIPE_WEBHOOK_SECRET` | Signature secret. Unset ⇒ the webhook endpoint rejects everything, which is correct. |
| `STRIPE_CHECKOUT_MODE` | `embedded` (default) or `hosted`. |
| `STRIPE_AUTOMATIC_TAX` | Leave `false` until an origin address and tax registrations exist in Stripe — enabling it early makes every session fail. |

### Customer accounts (optional)

| Variable | Description |
| --- | --- |
| `ACCOUNT_TOKEN_SECRET` | Signs magic-link tokens and session cookies. `openssl rand -base64 32`. Unset ⇒ `/account/*` is off. |
| `ACCOUNT_MODE` | `on` / `off`. Both this and the secret are needed. |
| `RESEND_API_KEY`, `ACCOUNT_FROM_EMAIL` | Sending the sign-in email. **Required in production if accounts are on** — see below. |

<details>
<summary>The mail keys are optional in dev and required in production</summary>

In `astro dev` with no mail provider, the sign-in link is logged and handed back to the browser, so the whole flow can be exercised without signing up for an email service.

In a production build it is not. The link signs in whoever opens it, so returning it in the response would mean anyone who types a stranger's address is signed in as them — name, shipping address and full order history. `sendMagicLink` gates that on `import.meta.env.DEV`; without a provider it logs an error naming the two variables and the route answers 503.

Accounts switch on with `ACCOUNT_TOKEN_SECRET` and `ACCOUNT_MODE`, neither of which mentions email, so configure a provider before enabling them. Any provider works — `sendMagicLink` is the only function to replace. Leaving accounts off is a complete state: buying never requires one.
</details>

### Orders & site

| Variable | Description |
| --- | --- |
| `ORDER_STORE` | `none` (default — Stripe is the system of record), `memory` (dev), `kv` (Cloudflare KV). |
| `PUBLIC_CURRENCY` | Currency code, default `EUR`. |
| `PUBLIC_LOCALE` | Default `en-IE` ⇒ `€1,480`. `de-DE` ⇒ `1.480,00 €` — a visible change to every price. |
| `PUBLIC_CONTACT_ENDPOINT` | If set, the contact form POSTs here (e.g. Formspree). Unset, it shows its success state and logs that nothing was sent. |

---

## Customization

| What | Where |
| --- | --- |
| Brand, nav, footer, promo bar, social | `src/config/site.ts` (single source of truth) |
| Delivery, free-shipping threshold, gift wrap, promo codes | `src/config/commerce.ts` |
| Colors, type scale, spacing (design tokens) | `src/styles/tokens.css` |
| Component styles | `src/styles/components/*.css`, imported by the component that uses them |
| Page styles | `src/styles/pages/*.css` — always named after the route |
| Products, journal, policy pages | `src/content/**/*.md` |
| Page copy lifted from the source markup | `src/data/*.ts` |
| Images & fonts | `src/assets/images`, `src/assets/fonts` |

### Data layer

Pages import from `src/data/*` and never touch a content collection directly.

- `src/content.config.ts` — Zod schemas; the build fails on bad frontmatter
- `src/lib/catalog/theme-adapter.ts` — Markdown → `ThemeProduct`. **The swap point** for Shopify, Medusa or any backend: markup never sees the raw shape
- `src/data/products.ts` — sorting, facets, category and collection queries
- `src/pages/catalog.json.ts` — prerendered display-only index the cart hydrates against

---

## Project Structure

```
docs/              # why each decision was made — read before structural changes
public/            # favicon, og-image
scripts/           # the six checkers
src/
  assets/          # images (81) + self-hosted woff2
  components/      # layout · product · ui · sections
  config/          # site.ts · commerce.ts
  content/         # products (19) · journal · pages — the Markdown you edit
  data/            # adapters + extracted page copy
  layouts/         # BaseLayout · PageLayout
  lib/
    catalog/       # types + Markdown→domain adapter
    commerce/      # server-side pricing — the security boundary
    cart/          # localStorage store, cross-tab, no prices
    stripe/        # client, config (Demo Mode), line items, sessions
    account/       # magic-link crypto, stateless sessions, mail
    orders/        # store (none | memory | kv), IDOR-guarded lookup
    behaviors/     # 14 per-feature vanilla modules
  pages/           # routes + api/
  styles/          # tokens → base → layout → typography → buttons → animation
astro.config.mjs · tailwind.config.js · tsconfig.json · .env.example
```

### Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Dev server on :4321 |
| `npm run build` | Production build (Cloudflare adapter by default) |
| `npm run preview` | Serve the build locally |
| `npm run check` | `astro check` — types across `.astro` and `.ts` |
| `npm run check:all` | check + classes + bindings + icons + nesting + states |
| `npm run check:links` | Crawl every route and asset; fails on any 404 |
| `npm run check:mobile` | Audit every route at 390px for overflow, tiny text, small tap targets |
| `npm run check:pages` | Browser audit — console errors, failed requests, a11y basics |
| `npm run verify` | check + classes + build. Run before releasing. |

The checkers exist because `astro check` passing says nothing about whether the page is right. Each one was written after a bug it would have caught — the details are in the file headers.

---

## Deployment

Platform-agnostic. `ASTRO_ADAPTER` picks the adapter at build time; Cloudflare is the default.

```bash
npm run build                        # Cloudflare Workers
ASTRO_ADAPTER=vercel npm run build
ASTRO_ADAPTER=netlify npm run build
ASTRO_ADAPTER=node npm run build
```

All four are verified to build from this tree.

### Cloudflare Workers (default)

The adapter writes its own `dist/server/wrangler.json`, so there is no config file to maintain:

```bash
npm run build
npx wrangler deploy -c dist/server/wrangler.json
npx wrangler secret put STRIPE_SECRET_KEY      # and the rest
```

`PUBLIC_*` values are compiled in, so set those in `.env` **before** building; everything else is a runtime secret.

Set environment variables in the host's dashboard — **the standalone Node server does not read `.env`**, and `PUBLIC_*` values are baked in at build time, so changing one needs a rebuild.

Point a Stripe webhook endpoint at `https://yourdomain.com/api/webhooks/stripe` and subscribe to `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired` and `charge.refunded`. The async events matter in the EU: SEPA, iDEAL and Bancontact settle after the shopper has left.

### VPS (Node.js)

```bash
ASTRO_ADAPTER=node npm run build
HOST=0.0.0.0 PORT=4321 node ./dist/server/entry.mjs
# or: pm2 start dist/server/entry.mjs --name forme && pm2 save
```

Reverse-proxy port `4321` (Nginx):

```nginx
server {
    listen 80;
    server_name yourdomain.com;
    location / {
        proxy_pass http://localhost:4321;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

The original theme's `.html` URLs (`cart.html`, `seating.html`, `frome-shop_page.html`…) redirect to their new
routes with a 301. The map is `src/config/legacy-redirects.ts` and `src/middleware.ts` applies it, so it works the
same on all four adapters — no `_redirects`, `vercel.json` or proxy rules to keep in sync.

---

## Documentation

`docs/` records **why** each decision was made and which alternative was rejected. Read the relevant file before changing anything structural.

| Doc | Covers |
| --- | --- |
| [DEMO-MODE.md](docs/DEMO-MODE.md) | Running with no credentials — start here |
| [CATALOG.md](docs/CATALOG.md) | Products, prices, variants, the adapter seam |
| [CHECKOUT.md](docs/CHECKOUT.md) | Checkout, PCI, server-side pricing |
| [STRIPE_SETUP.md](docs/STRIPE_SETUP.md) | Keys, webhooks, going live |
| [WEBHOOKS.md](docs/WEBHOOKS.md) | Fulfilment, idempotency, order storage |
| [ACCOUNTS.md](docs/ACCOUNTS.md) | Magic-link sign-in, sessions, Customer Portal |
| [CART.md](docs/CART.md) | Cart store, wishlist, compare |
| [STOREFRONT.md](docs/STOREFRONT.md) | Homepage, shop, PDP |
| [CHROME.md](docs/CHROME.md) | Header, footer, overlays, the icon set |
| [PAGES.md](docs/PAGES.md) | About, contact, journal, policy pages |
| [CSS-FOUNDATION.md](docs/CSS-FOUNDATION.md) | Tokens and the consolidated reset |
| [ASSETS.md](docs/ASSETS.md) | Images and self-hosted fonts |

---

## Known state

- Stripe is **written and error-path tested, but the webhook path has never run against real Stripe deliveries** — the CLI is not installed here. Session creation reaches Stripe's API and fails at authentication with fake keys, which proves the request serialises.
- `ORDER_STORE=none` is the default: Stripe is the system of record and `seenEvent` always returns false, so any non-repeatable side effect you add needs a real store.
- **Rate limiting and single-use magic links are deliberately not built.** Both need a shared store, and a limiter that resets per isolate reads as protection while providing none. See [`docs/ACCOUNTS.md`](docs/ACCOUNTS.md).
- **The photography is placeholder material.** Nine of the nineteen products carry a stand-in from the right category rather than a picture of themselves, and there is no bedroom interior at all. See [`docs/ASSETS.md`](docs/ASSETS.md).

---

## License

The code is yours to use under the terms you bought it on.

**The photography is not.** The placeholder images came from Unsplash, and while the Unsplash Licence permits commercial use, some marketplaces have their own rules about bundling third-party photography. Replace everything in `src/assets/images/` with your own before selling anything.
