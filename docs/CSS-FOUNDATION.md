# CSS foundation — what was consolidated, and what changed

The source theme redeclared its foundation (tokens, reset, layout, buttons,
reveal animation) in all seven `.html` files. Those seven copies had drifted:
classes with the same name carried different values on different pages. M2
collapsed them into six files under `src/styles/`, imported once by
`global.css`.

**The decision was to normalise, not to preserve.** Each divergent rule got one
canonical value, chosen from evidence (how many files declared it, how many
times the markup actually used it) rather than from whichever file was read
first. That means a handful of pages will render very slightly differently from
their source `.html` — deliberately. Every such case is listed below.

## Divergences found and how each was resolved

| Rule | Source variants | Canonical | Why |
|---|---|---|---|
| `body` background | `#ffffff` ×3, `#f6f6f6` (cart), undeclared ×2, `#FFFFFF` (pdp) | `#ffffff` | Majority. The cart's tint is a page intent — it moves to the cart page stylesheet in M7. |
| `.reveal` | 20px/0.55s · 24px/0.6s · 28px/0.6s | `24px / 0.6s` | Middle distance, majority duration. 140 usages, so this is the highest-impact call in the folder. |
| `.reveal--d1..d3` | `.10/.18/.26s` · `.12/.22/.32s` | `.12/.22/.32s` | Used by 4 of the 6 files that define it; reads better against a 0.6s transition. |
| `.btn` `justify-content` | present ×3, absent ×4 | present | Inert on a shrink-wrapped inline-flex button; only bites on `.btn--full`, where centring was wanted anyway. |
| `.btn` padding | `16px 30px` ×6, `16px 32px` (checkout) | `16px 30px` | Checkout was the lone outlier; `.btn--lg` exists for a genuinely larger button. |
| `.text-link` | 4 variants: 15px/16px, decoration clay-brown / `#000000` / none | `16px`, clay-brown | The hardcoded black and the missing colour are drift; clay-brown is what `:hover` resolves to on every page. |
| `.btn--ghost-lt` | border `rgba(…,.5)` vs `.35`; hover clay-fill vs translucent wash | homepage values | The class is used **once** in the entire theme — on the homepage. The other copies were unreachable. |
| `.btn--clay` | cart added `font-weight: 700` | dropped | A no-op: Satoshi has no 600 cut, so 600 and 700 resolve to the same Bold face (see [ASSETS.md](ASSETS.md)). |

## Visible changes from the source

Only two are likely to be noticed side-by-side:

1. **Homepage `.text-link` underlines** are clay-brown instead of black (6 links).
2. **Cart and contact reveals** travel 24px over 0.6s instead of 20px over 0.55s.

### A disabled `.btn` had no treatment

`.btn:disabled` was styled nowhere. The PDP renders
`<button class="btn btn--add-cart" disabled>` for a sold-out product, so that
button looked exactly like a working one and did nothing when clicked —
`noma-lounge-chair` reaches that state today. `.product-card__atc-bar:disabled`
had the rule; the shared button never did.

It now takes `opacity: 0.42` and `cursor: not-allowed`, and its hover states
are neutralised, matching the card. `[aria-disabled="true"]` is covered too,
because the cart's checkout button announces itself that way.

Found by `/style-guide`, which renders one of every button state side by side.
That is the argument for the page existing.

### Correction: `.text-link--lt`

M2 kept this modifier and recoloured it to `--color-paper-white`, on the
reasoning that the source's `color: #000000` "is invisible on the dark panel it
is used on". That reasoning was never checked against the markup, and it was
wrong: the modifier's single use is the homepage's Material Focus link, on
white. The recolour made it near-invisible — the exact fault it claimed to fix.

The modifier is deleted. `.text-link` alone reproduces the source, because
`#000000` and `--color-ink-black` differ by a shade nobody can see. Every
`.text-link` in the theme sits on light ground; none needs a dark-panel variant.

The method note in this file — resolve divergences by counting usage, not by
reading one file — is what would have caught it. Both usage counts here were
one.

Everything else is either invisible or on a rule that no markup reaches.

## Dead rules not ported

Confirmed against the markup of all seven pages, not assumed:

- **`.section--sand`** — defined in 4 files, used **0** times. It had drifted to
  four different values (`#efefef`, `#f6f6f6`, `#f6f0e8`,
  `var(--color-soft-sand)`), the widest divergence in the theme. Reviving it by
  guesswork would have silently restyled three pages, which is exactly why it
  is gone rather than merged.
- **`.section--dark`** — defined in 4 files, used 0 times.
- **`.reveal--d4`** — defined in 2 files, used 0 times.

If a tinted or dark section is needed later, add one token-driven rule to
`layout.css` rather than restoring any of the above.

## Intentional per-page override that survives

`frome-contact.html` ran a cooler palette on purpose — pure-white paper and a
grey warm-stone, so its hairlines read grey rather than tan. That is preserved
in `tokens.css` as a `body.page-contact` block, applied via
`<BaseLayout bodyClass="page-contact">`. It is the only genuine token override
in the theme.

## No global type scale — on purpose

The source declares no base rules for `h1`–`h6` or `p`. Every heading is styled
by its own block (`.hero__title`, `.cover__title`, `.shop-hero__title`, …).
That is preserved: `typography.css` holds only `.text-link`, because a global
type cascade would be something each ported section then has to override.

Note also that `.eyebrow` looks shared but is not — the about page uses its own
`.about-eyebrow` / `.cover__eyebrow`, so the contact page's `.eyebrow` stays
with the contact page in M4.

## File order

`global.css` imports these in dependency order; do not reshuffle:

```
tokens → base → layout → typography → buttons → animation
```

Tailwind's Preflight is **not** loaded (`theme.css` + `utilities.css` only) —
`base.css` is the theme's own reset and Preflight would fight its
`img { width: 100%; height: 100%; object-fit: cover }`, which nearly every
fixed-ratio image wrapper in the theme depends on.
