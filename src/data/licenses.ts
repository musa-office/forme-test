/**
 * Third-party credits, rendered by /licenses.
 *
 * **Every licence here was read from the package's own `package.json` or the
 * foundry's licence file, not assumed.** Re-check after any dependency bump:
 * a licence can change between major versions, and a theme sold to other
 * people is the wrong place to be guessing.
 *
 * Kept as data so the page cannot drift from the list, and so a buyer who
 * swaps a dependency has one file to edit.
 */

export interface Credit {
  name: string;
  /** Exactly as the project declares it. */
  license: string;
  href?: string;
  note?: string;
}

/** Shipped to the browser or required to run the site. */
export const RUNTIME_CREDITS: Credit[] = [
  {
    name: 'Astro',
    license: 'MIT',
    href: 'https://astro.build',
    note: 'The framework. Also supplies the four host adapters below.',
  },
  {
    name: 'Stripe Node SDK',
    license: 'MIT',
    href: 'https://github.com/stripe/stripe-node',
    note: 'Server-side: Checkout Sessions, webhook verification, the Customer Portal.',
  },
  {
    name: 'Stripe.js',
    license: 'MIT',
    href: 'https://github.com/stripe/stripe-js',
    note: 'Loaded from js.stripe.com only at the payment step. Self-hosting it is not permitted and would end PCI SAQ-A eligibility.',
  },
  {
    name: 'Tailwind CSS',
    license: 'MIT',
    href: 'https://tailwindcss.com',
    note: 'Utility layer only — Preflight is deliberately not loaded, because the theme ships its own reset.',
  },
  {
    name: '@astrojs/cloudflare · node · vercel · netlify',
    license: 'MIT',
    href: 'https://docs.astro.build/en/guides/deploy/',
    note: 'Host adapters, selected at build time by ASTRO_ADAPTER.',
  },
  {
    name: '@astrojs/sitemap',
    license: 'MIT',
    href: 'https://docs.astro.build/en/guides/integrations-guide/sitemap/',
  },
  {
    name: '@astrojs/markdown-remark',
    license: 'MIT',
    href: 'https://docs.astro.build/en/guides/markdown-content/',
    note: 'Renders the product story blocks, journal posts and policy pages.',
  },
];

/** Development only — never reaches a visitor's browser. */
export const BUILD_CREDITS: Credit[] = [
  { name: 'TypeScript', license: 'Apache-2.0', href: 'https://www.typescriptlang.org' },
  {
    name: 'Playwright',
    license: 'Apache-2.0',
    href: 'https://playwright.dev',
    note: 'Drives the page and mobile audits in scripts/.',
  },
  {
    name: '@astrojs/check',
    license: 'MIT',
    href: 'https://docs.astro.build/en/reference/cli-reference/#astro-check',
  },
];

export const FONT_CREDITS: Credit[] = [
  {
    name: 'Cormorant Garamond',
    license: 'SIL Open Font License 1.1',
    href: 'https://fonts.google.com/specimen/Cormorant+Garamond',
    note: 'Christian Thalmann, Catharsis Fonts. Roman and italic variable cuts, self-hosted. The OFL permits bundling and commercial use; it does not permit selling the font by itself.',
  },
  {
    name: 'Satoshi',
    license: 'Fontshare — ITF Free Font Licence',
    href: 'https://www.fontshare.com/fonts/satoshi',
    note: 'Indian Type Foundry. Regular, Medium and Bold are self-hosted. Satoshi ships no 600 weight, which is why the theme’s 600 rules render as Bold — see docs/ASSETS.md before adding one.',
  },
];
