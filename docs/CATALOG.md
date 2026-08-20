# Catalog data layer

The load-bearing milestone. Every price, product and variant in the theme now
comes from one place, and the shape it comes in is the seam a real backend
plugs into later.

## The problem this replaces

The source theme stored product data **four incompatible ways**, and derived
totals by parsing formatted strings back out of the DOM:

| Where | Form | Example |
|---|---|---|
| Product cards (homepage, shop) | markup strings | `<span>€ 1,480</span>` |
| Cart drawer | JS float array | `{ price: 1480, qty: 1 }` |
| Cart page | JS map | `PRICES = { 'kono-low-table': 890 }` |
| Checkout | a single constant | `const base = 4650` |

Nothing reconciled them. Three consequences were visible in the source:

**One product, two slugs.** The homepage linked `product.html?id=kono-table`;
the cart called the same product `kono-low-table`. Canonical slug is now
`kono-low-table`.

**Two products, colliding names.** The shop sells a `noma-chair` — "Noma Dining
Chair", €680. The cart and the product page sell a `noma-lounge-chair` — "Noma
Lounge Chair", €2,480. Both survive as separate products because they genuinely
are separate; the near-identical naming is the source's, kept so nothing is
invented.

**Products that existed on one surface only.** The homepage's flash sale
carried `lana-sofa`, `mora-lamp`, `solen-table` and `nori-chair`, which appear
nowhere else in the theme — not in the shop grid, not in any category. They are
real products in the catalog now.

The union of everything the source mentioned is **19 products**, which is what
`src/content/products/` holds.

Where the source *was* internally consistent, that was preserved: the cart's
€4,650 subtotal and checkout's `base = 4650` agree, because the cart holds Lune
Pendant × 2. That is not a bug and was not "fixed".

## Money

One representation: **integer minor units**. `148000` is €1,480.00.

`src/lib/money.ts` is the only module that knows this. Two reasons it is not
floats:

1. `0.1 + 0.2 !== 0.3`, and a cart is a long chain of additions.
2. Stripe's `unit_amount` is minor units too, so the number the theme holds is
   the number Stripe is sent — no conversion step at the boundary to get wrong.

Content is authored in **major** units (`price: 1480`) because that is what a
shop owner reads off an invoice. The conversion happens once, in the adapter.

**Formatting.** Whole amounts drop their decimals. The source rendered
"€ 1,480" on every product card but "€ 2,370.00" in the cart drawer; cards
outnumbered the drawer heavily and a storefront full of trailing `.00` reads
worse, so whole is whole and only genuine fractions get two places.

**Locale default changed to `en-IE`.** The plan specified `de-DE`, which
formats EUR as "1.480,00 €" — symbol last, comma decimal. That would change the
look of every price on the site. `en-IE` produces "€1,480", which is what the
source rendered. A buyer selling in Germany sets `PUBLIC_LOCALE=de-DE` and gets
the German format deliberately rather than by accident.

## The seam

```
src/content/products/*.md          authored content
        │
        ▼
src/lib/catalog/theme-adapter.ts   the ONLY place content shape is known
        │
        ▼
src/lib/catalog/types.ts           ThemeProduct — what every template speaks
        │
        ▼
src/data/products.ts               query helpers
```

Templates consume `ThemeProduct` and nothing else. No component reads
`entry.data.price`. Swapping Markdown for Shopify, Medusa or a bespoke API
means writing a sibling to `theme-adapter.ts` that returns the same types —
zero template changes. That is the whole reason for the indirection.

### Variants

The adapter builds a Cartesian product of the option groups. The source had
swatches that changed a label and nothing else — there was no variant to add to
a cart, and the Noma's "Ebony" frame finish was marked unavailable while
remaining fully selectable.

Now a variant is unavailable if any chosen option value is, and a product with
no purchasable combination is unavailable regardless of its front matter.

19 products produce **62 variants**. The Noma Lounge Chair alone has 16
(4 leathers × 4 finishes), of which 12 are available.

**Per-variant pricing is deliberately absent.** Every combination inherits the
product price. The source had no per-variant data, and inventing 16 prices for
one chair would be fabrication. A backend adapter that *does* have them simply
builds the array differently — the type already carries `price` per variant.

## Validation at build time

The Zod schema refuses a `compareAtPrice` that is not greater than `price`, so
the build fails rather than shipping a card reading "-12% off". Hex colours,
minimum one image, and the category enum are checked the same way.

## `/catalog.json`

A prerendered index for three client-side consumers that need a price for a
product the current page never rendered: cart hydration (M7), the search panel
(M6) and quick view (M7).

Prices in it are **advisory — display only**. A cart restored from
`localStorage` holds slugs and quantities; trusting a stored or tampered price
would let the client decide what it is charged. The server recomputes every
amount from the catalog before creating a Stripe session (M9).

## Verifying

A `/debug/catalog` page dumped every product, price, discount and variant in one
table during the port. It was deleted before release — an unlinked page that
prints the whole catalog is not something to ship.

`npm run check:links` crawls every route and asset; `npm run check:pages` runs
the browser audit. Between them a bad slug or an empty facet shows up as a
broken link rather than as a silent 404.

Current state: 19 products · 62 variants · no duplicate slugs · €290–€4,800 ·
seating 8, tables 5, lighting 5, bedroom 1 (outdoor is empty and correctly
drops out of the facets).
