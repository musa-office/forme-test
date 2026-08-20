import type { APIRoute } from 'astro';
import { allProducts } from '@/data/products';
import { toIndexEntry } from '@/lib/catalog/theme-adapter';
import { CURRENCY, LOCALE } from '@/lib/money';

/**
 * /catalog.json — a prerendered index of the whole catalog.
 *
 * Three consumers, all client-side, all of which would otherwise need the
 * price of a product the current page never rendered:
 *
 *   - cart hydration (M7): a cart restored from localStorage holds slugs and
 *     quantities, not prices. Trusting stored prices would let a stale or
 *     edited localStorage entry decide what a shopper is charged.
 *   - the search panel (M6)
 *   - quick view (M7)
 *
 * Prices here are advisory — they drive display only. The server recomputes
 * every amount from the catalog before creating a Stripe session (M9), so a
 * tampered response cannot change what is charged.
 */
export const prerender = true;

export const GET: APIRoute = async () => {
  const products = await allProducts();

  return new Response(
    JSON.stringify({
      currency: CURRENCY,
      locale: LOCALE,
      // Bump when the shape changes so a cached client can tell.
      version: 1,
      products: await Promise.all(products.map((product) => toIndexEntry(product))),
    }),
    {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=300, stale-while-revalidate=86400',
      },
    },
  );
};
