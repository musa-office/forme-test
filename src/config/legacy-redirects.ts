/**
 * Redirects for the URLs the source theme's markup pointed at.
 *
 * `frome-*.html` linked to `index.html`, `product.html?id=…`, `cart.html`,
 * `seating.html` and about twenty others — production routing it described but
 * never had. Anyone who deployed the original HTML, or who has one of those
 * URLs in a bookmark or an old email, lands on them.
 *
 * **This map is the only copy.** It used to live in `public/_redirects`, which
 * Netlify and Cloudflare read natively — and Vercel and a Node host do not. The
 * same rules would have needed a `vercel.json` and an Nginx block, so three
 * copies of one list, drifting apart at the first edit. `src/middleware.ts`
 * applies them instead, which runs identically on all four adapters.
 *
 * 301, not 302: these paths are never coming back, and a permanent redirect is
 * what passes ranking to the new URL.
 */

export const LEGACY_REDIRECTS: Record<string, string> = {
  // ── the source theme's own filenames ────────────────────────────────
  '/index.html': '/',
  '/frome-homepage.html': '/',
  '/frome-shop_page.html': '/shop',
  '/frome-product-detail.html': '/products/noma-lounge-chair',
  '/frome-cart.html': '/cart',
  '/frome-checkout.html': '/checkout',
  '/frome-about.html': '/about',
  '/frome-contact.html': '/contact',

  // ── routing the source described but never built ────────────────────
  '/collections.html': '/shop',
  '/rooms.html': '/collections/rooms',
  '/the-edit.html': '/collections/the-edit',
  '/materials.html': '/collections/materials',
  '/journal.html': '/journal',
  '/about.html': '/about',
  '/contact.html': '/contact',
  '/cart.html': '/cart',
  '/checkout.html': '/checkout',
  '/new.html': '/collections/new',

  // Category pages were flat filenames.
  '/seating.html': '/categories/seating',
  '/lighting.html': '/categories/lighting',
  '/bedroom.html': '/categories/bedroom',
  '/outdoor.html': '/shop',

  // Support and legal.
  '/delivery.html': '/delivery',
  '/care.html': '/care',
  '/faq.html': '/contact#faq',
  '/press.html': '/about',
  '/careers.html': '/about',
  '/commitments.html': '/about',
  '/privacy.html': '/privacy',
  '/cookies.html': '/cookies',

  // The source's PDP took `?id=…` and ignored it, always rendering the same
  // chair. Sending it to the listing is a better landing than a product the
  // visitor did not ask for.
  '/product.html': '/shop',
};

/**
 * Resolve a pathname to its replacement, or `null` to let it through.
 *
 * Trailing-slash tolerant, because `/cart.html/` is a shape crawlers produce.
 */
export function legacyTarget(pathname: string): string | null {
  if (!pathname.includes('.html')) return null;
  const clean = pathname.length > 1 ? pathname.replace(/\/$/, '') : pathname;
  return LEGACY_REDIRECTS[clean] ?? null;
}
