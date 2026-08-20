# Static pages — about, contact, journal, 404

The first pages ported end to end. They carry no catalog dependency, so they
exercise the M2 foundation and M3 chrome against real content before the
product data layer exists.

| Route | Source | Notes |
|---|---|---|
| `/about` | `frome-about.html` | 10 sections; ~38% of its CSS was dead |
| `/contact` | `frome-contact.html` | form now has a real submit path |
| `/journal`, `/journal/[slug]` | — | **new**; the source linked here but shipped nothing |
| `/404` | — | **new**; the source had no error page |

## About: a third of its CSS was unreachable

`frome-about.html` carried **two generations** of the page. Its sections had
been rewritten — cover, journey, offset rows and practice replaced an earlier
hero, manifesto, story/timeline, makers and visit — but the old CSS was never
deleted.

Seven blocks matched nothing in the markup:

| Block | Rules |
|---|---|
| `about-hero` | 30 |
| `visit` | 25 |
| `makers` | 22 |
| `story` | 13 |
| `manifesto` | 11 |
| `intro` | 10 |
| `timeline` | 8 |

That is **119 rules, about 38% of the page's CSS**, none of it ported. Verified
the same way `.section--sand` was caught in M2 — against the rendered class
list *and* the page's JavaScript, since a class can be added at runtime and
still look unused. (`timeline` produced a false positive on the first pass: the
journey script has a local variable of that name. The block itself is dead.)

Two `@keyframes` (`coverScroll`, `journeyFade`) had to be carried across
manually — a selector-level filter does not see at-rules. `badge-spin` was left
behind deliberately: it belongs to the footer and already lives in
`footer.css`.

## Contact: the form now has somewhere to go

The source intercepted submit, showed a success message and reset the form. It
never sent anything, on any page.

That demo behaviour is kept as the default, because the theme ships without a
backend — but `PUBLIC_CONTACT_ENDPOINT` (Formspree, Basin, Netlify Forms…)
switches it to a real POST whose result decides what the visitor sees. When no
endpoint is configured the console says so plainly rather than pretending the
message was sent.

This also required an error state (`.ct-form__error`), which the source had no
need for: a form that always succeeds has no failure to show.

Its two token overrides survive as `body.page-contact` — see
[CSS-FOUNDATION.md](CSS-FOUNDATION.md).

## Journal and 404 are new

Every page in the source linked to `journal/*.html` and to `/delivery`,
`/care`, `/trade`, `/wishlist`. None of those files existed, and there was no
error page to catch the resulting 404s.

The journal is a content collection (`src/content/journal/*.md`), seeded with
four posts. Three were reconstructed from the homepage's article cards — which
held the only journal content the theme ever had (category, date, title,
excerpt) — and their bodies are newly written. The fourth,
`tactile-materials`, existed only as a link on the homepage.

`.article-card` is a component rather than page CSS because /journal and the
homepage (M6) render the same card. One fix on the way over: the source
wrapped only the *title* in a link while styling hover states on the image and
excerpt, so most of the card looked clickable and was not. The whole card is
the link now.

The 404 page is worth having rather than theoretical: the placeholder routes
listed in `PLACEHOLDER_ROUTES` (`src/config/site.ts`) are genuinely reachable
from the footer today.

## Behaviours extracted

Four modules under `src/lib/behaviors/`, each with a fix over the source:

- **`accordion.ts`** — generalised from the contact FAQ so the PDP specs
  accordion (M6) and the cart promo toggle can reuse it. Adds the
  `aria-controls`/`id` pairing the source never set, and re-measures on resize
  (the source wrote `scrollHeight` once, so an open answer that reflowed
  narrower clipped its own text).
- **`word-fill.ts`** — the about statement. The source rebuilt the element's
  `innerHTML` from `textContent` on load, which destroyed any markup inside the
  sentence and made it visibly reflow. The words are split server-side now and
  the module only toggles classes.
- **`year-tabs.ts`** — the journey timeline. The source wired click only, while
  the markup declared `role="tablist"` — so assistive tech announced a tablist
  whose Arrow, Home and End keys did nothing. Adds full keyboard support and a
  roving tabindex.
- **`roster.ts`** — the team cross-fade. Counter total now derives from the
  DOM, so adding a fifth person to `src/data/about.ts` is enough.

## Content lives in `src/data/`

`about.ts`, `offices.ts` and `faqs.ts` hold what the source had inlined in
markup. The FAQ in particular is data rather than markup so M13 can emit
`FAQPage` JSON-LD from the same source without the answers drifting.

## The journey panels were hidden by their own wrapper

`/about`'s timeline rendered the year tabs and nothing else — no image, no
year, no copy.

The container around the panels had been given `journey__panel`, the same class
as the panels inside it. That class is `display: none` (only
`journey__panel--active` shows), so the container hid every year at once. It
also meant `querySelectorAll('.journey__panel')` in `year-tabs.ts` matched the
container, which then had `hidden` set on every switch.

The source called this element `journey__stage` and never wrote a rule for it.
The port uses `class="reveal reveal--d1"` instead — reviving a class no
stylesheet reaches would just be a different kind of dead weight.

### This is the second one

The cart had the same shape: line items nested inside `.cart-cols`, which is
the four-column *header row*, not the layout — every item was squeezed into its
104px "Image" column.

**No existing check caught either.** The class checker passed (every name is
defined), the link crawler passed (nothing 404s), the mobile audit passed (no
overflow). The markup reads correctly; only the rendered page shows it.

`npm run check:nesting` now flags any element carrying the same BEM class as
one of its own descendants, across every route. It is in `check:all`.


## Theme documentation pages

Three pages that exist for the buyer rather than the shopper, linked from the
footer's bottom row. `LEGAL_LINKS` in `src/config/site.ts` carries a note
saying to delete them on launch — the routes can stay, since nothing else
links to them.

### `/style-guide`

Two rules hold it together, and they are the reason it is worth having:

1. **It demonstrates rather than describes.** Swatches are painted with the
   token they name, buttons carry the real class, and the component section
   renders real `<ProductCard>`s fed real catalog products — one on sale, one
   not, because the price row differs. Nothing on the page can show something
   the theme does not do.
2. **Printed values are read at runtime.** The hexes and the spacing numbers
   come from `getComputedStyle`, so they follow the breakpoint you are reading
   at — narrow the window and the spacing bars step down at 1024px and 640px.
   A typed value is a copy, and copies are what this port spent its time
   undoing.

It earned its place immediately: rendering one of every button state side by
side showed that **a disabled `.btn` had no styling at all**. A sold-out
product's PDP Add-to-Cart looked identical to a working one and simply did
nothing when clicked. `.product-card__atc-bar:disabled` had always been
styled; the shared button never got the same rule. `check:states` could not
catch it — that checker cross-references state *classes*, and this was the
`disabled` attribute.

`noindex`: it is documentation, not a page a shopper should land on.

### `/licenses`

Every licence is read from the package's own `package.json` or the foundry's
licence file, not assumed — re-check after a dependency bump. The photography
warning is deliberately a callout above the dependency tables rather than a
footnote below them, because it is the only item on the page that can stop a
buyer from launching.

### `/changelog`

Entries live in `src/data/changelog.ts`, grouped by kind and marked current.
**The top entry's version must match `package.json`** — `npm run release:patch`
bumps that file, so add the entry in the same commit or the site advertises a
version it is not running.


## Legacy `.html` URLs, and where middleware does not run

The source theme's markup pointed at `cart.html`, `seating.html`,
`frome-shop_page.html` and about twenty more. Those redirect with a 301.

The map lives in `src/config/legacy-redirects.ts` and **that is the only copy**.
It used to be `public/_redirects`, which is a Netlify and Cloudflare convention:
Vercel wants the same rules in `vercel.json` and a Node host wants them in the
reverse proxy, so shipping that file meant three more copies of one list, drifting
apart at the first edit.

### The part that had to be measured

Moving it to `src/middleware.ts` looked sufficient and was not.
**Astro middleware only runs for paths that match a route.** A `.html` path
matches nothing, so it 404'd without middleware ever being consulted — every
redirect silently did nothing. Verified against a real Node server, which is the
only reason it was caught:

```
/frome-shop_page.html -> 404      (middleware alone)
/frome-shop_page.html -> 301 /shop  (with the catch-all route)
```

`src/pages/[...legacy].astro` is what actually answers: it matches everything
unrouted, redirects if the path is in the map, and otherwise renders the 404
page with a real 404 status. The middleware stays for paths that *do* match a
route — `/index.html` is served statically by every host, so it never reaches
the catch-all.

`404.astro` and `[...legacy].astro` both render `<NotFound>`; neither can cover
the other's case, and two copies of that markup would be two to keep in step.
