import { defineConfig, envField, fontProviders, sessionDrivers } from 'astro/config';
import { unified } from '@astrojs/markdown-remark';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import cloudflare from '@astrojs/cloudflare';
import node from '@astrojs/node';
import vercel from '@astrojs/vercel';
import netlify from '@astrojs/netlify';

// Pick the deployment adapter from the environment so one codebase ships to
// four hosts. Buyers set ASTRO_ADAPTER (or the host sets its own marker var).
function getAdapter() {
  const target = process.env.ASTRO_ADAPTER;
  if (target === 'node') {
    return node({ mode: 'standalone' });
  }
  if (target === 'vercel' || process.env.VERCEL === '1' || process.env.VERCEL === 'true') {
    return vercel();
  }
  if (target === 'netlify' || process.env.NETLIFY === 'true') {
    return netlify();
  }
  if (target === 'cloudflare' || process.env.CF_PAGES === '1') {
    return cloudflare({ imageService: 'compile', prerenderEnvironment: 'node' });
  }
  // Default fallback
  return cloudflare({ imageService: 'compile', prerenderEnvironment: 'node' });
}

// Hybrid: every page a shopper browses (home, shop, product, cart) is
// prerendered and served from the CDN. Only the routes that need a request —
// /api/**, /checkout's session endpoint, /order-confirmation and /account/** —
// opt out with `export const prerender = false`.
//
// IMPORTANT INVARIANT: no Stripe call may happen in a prerendered path (not in
// getStaticPaths, not in page frontmatter without `prerender = false`). That is
// what lets `astro build` succeed with an empty .env — see Demo Mode in
// src/lib/stripe/config.ts.
//
// imageService: 'compile' (not 'passthrough') because this theme DOES use
// astro:assets — imagery is the product on a furniture site. `compile` runs
// sharp at build time for the prerendered pages and emits no runtime /_image
// endpoint, which is exactly right when every image-bearing page is static.
export default defineConfig({
  site: 'https://forme.com',
  adapter: getAdapter(),
  session: {
    // Per-isolate LRU cache. Fine for transient request-scoped data; NEVER put
    // auth or cart state here — on Cloudflare Workers it evaporates between
    // isolates. Account sessions are stateless signed cookies instead.
    driver: sessionDrivers.lruCache(),
  },
  integrations: [
    sitemap({
      // /debug/* is the M5 verification dump — not linked, not indexable, and
      // deleted in M13. Excluded here so it never reaches a search engine even
      // if someone ships before then.
      filter: (page) => !page.includes('/debug/'),
    }),
  ],
  // Astro's built-in Fonts API. Both families are committed under
  // src/assets/fonts, so builds are reproducible offline and no <link> to
  // fonts.googleapis.com / api.fontshare.com remains in the HTML. Astro emits
  // the @font-face rules and the preloads; the design tokens
  // --font-heading / --font-body in src/styles/tokens.css point at the CSS
  // variables below.
  fonts: [
    {
      provider: fontProviders.local(),
      name: 'Cormorant Garamond',
      cssVariable: '--font-cormorant',
      fallbacks: ['Georgia', 'serif'],
      // Google serves this family as a VARIABLE font — one file per style
      // covering the whole weight axis — so the theme's 400/500/600 headings
      // all come from these two files.
      options: {
        variants: [
          {
            weight: '300 700',
            style: 'normal',
            src: ['./src/assets/fonts/CormorantGaramond-Variable.woff2'],
          },
          {
            weight: '300 700',
            style: 'italic',
            src: ['./src/assets/fonts/CormorantGaramond-Italic-Variable.woff2'],
          },
        ],
      },
    },
    {
      provider: fontProviders.local(),
      name: 'Satoshi',
      cssVariable: '--font-satoshi',
      fallbacks: ['Inter', 'system-ui', 'sans-serif'],
      // Satoshi ships 300/400/500/700/900 only — there is NO 600 cut. The
      // source theme requested `satoshi@400,500,600,700`, so its 118
      // `font-weight: 600` rules have always resolved to Bold 700 via CSS font
      // matching. Shipping 400/500/700 reproduces that exactly. Do not add a
      // variable Satoshi or a 600 face without expecting a site-wide visual
      // change. 300 is likewise omitted: the source never loaded it, so the
      // four `font-weight: 300` qty-button rules fall back to 400 as before.
      options: {
        variants: [
          { weight: '400', style: 'normal', src: ['./src/assets/fonts/Satoshi-Regular.woff2'] },
          { weight: '500', style: 'normal', src: ['./src/assets/fonts/Satoshi-Medium.woff2'] },
          { weight: '700', style: 'normal', src: ['./src/assets/fonts/Satoshi-Bold.woff2'] },
        ],
      },
    },
  ],
  compressHTML: true,
  build: {
    format: 'directory',
  },
  // Keep Markdown punctuation verbatim so product/journal copy matches the
  // hand-written HTML the theme was ported from — the source uses real typographic
  // characters (— · €) directly, and letting the processor re-curl quotes would
  // make the ported copy drift from it.
  markdown: {
    processor: unified({ gfm: true, smartypants: false }),
  },
  prefetch: {
    prefetchAll: true,
    defaultStrategy: 'hover',
  },
  // Type-safe environment variables (astro:env).
  //
  // EVERY VAR IS `optional: true` ON PURPOSE. astro:env validates at build
  // time, so a required-but-unset var would fail `astro build` — making a
  // credential-free demo build impossible. Demo Mode depends on this.
  env: {
    schema: {
      // ── Stripe ────────────────────────────────────────────────────────
      STRIPE_SECRET_KEY: envField.string({
        context: 'server',
        access: 'secret',
        optional: true,
      }),
      STRIPE_WEBHOOK_SECRET: envField.string({
        context: 'server',
        access: 'secret',
        optional: true,
      }),
      // The only PUBLIC_ var in the theme. Publishable keys are designed to be
      // public; everything else stays server-side and the browser talks to
      // Stripe exclusively through same-origin /api/* routes.
      PUBLIC_STRIPE_PUBLISHABLE_KEY: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),
      // ── Operational flags ─────────────────────────────────────────────
      //
      // These use `access: 'secret'` even though none of them is confidential.
      // In astro:env that flag does not mean "sensitive" — it means "read from
      // the environment at RUNTIME instead of being inlined at build time".
      //
      // A server var declared `access: 'public'` is baked into the bundle, so
      // an operator who sets ORDER_STORE=kv in their host's dashboard would
      // find it silently ignored until the next rebuild. These are deployment
      // shape, not build shape, so they must be readable at runtime.

      // embedded = Stripe's payment UI inside the theme's own checkout step
      // hosted   = redirect to checkout.stripe.com
      STRIPE_CHECKOUT_MODE: envField.enum({
        context: 'server',
        access: 'secret',
        values: ['embedded', 'hosted'],
        default: 'embedded',
      }),
      // Stripe Tax needs an origin address + registrations configured first;
      // enabling it by default would make session creation throw for every
      // buyer who hasn't set that up.
      STRIPE_AUTOMATIC_TAX: envField.boolean({
        context: 'server',
        access: 'secret',
        default: false,
      }),

      // ── Customer accounts ─────────────────────────────────────────────
      // Signs the magic-link token and the session cookie. Unset => /account/*
      // is disabled and the header dropdown falls back to static content.
      ACCOUNT_TOKEN_SECRET: envField.string({
        context: 'server',
        access: 'secret',
        optional: true,
      }),
      // Runtime, so accounts can be switched off without a rebuild.
      ACCOUNT_MODE: envField.enum({
        context: 'server',
        access: 'secret',
        values: ['on', 'off'],
        default: 'on',
      }),
      RESEND_API_KEY: envField.string({
        context: 'server',
        access: 'secret',
        optional: true,
      }),
      ACCOUNT_FROM_EMAIL: envField.string({
        context: 'server',
        access: 'secret',
        optional: true,
      }),

      // ── Orders ────────────────────────────────────────────────────────
      // none = Stripe is the system of record (default, no database needed)
      // Runtime: this decides which infrastructure the server binds to, and a
      // host's environment panel is exactly where an operator expects to set
      // it.
      ORDER_STORE: envField.enum({
        context: 'server',
        access: 'secret',
        values: ['none', 'memory', 'kv'],
        default: 'none',
      }),

      // ── Site ──────────────────────────────────────────────────────────
      PUBLIC_CURRENCY: envField.string({
        context: 'client',
        access: 'public',
        default: 'EUR',
      }),
      // en-IE, not de-DE: the source theme rendered "€ 1,480" — symbol first,
      // comma thousands. A German locale would produce "1.480,00 €" and flip
      // the look of every price on the site. Buyers selling in Germany should
      // set de-DE and accept that change deliberately.
      PUBLIC_LOCALE: envField.string({
        context: 'client',
        access: 'public',
        default: 'en-IE',
      }),
      // If set, the contact form POSTs submissions here (e.g. a Formspree URL).
      PUBLIC_CONTACT_ENDPOINT: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
        default: '',
      }),
    },
  },
  vite: {
    plugins: [tailwindcss()],
    server: {
      allowedHosts: true,
    },
    build: {
      cssMinify: true,
      minify: true,
    },
  },
});
