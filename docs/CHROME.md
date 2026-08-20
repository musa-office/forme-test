# Shared chrome — header, promo bar, footer, breadcrumb, panels

The source theme duplicated its chrome into all seven `.html` files. M3
collapsed that into one set of components under `src/components/layout/`,
driven by `src/config/site.ts`.

As in M2, divergences were resolved by evidence rather than by whichever copy
was read first — see [CSS-FOUNDATION.md](CSS-FOUNDATION.md) for the method.

## What the diff actually showed

**The markup was near-identical everywhere.** All seven headers carried the
same logo, the same six nav links and the same three icon buttons; the seven
footers were byte-identical once whitespace and comments were normalised. The
five "header variants" reduced to three real differences, all now props:

| Difference | Handled by |
|---|---|
| which nav item is current | `activeNav` prop, else matched from the URL (`src/lib/nav.ts`) |
| cart badge count | left empty; the cart store fills it (M7) |
| whether the icons did anything | they now always do — see below |

**`frome-checkout.html` was the outlier on nearly every value.** A 68px header
bar against 72px, a 28px logo against 32px, nav gap 32 against 36, icon gap 8
against 20, a soft-sand border against warm-stone, a different promo bar
entirely, and its own breadcrumb metrics. Since its *markup* matches the other
six exactly, this is an older copy left un-updated rather than a deliberate
"slim checkout header", so the six-file majority won throughout.

**cart + contact formed a second cluster** on the footer type scale (14px copy
and labels against 13px/11px). Five files against two; the smaller scale is
what the oversized wordmark row is balanced against, so it is canonical.

## Two real gaps that were filled

### 1. There was no mobile navigation at all

Below 1024px `.header__nav` is `display: none`, and the hamburger's only
handler was:

```js
menuBtn.setAttribute('aria-expanded', String(!isOpen));
/* In a full implementation, show/hide a mobile drawer here */
```

Five of the seven pages did not even ship that much — no handler at all. So on
phones and small tablets the site had **no navigation whatsoever**.

`MobileNav.astro` is new work: a drawer built in the cart drawer's idiom (same
edge, easing, border and backdrop) so it reads as part of the existing set.

### 2. The header panels only worked on two pages

`edi-search`, `edi-account-drop` and `edi-cart` existed only on the homepage
and about pages. The other five shipped identical-looking buttons that did
nothing — including the cart button on the product, shop and cart pages.

`SiteOverlays.astro` renders them globally. A storefront whose cart drawer
opens on two pages out of seven is not shippable.

The account dropdown is the exception: it is absolutely positioned against
`.edi-account-wrap`, so it renders **inside `<Header>`**. Moving it to the
global overlay container would resolve that positioning against the page and
drop the panel in the wrong place.

## Icons: `check:icons` cannot see the wrong glyph

`Icon.astro` registers each SVG once, and `npm run check:icons` fails the build
if any branch omits `width`/`height`. Neither guards the thing that actually
went wrong: whether the *right* glyph is in the right place.

Where the source used a glyph the set had no entry for, the port had quietly
stood `arrow-right` in its place — or dropped the icon and left its CSS rule
orphaned. Found by extracting every inline `<svg>` from the seven source files,
reducing each to its primitive geometry, and diffing that against the set:

| Where | Source drew | Port had |
|---|---|---|
| `newsletter__icon` | envelope | arrow-right |
| `ct-hero__mark` | two-tone brand mark | arrow-right |
| `cat-list__icon` | chevron-right | arrow-right |
| `cart-options__trigger-icon` (order note) | pencil | check |
| `cart-options__trigger-icon` (gift message) | gift | heart |
| `gift-wrap__icon` | gift | nothing — rule orphaned |

`mail`, `edit` and `gift` were added; `chevron-right` already existed. The
contact mark stayed inline: it is two filled shapes in two different colours,
not a stroke glyph, and it appears once.

The gift-wrap row also regained the `<div>` around its two lines. `.gift-wrap__left`
is a flex row, so without it the name and the sub-line sat side by side.

Worth keeping in mind before writing another checker: a name is not a picture.
The comparison that found these is a one-off script against the source, not
something the build can assert.

## Accessibility work that was not in the source

The source's panels had no focus management of any kind — a keyboard user
could Tab straight out of an "open" drawer into the page behind it, and
closing a panel left focus nowhere.

`src/lib/behaviors/overlay.ts` replaces the per-panel open/close IIFEs with one
controller that provides, for every panel: focus trap, Escape to close, focus
restored to the trigger, body scroll lock, backdrop click, `aria-expanded` /
`aria-hidden` kept in sync, and only one panel open at a time. It also closes a
drawer if a resize hides it, so a phone-to-desktop rotation cannot strand the
scroll lock.

Smaller fixes folded in:

- ARIA had drifted — `aria-expanded` on the menu button was missing from
  checkout, `aria-live` on the cart badge from checkout and shop. The full set
  is applied everywhere.
- The breadcrumb is an `<ol>` inside a labelled `<nav>`; the source used a flat
  row of `<span>`s, which gives a screen reader no structure. The separator is
  `aria-hidden` and the last crumb carries `aria-current="page"`.
- The search panel's collection shortcuts were `<button>`s with no handler.
  They are links now.
- The promo bar's prev/next arrows were inert markup on six pages. They are
  only rendered when more than one message is supplied.
- `.footer__badge-ring` spins forever; it now stops under
  `prefers-reduced-motion`.
- The homepage's panel CSS had **no responsive rules at all**, so the search
  band kept a rigid two-column grid down to the narrowest phone. The
  `@media (max-width: 768px)` fix was merged in from the about page's copy.

## Gotcha: two `<style>` blocks

`frome-homepage.html` has **two** `<style>` elements (the second holds only
`.sr-only`). Any extraction using `sed -n '/<style>/,/<\/style>/p'` sweeps up
the `</style><style>` boundary as if it were CSS — which produced an "Invalid
empty selector" build failure until it was stripped. Worth knowing before
extracting anything else from that file.

## Staged behaviour

The markup and styling for all five panels are in place, but the logic arrives
later: the cart drawer renders its empty state until `cart-store.ts` lands
(M7), quick view and the compare bar come with it, and the account dropdown's
password form is replaced by magic-link sign-in in M12.

Hard-coded values from the source (`(2 items)`, `€ 2,370.00`, `€ 85`) were
deliberately **not** reproduced. They were baked into seven files, disagreed
with the cart page's own totals, and server-rendering any of them would bake
one visitor's cart into the CDN copy every other visitor receives.
