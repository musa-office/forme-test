# Cart, wishlist and compare

One store behind three surfaces: the header badge, the drawer, and `/cart`.

## What this replaces

The source had **three cart implementations that never spoke to each other**:

| Where | State | Prices from |
|---|---|---|
| Homepage drawer | an `items` array in page JS | the array itself |
| `/cart` page | three hard-coded rows | a `PRICES` map only that page knew |
| `/checkout` | `const base = 4650` | a literal |

Adding something in one place changed nothing anywhere else, and the drawer's
items array carried its own prices.

## Stored lines carry no prices

This is the most important decision in the milestone. A stored line is:

```json
{ "slug": "noma-lounge-chair", "variantId": "noma-lounge-chair:cognac/natural-oak", "quantity": 1 }
```

Prices come from `/catalog.json` for display, and the server recomputes every
amount before creating a Stripe session (M9). Had the source's `price: 1480`
been persisted, a shopper could have edited `localStorage` and set their own
prices. Storing identity and quantity only makes that impossible by
construction rather than by validation.

A line whose slug has left the catalog is marked unresolved, shown as
unavailable, and **excluded from totals** — not silently priced at zero.

## The free-delivery threshold had three values

| Value | Where |
|---|---|
| €200 | the homepage drawer's `FREE_SHIP` constant |
| €500 | the homepage hero stats, and the about page copy |
| €2,000 | the promo bar on four pages, and the product page's price note |

**€2,000 wins.** It is what the customer-facing copy says on the most pages,
it is what the product page promises beside the price, and it is the only one
that makes sense against a €290–€4,800 catalogue — at €200 almost everything
would ship free, which is not a threshold.

The drawer's €14 delivery fee went too: it is not a plausible white-glove
furniture charge and it contradicted the checkout's own "Standard delivery ·
Free" line. `src/config/commerce.ts` now holds one set of figures — threshold,
standard and express delivery, gift wrap, promo codes — and M9 recomputes them
server-side.

Also gone: the cart page formatted prices with `toLocaleString('de-DE')`
("€2.480", dot thousands) while every product card rendered "€ 2,480". Both go
through `money.ts` now.

## Promo codes are cosmetic, deliberately

`FORME10` / `WELCOME` / `EDIT10` are carried over from the source and are
client-side only — they show a shopper what a discount would look like. The
Stripe session does not read them. Real discounts belong to Stripe Coupons and
Promotion Codes, which are validated server-side and cannot be granted by
editing `localStorage`.

## Wishlist and compare

Both were fully styled in the source and **never wired**: the heart toggled its
own colour, and the compare bar was rendered but nothing ever populated it.
They share one small store (`collections-store.ts`); compare is capped at four,
dropping the oldest rather than refusing a click.

Quick view was the same — 23 CSS rules for a panel that never opened.

### /wishlist renders real product cards

The page first built its cards from a template string in `wishlist.astro`, and
that copy drifted from `ProductCard.astro` in every way it could: no badge, no
swatches, none of the three hover pills, no sold-out state, and a raw `<img>`
that skipped `astro:assets` entirely. It looked like a different product card
because it *was* one.

Every product is server-rendered as a real `<ProductCard>` now and the saved
ones are revealed on the client — the shape `/search` already used. The design
cannot drift again, because there is nothing to drift from.

`ProductCard` gained a `<slot />` at the end for the page's own Remove control.
The card's heart removes too, but it only appears on hover, and a touch device
has no hover.

Two consequences worth stating: the page renders the whole catalog, so it now
carries `noindex` — it would otherwise be a duplicate of `/shop` with no
content of its own; and the grid stays `hidden` until the store has read
localStorage, or every product would flash for a frame.

## Verified in a browser

`astro check` and `astro build` both pass, but neither can see a runtime string
being assembled wrongly. Serving `dist/client` and driving it with Chrome
DevTools found **two real bugs the build could not**:

1. **Cart thumbnails 404'd.** `/catalog.json` carried the raw source *filename*
   (`product-card__img-wrap_12.png`), so the drawer rendered a relative `src`
   that resolved against whatever page it was open on. `toIndexEntry` now emits
   a built, optimised URL.
2. **`favicon.png` and `og-image.jpg` were referenced by `BaseLayout` and did
   not exist** — `public/` was empty. Both now ship.

End-to-end results after the fixes, with no console errors:

| Check | Result |
|---|---|
| Add from PDP with a resolved variant | badge 1, drawer opens, €2,480 |
| Stored payload | slug + variantId + quantity + options, **no price** |
| Add from a card, second tab | both tabs' badges follow |
| Cross-tab sync | tab 1 picked up tab 2's addition with no reload |
| Reload | cart restored exactly (€5,250, 3 items) |
| Below threshold | €290 → €95 delivery → €385, "€1,710 more for free delivery" |
| Gift wrap | +€45 → €430 |
| Express delivery | €180 → €515 |
| Three surfaces | badge, drawer and `/cart` agree on every change |

## Still to come

`/checkout` currently receives nothing from the cart — M8 builds the shell and
the payment seam, M9 wires Stripe.

## "Save for later" was not ported, and its CSS is gone

`frome-cart.html` had a saved-for-later section: a "Save for later" button on
each cart line moved an item into a list below the cart, and "Move to Cart"
brought it back.

The port never built it, but carried its **26 CSS rules** (`.saved-later*`)
across anyway — styling with no markup to style. Those rules have now been
deleted, which is what brought `cart.css` from 1,535 lines to 1,340.

It was found by diffing every button label in the source against the port: of
18 labels, four had no match, and two of them ("Save for later", "Move to
Cart") turned out to be a whole missing feature rather than a wording change.
Worth repeating that diff after any large port — a missing *feature* leaves no
broken link and no failing check, so nothing else catches it.

To build it later: the wishlist store in `src/lib/cart/collections-store.ts`
already does most of the work (a persisted list of slugs with add/remove/has),
so it is a button on the cart line, a list below the grid, and a move-back
action. The CSS would need writing again — recover it from
`../frome-cart.html` rather than from git, since it was never committed in a
working state.

## State classes: three silent mismatches, and the check that finds them

A CSS rule waits for `.open`; the script writes `is-open`. Nothing errors, the
class name is defined, no link breaks, no layout overflows — the control simply
does not respond. This shipped **three times** in this port:

| Control | CSS expected | JS wrote |
|---|---|---|
| Cart gift-wrap switch | `.gift-wrap.is-on` (on the block) | `is-on` on the switch |
| Shop facet accordion | `.shop-filter.is-open` | `is-collapsed` |
| Drawer promo field | `.edi-promo-field.open` | `is-open` |

The promo block had three at once — the field (`open`), the confirmation
(`show`), and a chevron rotation keyed to `svg.chev`, a class the icon does not
carry. `is-*` is the theme's convention by roughly 40 uses to 2, so the CSS
moved rather than the behaviour.

The same sweep found three more states that were only half-wired:

- **`.is-disabled`** — the cart's checkout button got `aria-disabled` and this
  class when the cart was empty, and nothing styled it. The button announced
  itself as disabled to a screen reader while looking perfectly clickable to
  everyone else: two users, two different answers, from one button.
- **`.is-added`** — the add-to-cart flash swapped the label to "Added" with no
  visual change, on a button the pointer is usually covering.
- **`.is-zoomed`** — the lightbox had `transform: scale(1.9)` and
  `cursor: zoom-out` fully written, and nothing ever applied the class, so it
  could not zoom. Click-to-magnify and pointer-pan are ported from the source
  now, and changing slide clears the zoom.

`npm run check:states` cross-checks both directions across every stylesheet and
script — states toggled but unstyled, and states styled but never toggled. It
reads hoisted constants (`const ACTIVE = 'is-active'`) as well as inline
literals, and carries a short allowlist for CSS deliberately kept without a
toggle. It is in `check:all`.
