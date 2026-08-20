import { defineMiddleware } from 'astro:middleware';
import { legacyTarget } from '@/config/legacy-redirects';

/**
 * One job: redirect the source theme's `.html` URLs to their new routes.
 *
 * This lives in middleware rather than in `public/_redirects` because that
 * file is a Netlify and Cloudflare convention. Vercel wants `vercel.json` and
 * a Node host wants a reverse-proxy block, so the same list would have needed
 * three more copies — and a list kept in four places is a list that disagrees
 * with itself within a month. Middleware runs on every adapter.
 *
 * Cost is nil for ordinary traffic: `legacyTarget` returns immediately unless
 * the path contains `.html`, and no route in this theme does.
 */
export const onRequest = defineMiddleware((context, next) => {
  const target = legacyTarget(context.url.pathname);
  if (target) return context.redirect(target, 301);

  return next();
});
