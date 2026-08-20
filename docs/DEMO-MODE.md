# Demo Mode

The theme's supported state with an empty `.env`. Not a stub or a preview —
everything except taking money works, and the parts that cannot work say so.

This matters because it is how the theme is first met: by someone evaluating
it, a designer restyling it, and CI. If `npm run build` needs credentials, none
of those people can get started.

## What holds with no `.env` at all

Verified against a running server, both adapters:

| | |
|---|---|
| `astro check` | 0 errors, 0 warnings, 0 hints |
| `astro build` | succeeds on Cloudflare (default) **and** Node |
| Pages | 49 prerendered, every internal link and asset resolves |
| Browser audit | 15 representative pages, **0 findings** |
| Cart, wishlist, compare, quick view | fully working (browser-local) |
| Checkout | fully clickable through to a demo receipt |

## API routes with no keys

| Route | Response |
|---|---|
| `GET /catalog.json` | 200 — the catalog is static |
| `POST /api/checkout/session` | 200 `{ mode: "demo", order }` — a fully priced order, plus the reason Stripe is unavailable |
| `GET /api/checkout/status` | 400 without an id, 503 with one |
| `POST /api/webhooks/stripe` | 503 — nothing can be verified without a secret |
| `GET /robots.txt` | 200, generated from `site` |

Note `POST /api/checkout/session` returns **200**, not an error. Demo Mode is a
supported state, and the response carries the real server-computed prices — so
the checkout is exercising the same pricing path it will use in production.

## Two verification scripts

Both are in `scripts/` and exit non-zero, so either can gate a release.

```bash
npm run build && npm run start:node   # or preview
npm run check:links http://127.0.0.1:4321
npm run check:pages http://127.0.0.1:4321   # needs playwright
```

`check:links` crawls every page and asserts that every internal link and asset
resolves. It exists because the source theme's links were almost entirely
fictional — every page linked to `index.html`, `product.html?id=…`,
`journal/*.html` and a dozen other files that did not exist.

`check:pages` loads pages in a real browser and reports console errors, failed
requests, and structural accessibility problems (heading count, unnamed
controls, unlabelled inputs, missing landmarks).

They find different things, and both earned their place by finding real bugs
that `astro check` and `astro build` could not see.

## What they found

**14 broken routes**, in four groups:

- `/categories/textiles` — a category that does not exist, invented by the port
  itself in the search panel's shortcuts.
- `/categories/outdoor` — hard-coded in the footer; no products, so no page.
- `/collections/rooms`, `/collections/materials` — linked from the main nav
  with no members.
- Seven policy and account pages that were never built.

The first two are now generated from the catalog — the footer's Collections
column and the search shortcuts both read `categoriesWithCounts()`, so linking
to an empty category is no longer possible. The collections were given real
members. The policy pages were written.

**A gallery whose fourth slide repeated its first.** `pdp-img-3.png` is
byte-identical to `pdp-img-0.png` in the source assets; Astro deduped them
correctly, and the result was a product gallery that looked broken.
(`pdp-thumb-active.png` duplicates `pdp-view-4.png` too, and is unused.)

**A tablist of four unnamed buttons.** The PDP's gallery thumbnails contain
decorative images (`alt=""`), so without an `aria-label` the tabs had no
accessible name at all.

**A search field with no label.** The source marked it up with a `<p>`, not a
`<label>` — a screen reader announced it as "edit text".

**A hidden empty `<button>` on every page.** The port had been injecting one to
satisfy the overlay controller's API for quick view, which is opened from any
card rather than one control. Making `trigger` optional was the better fix.

## Placeholder copy is conspicuous on purpose

The six content pages (`delivery`, `care`, `trade`, `privacy`, `terms`,
`cookies`) ship with `placeholder: true` in their front matter, which renders a
visible notice on the page.

A draft privacy policy that looks finished is worse than no privacy policy. The
notice makes it impossible to ship one by accident, and removing it is one line
of front matter once the copy has been reviewed.

## The remaining gap

`/account/*` does not exist until M12. The header's account dropdown renders
those links as inert text rather than dead links — `ACCOUNTS_BUILT` in
`AccountDrop.astro` flips when they land.
