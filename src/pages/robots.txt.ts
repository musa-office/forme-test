import type { APIRoute } from 'astro';

/**
 * /robots.txt
 *
 * Generated rather than a static file so the sitemap URL follows `site` in
 * astro.config.mjs — a buyer changes the domain in one place and this follows.
 *
 * The disallowed paths are the ones that are per-visitor or transactional:
 * indexing a cart or a checkout wastes crawl budget on pages that are empty
 * for the crawler, and an order receipt should never be in an index at all.
 */
export const prerender = true;

const DISALLOW = [
  '/api/',
  '/cart',
  '/checkout',
  '/order-confirmation',
  '/wishlist',
  '/account/',
  // The M5 catalog dump. Removed in M13, but not indexable until then either.
  '/debug/',
];

export const GET: APIRoute = ({ site }) => {
  const sitemap = new URL('sitemap-index.xml', site ?? 'https://forme.com').href;

  const body = [
    'User-agent: *',
    ...DISALLOW.map((path) => `Disallow: ${path}`),
    '',
    `Sitemap: ${sitemap}`,
    '',
  ].join('\n');

  return new Response(body, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
