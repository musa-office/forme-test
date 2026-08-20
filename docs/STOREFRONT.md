# Catalog surfaces — homepage, shop, product, category, collection

Everything a shopper browses, driven by the M5 catalog. 38 pages prerendered;
no legacy `.html` link survives anywhere in the build.

| Route | Source | Count |
|---|---|---|
| `/` | `frome-homepage.html` | 1 |
| `/shop` | `frome-shop_page.html` | 1 |
| `/products/[slug]` | `frome-product-detail.html` | 19 |
| `/categories/[slug]` | — **new** | 4 |
| `/collections/[slug]` | — **new** | 4 |

## The shop sidebar was decoration

This is the largest thing that changed. The source's filter panel looked
complete and mostly did nothing:

| Control | What it did |
|---|---|
| Category checkboxes | Toggled a tick, bumped a counter. **Never filtered.** |
| Price slider | **Zero JavaScript references.** Moved, did nothing. |
| "In Stock Only" switch | Same — appearance only. |
| Category counts | Hard-coded `42 / 31 / 24 / 36` beside a **twelve**-product grid. |
| Chips above the grid | The only working filter — matched by lowercasing the *visible category label* and comparing strings, so renaming a category silently emptied its own filter. |

All of it works now, against `data-*` attributes carrying real values, with
**the whole state in the URL** (`?cat=seating&sale=1&max=250000&sort=price-asc`).
That makes a filtered view linkable and the back button undo a filter rather
than leave the page. Counts and the price slider's bounds come from the
catalog — €290 to €5,000, not a fixed €0–€12,000.

Filtering stays client-side deliberately: every shop surface is prerendered to
the CDN, and a server round-trip per checkbox would give that up for nothing at
this catalogue size.

Two states the source never needed, because nothing ever filtered: an empty
state, and a "return to page 1 when the result set changes" rule — staying on
page 3 of a set that now has one page is the classic faceted-search bug.

## One product page, nineteen products

`frome-product-detail.html` was a single hard-coded page for the Noma Lounge
Chair. Every link to it carried `?id=…` that **nothing read**, so all nineteen
products would have rendered the same chair.

The options were the same kind of illusion: swatches updated a text label and
nothing else. No variant was resolved, the price never changed, and the Ebony
frame finish was marked unavailable while remaining fully selectable.

Now the variant matrix is serialised into the page, a real variant resolves on
every change, the price and CTA follow it, an unbuyable combination disables
the button, and the choice is reflected in the URL — so the product-card
swatch links (`?Upholstery=ebony`) land on the right variant.

## Prices come from one place

The source stored the homepage's four editor's picks in markup and its six
flash-sale products in a JavaScript `SLIDES` array, each with their own prices.
That is how the homepage came to disagree with the shop. Both read the catalog
now, as do:

- **Category counts** — the homepage printed `48 / 32 / 24 / 36`; the real
  numbers are `8 / 5 / 1 / 5`.
- **The room study's three thumbnails** — hard-coded "€ 2,640" and "€ 580 each"
  for products that existed nowhere else in the theme. They point at real
  catalog slugs.

## The countdown had already expired

The flash-sale timer was hard-coded to `2026-06-30T23:59:59` and, once past,
rendered `00 : 00 : 00 : 00` under a live "Up to 40% Off" headline. **That date
is in the past as of this port.**

The deadline is one value in `src/data/home.ts` now, and `countdown.ts` hides
the timer when it elapses rather than showing zeros — a stale date degrades
quietly instead of advertising a sale that ended.

## The flash-sale slider swept up the wrong element

The source swapped one `<img>`'s `src`; the port renders all three slides and
hides two. They were given `class="flash-sale__panel"` — which is the name of
the **right-hand card column** sitting beside them. So
`querySelectorAll('.flash-sale__panel')` matched four elements, and advancing a
slide hid the products along with the previous image. The images also inherited
the panel's `background: #fff; padding: 40px 36px`.

The slides carry no class now; `.flash-sale__img-wrap img` already styles them,
and the query is scoped to that wrap. Second time a document-wide class query
has swept up an unintended element — the about page's journey panels were the
first.

The body also never stacked. `.flash-sale__body` is `1fr 1fr` with no override
at any breakpoint, so on a phone the image column was a ~30px sliver — the same
gap exists in the source. It is one column below 1024px now, and the image wrap
carries `aspect-ratio: 4 / 3`, because `height: 100%` of a single-column grid
row resolves to nothing.

Slides 2 and 3 load `eager`. A `loading="lazy"` image that is `hidden` is never
fetched, so the first arrow click showed a blank frame while it downloaded.

## Components

`ProductCard` replaces four hand-maintained copies (homepage, shop, product
detail, cart). 38 of their 43 CSS selectors already matched; the differences
were drift, resolved as in M2. Two things it fixes:

- **`.product-card__price-reg` was styled on the shop page only**, so the nine
  non-sale products on the homepage and the PDP's related strip rendered their
  price as unstyled text.
- **Swatches were `<button>`s that did nothing.** They are links to the
  preselected variant now, which is what the control looked like it promised.

`SaleCard` was built by string concatenation inside the homepage slider's
`buildCard()`, which is why its three hover icons existed on that grid and
nowhere else.

## Behaviours

| Module | Fix over the source |
|---|---|
| `gallery.ts` | Thumb rail is a real tablist with arrow keys; scrollspy only writes on change; magnify throttled to one write per frame and **skipped on touch** (no `mouseleave` there, so the source's zoom could stick); lightbox traps focus and builds its thumbnails from the stack so the two cannot disagree. |
| `product-options.ts` | Resolves variants; clamps typed quantity (the source guarded only the buttons, so `999` could be typed straight in). |
| `tabs.ts` | Arrow/Home/End and `hidden` on inactive panels — the source's panels stayed tabbable and screen-readable while invisible. |
| `shop-filter.ts` | The whole facet system, as above. |
| `countdown.ts` | Configurable deadline, graceful expiry. |

## Still inert until M7

Add-to-cart, wishlist, quick view and compare render with the data attributes
the cart store will bind to, but do nothing yet. That is the milestone
boundary: this one ends with a fully browsable storefront.

## Collection and category heroes

`/shop` always had a full-bleed scene behind its title. `/collections/[slug]`
and `/categories/[slug]` reused the same `.shop-hero` block but never rendered
the image, so they showed a flat charcoal panel — the markup looked complete
and only a side-by-side with `/shop` revealed it.

Both routes now render one, from `src/data/hero-images.ts`: one map, ten
entries, so replacing the photography is a single file.

The block does the legibility work — charcoal-green section, image at
`opacity: 0.45`, bottom gradient — so any reasonably exposed interior shot
works. There is no need to hand-pick dark images.

### The link in the hero was invisible

Both pages put a `.text-link` ("See the whole edit") beside white text on a
dark photograph. `.text-link` is **ink-black**: correct on the paper-white
pages it was written for, and a smudge over a darkened image.

`.shop-hero .text-link` now uses the theme's other light-on-dark link
treatment, the one `.promo-bar__link` already uses — paper-white with a
clay-brown underline.

Worth generalising: a component styled for a light background will not
announce itself when dropped onto a dark one. The theme has exactly two
dark surfaces — this hero and the promo bar — so any shared component placed
on either needs checking by eye.

### No bedroom photograph exists

`/categories/bedroom` carries a living-room scene. The photo library has no
bedroom interior at all; see the table in [ASSETS.md](ASSETS.md).
