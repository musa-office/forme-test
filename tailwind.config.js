/** @type {import('tailwindcss').Config} */
// Loaded by Tailwind v4 via the `@config` directive in src/styles/global.css.
//
// This is a TOKEN BRIDGE, not the styling system. Forme is authored as
// hand-written token-driven BEM (ported verbatim from the source HTML theme),
// and the raw values live as CSS custom properties in src/styles/tokens.css.
// The entries below simply expose named Tailwind utilities that resolve to
// those same variables, so new sections can be built with utilities without
// touching — or diverging from — the BEM layer.
//
// PREFLIGHT IS DELIBERATELY NOT LOADED. global.css imports only
// tailwindcss/theme.css + tailwindcss/utilities.css, never bare
// `@import "tailwindcss"`. The theme ships its own reset (src/styles/base.css:
// `* { box-sizing: border-box; margin: 0; padding: 0 }` and
// `img { width: 100%; height: 100%; object-fit: cover }`) which Preflight would
// fight. See the note at the top of src/styles/global.css.
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,ts,tsx}', './public/**/*.html'],
  theme: {
    extend: {
      // The source theme's three breakpoints. Its :root token overrides fire at
      // exactly 1024px and 640px, so these mirror them rather than inventing a
      // parallel scale. Additive — default sm/md/lg/xl/2xl remain.
      screens: {
        'max-1200': { max: '1200px' },
        'max-1024': { max: '1024px' },
        'max-900': { max: '900px' },
        'max-768': { max: '768px' },
        'max-640': { max: '640px' },
        'max-480': { max: '480px' },
        'min-1024': { min: '1024px' },
        'min-1440': { min: '1440px' },
      },
      // Semantic colors point at the :root custom properties so compiled output
      // is byte-identical to the source theme's hand-written values.
      // (Do not write literal utility class tokens in these comments — Tailwind
      // v4's content detection scans this config file too and would emit them
      // as phantom rules.)
      colors: {
        'paper-white': 'var(--color-paper-white)',
        'ink-black': 'var(--color-ink-black)',
        'clay-brown': 'var(--color-clay-brown)',
        'soft-sand': 'var(--color-soft-sand)',
        'olive-gray': 'var(--color-olive-gray)',
        'warm-stone': 'var(--color-warm-stone)',
        'charcoal-green': 'var(--color-charcoal-green)',
      },
      fontFamily: {
        heading: 'var(--font-heading)',
        body: 'var(--font-body)',
      },
      spacing: {
        'section-py': 'var(--section-py)',
        'container-px': 'var(--container-px)',
        gap: 'var(--gap)',
      },
      maxWidth: {
        container: 'var(--container-max)',
      },
      transitionDuration: {
        fast: '150ms',
        med: '220ms',
      },
    },
  },
};
