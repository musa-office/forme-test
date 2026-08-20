import { getCollection } from 'astro:content';
import { toThemeProduct } from '@/lib/catalog/theme-adapter';
import { CATEGORIES, COLLECTIONS, type ThemeProduct } from '@/lib/catalog/types';

/**
 * Query helpers over the catalog. Every surface reads products through here.
 *
 * The source theme had no query layer: the homepage hard-coded its four picks
 * in markup, the flash sale hard-coded six more in a `SLIDES` array, and the
 * shop hard-coded twelve. Nothing could tell you what "on sale" meant across
 * the site, and the same product appeared with different prices depending on
 * which array you read. These functions are the single answer.
 *
 * Results are memoised per build: `getCollection` is cheap but the adapter
 * runs a Cartesian product per product, and the shop page asks for the whole
 * catalog several times.
 */

let cache: ThemeProduct[] | null = null;

export async function allProducts(): Promise<ThemeProduct[]> {
  if (cache) return cache;

  const entries = await getCollection('products', ({ data }) => !data.draft);
  cache = entries
    .map(toThemeProduct)
    // `order` first so a merchandiser controls the grid, then name so the
    // sort is stable across builds when orders tie.
    .sort((a, b) => {
      const entryA = entries.find((e) => e.id === a.slug)!.data.order;
      const entryB = entries.find((e) => e.id === b.slug)!.data.order;
      return entryA - entryB || a.name.localeCompare(b.name);
    });

  return cache;
}

export async function productBySlug(slug: string): Promise<ThemeProduct | undefined> {
  return (await allProducts()).find((p) => p.slug === slug);
}

export async function byCategory(categorySlug: string): Promise<ThemeProduct[]> {
  return (await allProducts()).filter((p) => p.categorySlug === categorySlug);
}

export async function byCollection(collectionSlug: string): Promise<ThemeProduct[]> {
  return (await allProducts()).filter((p) => p.collections.includes(collectionSlug));
}

export async function onSaleProducts(): Promise<ThemeProduct[]> {
  return (await allProducts()).filter((p) => p.onSale);
}

/**
 * "You may also like" — same category first, then anything, never the product
 * itself. The source's related strip was four hard-coded cards identical on
 * every product page.
 */
export async function relatedProducts(product: ThemeProduct, limit = 4): Promise<ThemeProduct[]> {
  const others = (await allProducts()).filter((p) => p.slug !== product.slug);
  const sameCategory = others.filter((p) => p.categorySlug === product.categorySlug);
  const rest = others.filter((p) => p.categorySlug !== product.categorySlug);
  return [...sameCategory, ...rest].slice(0, limit);
}

/** Categories that actually contain something, with counts for the shop facets. */
export async function categoriesWithCounts() {
  const products = await allProducts();
  return CATEGORIES.map((category) => ({
    ...category,
    count: products.filter((p) => p.categorySlug === category.slug).length,
  })).filter((c) => c.count > 0);
}

export async function collectionsWithCounts() {
  const products = await allProducts();
  return COLLECTIONS.map((collection) => ({
    ...collection,
    count: products.filter((p) => p.collections.includes(collection.slug)).length,
  })).filter((c) => c.count > 0);
}

/** Min and max price across the catalog, for the shop's price filter bounds. */
export async function priceRange(): Promise<{ min: number; max: number }> {
  const prices = (await allProducts()).map((p) => p.price);
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

/**
 * Every distinct finish across the catalog, for the shop's colour filter.
 *
 * Derived rather than listed: the source hard-coded eight swatches in the
 * sidebar that matched nothing and filtered nothing — the first was marked
 * selected and no script read any of them. These come from the products'
 * own swatch options, so the filter can only ever offer colours that exist.
 *
 * Keyed by label, because two products can use the same finish name with
 * slightly different hexes; the first hex wins and the count is the number of
 * products offering it.
 */
export async function coloursWithCounts(
  limit = 12,
): Promise<Array<{ label: string; value: string; hex: string; count: number }>> {
  const products = await allProducts();
  const found = new Map<string, { label: string; value: string; hex: string; count: number }>();

  for (const product of products) {
    // A product offering "Ebony" on two option groups still counts once.
    const seen = new Set<string>();
    for (const group of product.options) {
      if (group.kind !== 'swatch') continue;
      for (const option of group.values) {
        const hex = 'hex' in option ? option.hex : undefined;
        if (!hex || seen.has(option.label)) continue;
        seen.add(option.label);
        const existing = found.get(option.label);
        if (existing) existing.count += 1;
        else found.set(option.label, { label: option.label, value: option.value, hex, count: 1 });
      }
    }
  }

  // Capped, and capped by popularity. Nineteen products across two swatch
  // groups each yield 37 distinct finishes, and a wall of 37 chips is not a
  // filter anyone uses — the source showed eight. Finishes offered by only one
  // product fall off the end, which is the right thing to lose.
  return [...found.values()]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, limit);
}
