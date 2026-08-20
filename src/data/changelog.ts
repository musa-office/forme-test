/**
 * Release history, rendered by /changelog.
 *
 * Kept as data rather than Markdown because the page groups entries by kind
 * and marks the current release — both of which need structure, not prose.
 *
 * **The top entry's `version` must match `package.json`.** `npm run
 * release:patch` bumps that file; add the entry here in the same commit, or
 * the site will advertise a version it is not running.
 *
 * Dates are ISO and rendered with `PUBLIC_LOCALE`, so they read correctly
 * wherever the shop sells.
 */

export type ChangeKind = 'Added' | 'Changed' | 'Fixed' | 'Removed' | 'Security';

export interface Release {
  version: string;
  /** ISO date, `YYYY-MM-DD`. */
  date: string;
  /** One sentence on what this release is for. */
  summary: string;
  groups: { kind: ChangeKind; items: string[] }[];
}

export const RELEASES: Release[] = [
  {
    version: '1.0.0',
    date: '2026-08-20',
    summary:
      'First public release. The seven-file static HTML theme is now an Astro storefront with a Markdown catalog, a real cart, and Stripe Checkout — and it still runs with no credentials at all.',
    groups: [
      {
        kind: 'Added',
        items: [
          'Markdown product catalog with Zod-validated frontmatter — 19 products, variants, options and per-variant pricing.',
          'Stripe Embedded Checkout mounted inside the theme’s own payment step, with <code>STRIPE_CHECKOUT_MODE=hosted</code> as the escape hatch for strict CSP.',
          'Server-side pricing in <code>src/lib/commerce/pricing.ts</code>. The browser sends slugs and quantities; amounts are recomputed from the catalog before a session exists.',
          'Webhook fulfilment with two-layer idempotency, including the async payment events EU methods depend on.',
          'Passwordless accounts: magic-link sign-in, stateless signed cookies, order history and the Stripe Customer Portal.',
          'Cart, wishlist and compare stores backed by localStorage, synced across tabs, holding no prices.',
          'Faceted shop with URL-as-state filtering, plus prerendered category and collection routes for search engines.',
          '<code>/search</code>, <code>/wishlist</code>, <code>/compare</code>, <code>/journal</code>, six policy pages and this changelog — every footer link in the source pointed at a page that did not exist.',
          'Six repo-specific checkers behind <code>npm run check:all</code>, each written after a bug it would have caught.',
        ],
      },
      {
        kind: 'Changed',
        items: [
          'Three contradictory price universes — the drawer’s <code>items</code> array, the cart page’s <code>PRICES</code> map and checkout’s <code>base = 4650</code> — reconciled into one catalog.',
          'Seven duplicated copies of the header, footer, promo bar and design tokens collapsed into one set of components. Divergences were resolved by counting usage, not by reading one file.',
          'All money is integer minor units; major units appear only in product Markdown and JSON-LD.',
          'Fonts and photography are self-hosted and run through <code>astro:assets</code>. No external font or CDN request survives, and builds work offline.',
        ],
      },
      {
        kind: 'Removed',
        items: [
          'Card number, expiry and CVC inputs, along with the masking script and the CSS that dressed them. Stripe renders those on its own domain — that is what keeps a shop PCI SAQ-A eligible.',
          'The cosmetic promo-code handler and every client-side total. The client displays what the server computed.',
        ],
      },
      {
        kind: 'Security',
        items: [
          'The magic-link sign-in URL is returned to the browser only under <code>import.meta.env.DEV</code>. Without that gate, a build with Stripe keys and no mail provider let anyone sign in as any address they could type.',
          'Order lookup checks ownership inside the lookup function rather than at each call site, so a new caller cannot forget it.',
          'Signed tokens must carry a numeric <code>exp</code>. Treating a missing one as “never expires” had made an immortal credential possible.',
        ],
      },
    ],
  },
];
