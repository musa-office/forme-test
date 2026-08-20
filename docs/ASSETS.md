# Asset map — source HTML → `src/assets/images/`

Reference for the conversion milestones. The original theme lives one level up
(`../frome-*.html` + `../Image/`) and stays untouched.

## Renamed local files (11)

`import` cannot take a path containing spaces, and the `%20` form in a string
literal defeats `import.meta.glob`. These were renamed on copy; every other file
kept its original name.

| Source `Image/` | Now `src/assets/images/` | Used by |
|---|---|---|
| `flash-sale__img-wrap reveal is-visible_1.png` | `flash-sale-hero-1.png` | homepage S8 + `SLIDES[0]` |
| `flash-sale__img-wrap reveal is-visible_2.png` | `flash-sale-hero-2.png` | `SLIDES[1]` |
| `flash-sale__img-wrap reveal is-visible_3.png` | `flash-sale-hero-3.png` | `SLIDES[2]` |
| `fs-img fs-img--sq_1.png` | `fs-img-sq-1.png` | homepage S8 |
| `fs-img fs-img--sq_2.png` | `fs-img-sq-2.png` | homepage S8 |
| `fs-img fs-img--tall.png` | `fs-img-tall.png` | homepage S8 |
| `newsletter__media reveal is-visible.png` | `newsletter-media.png` | homepage S11 |
| `pdp-thumbs__btn is-active.png` | `pdp-thumb-active.png` | product detail thumbs |
| `View image 2.png` | `pdp-view-2.png` | product detail gallery |
| `View image 3.png` | `pdp-view-3.png` | product detail gallery |
| `View image 4.png` | `pdp-view-4.png` | product detail gallery |

## Self-hosted remotes (11 photos, 17 references)

Downloaded from Unsplash and committed so `astro:assets` can optimize them, and
so the homepage's runtime width-rewrite hack
(`imgSrc.replace(/w=\d+/, 'w=860')`) can be deleted in favour of
`<Image widths={[…]} sizes>`.

| Unsplash photo id | File | Original alt | Pages |
|---|---|---|---|
| `1616594039964-ae9021a400a0` | `about-materials-closeup.jpg` | Close-up of natural timber and textile materials | about |
| `1631679706909-1844bbd07221` | `about-maker-bench.jpg` | A maker working at a joinery bench | about |
| `1494790108377-be9c29b29330` | `about-quote-avatar.jpg` | Elin Halvorsen | about |
| `1496442226666-8d4d0e62e6e9` | `office-new-york.jpg` | New York architecture | contact |
| `1513622470522-26c3c8a854bc` | `office-copenhagen.jpg` | Copenhagen waterfront | contact |
| `1520440229-6469a149ac59` | `office-milan.jpg` | Milan street and architecture | contact |
| `1529655683826-aba9b3e77383` | `office-london.jpg` | London cityscape | contact |
| `1567538096630-e0c55bd6374c` | `noma-lounge-chair.jpg` | Noma Lounge Chair / Marlow Side Table | homepage, about, checkout |
| `1555041469-a586c61ea9bc` | `halden-lounge-chair.jpg` | Halden Lounge Chair / Kono Low Table | about, checkout |
| `1565814329452-e1efa11c5b89` | `lune-pendant.jpg` | Lune Pendant | checkout |
| `1549187774-b4e9b0445b41` | `kono-low-table.jpg` | Kono Low Table | homepage cart drawer |

Note the last four carried **two different alt texts** across pages — the source
reused one photo for several fictional products. M5 assigns each to exactly one
product entry; treat the alt text above as a hint, not as authority.

## Fonts (`src/assets/fonts/`)

Both families are committed and wired through Astro's Fonts API with
`fontProviders.local()` (see `astro.config.mjs`). No `<link>` to
fonts.googleapis.com or api.fontshare.com survives the port, and builds work
offline.

| File | Family | Covers |
|---|---|---|
| `CormorantGaramond-Variable.woff2` | Cormorant Garamond | weight 300–700, normal |
| `CormorantGaramond-Italic-Variable.woff2` | Cormorant Garamond | weight 300–700, italic |
| `Satoshi-Regular.woff2` | Satoshi | 400 |
| `Satoshi-Medium.woff2` | Satoshi | 500 |
| `Satoshi-Bold.woff2` | Satoshi | 700 |

### Satoshi has no 600 weight

The source theme requested `satoshi@400,500,600,700` from Fontshare, but Satoshi
only ships **300 / 400 / 500 / 700 / 900** — the 600 in that request was silently
dropped. So the theme's **118 `font-weight: 600` rules have always rendered as
Bold 700** via CSS font matching (for an unavailable weight above 500, the
browser picks the next heavier face).

Shipping only 400/500/700 reproduces the source rendering exactly. Adding a
variable Satoshi, or a real 600 cut, would make those 118 rules genuinely
semibold — a site-wide visual change, not a bug fix. Decide deliberately.

Likewise `font-weight: 300` appears 4 times (`.edi-cart-item__qty-btn`,
`.cart-qty__btn`, `.pdp-qty__btn`) and falls back to 400, because the source
never loaded Satoshi Light either.

## Gotchas for later milestones

- **Two distinct product-card image sets.** `product-card__img-wrap_1..4.png` is
  the homepage's Editor's Picks; `product-card__img-wrap_01..12.png` is the shop
  grid. The names are one leading zero apart — easy to mix up when authoring
  product markdown in M5.
- **PDP gallery is 7 files, not 4.** `pdp-img-0..3.png`, `pdp-view-2..4.png`,
  `pdp-thumb-active.png`. Which are real gallery frames vs. captured thumbnail
  states has to be resolved against the markup in M6.
- Several filenames encode CSS classes including a state
  (`article-card__img-wrap_1`, `pcard__overlay_2-1`) — they were auto-extracted
  from a rendered page. Names are import-safe now; no further renaming planned.

## Product photography — what each image actually shows

**Every image in this table was opened and looked at.** The first mapping was
made from filenames alone, and filenames lie: `pdp-img-0.png` is a bedside
chest, not the "Noma Lounge Chair" its name implied, and
`product-card__img-wrap_07.png` is a vase. A search for "lounge chair" returned
a chest of drawers and a vase with flowers, which is how it was found.

The source's 81 files contain only **12 distinct objects** — the rest are the
same object re-cropped or shot from another angle. So the assignment below is
best-available fit, not accuracy.

| Product | File | Photograph shows | Fit |
|---|---|---|---|
| Arca Armchair | `product-card__img-wrap_01` | bouclé wing armchair | exact |
| Pavi Ottoman | `product-card__img-wrap_08` | round patterned stool | exact |
| Calla Ceramic Vase | `product-card__img-wrap_07` | ceramic vase with flowers | exact |
| Noma Lounge Chair | `product-card__img-wrap_05` | grey quilted lounge chair | good |
| Lore Lounge Chair | `product-card__img-wrap_12` | black velvet tub chair | good |
| Noma Dining Chair | `product-card__img-wrap_04` | spindle-back armchair | good |
| Nori Chair | `sale-card__img-wrap_4` | same chair, other angle | good |
| Kono Low Table | `product-card__img-wrap_10` | round low stool/table | good |
| Sela Floor Lamp | `product-card__img-wrap_03` | jute-shade **table** lamp | good |
| Mora Floor Lamp | `product-card__img-wrap_11` | amber glass **table** lamp | good |
| Maret Sofa — 3 Seat | `sale-card__img-wrap_5` | lounge chair — **no sofa exists** | approximate |
| Lana Sofa | `product-card__img-wrap_12` | tub chair — **no sofa exists** | approximate |
| Volta Coffee Table | `product-card__img-wrap_02` | bedside chest | approximate |
| Faro Dining Table | `product-card__img-wrap_1` | bedside chest — **no dining table** | approximate |
| Solen Dining Table | `pdp-img-1` | bedside chest, other angle | approximate |
| Renne Bookshelf | `product-card__img-wrap_09` | five-drawer chest | approximate |
| Kelo Bed Frame | `product-card__img-wrap_06` | white cabinet — **no bed exists** | approximate |
| Lune Pendant | `product-card__img-wrap_2` | table lamp — **no pendant exists** | approximate |
| Senso Pendant Light | `sale-card__img-wrap_3` | table lamp, other file | approximate |

**No two products share a file**, so no two cards render an identical image —
except `product-card__img-wrap_12`, which Lana Sofa and Lore Lounge Chair both
use. Five products need a soft seat and only four such files exist. They are
not adjacent in the grid.

### Alt text no longer describes materials

The old alts asserted things the photographs contradict — "Noma Lounge Chair in
cognac leather, front view" over a grey quilted chair. Alt text is now the
product name alone. A caption must not describe something the image does not
show, least of all to someone who can only hear it.

### The gap this leaves

The catalogue describes sofas, dining tables, beds, pendants and a bookshelf.
**The photo library contains none of those.** Nine of the nineteen products
therefore carry a stand-in from the right category rather than a picture of
themselves.

Re-mapping cannot fix that. Either supply real photography — the assignment
lives entirely in the `images:` block of each file under
`src/content/products/`, nothing else reads it — or reshape the catalogue so
the products match the pictures.
