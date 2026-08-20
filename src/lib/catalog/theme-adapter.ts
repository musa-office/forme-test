import type { CollectionEntry } from 'astro:content';
import { getImage } from 'astro:assets';
import { getImageAsset, getImageUrl } from '@/lib/assets';
import { discountPercent, toMinor } from '@/lib/money';
import { CATEGORIES, type ProductOptionGroup, type ThemeProduct, type ThemeVariant } from './types';

/**
 * The adapter: Markdown entry -> ThemeProduct.
 *
 * This is the ONLY place the content layer's shape is known. Every template
 * consumes `ThemeProduct`, so replacing Markdown with Shopify, Medusa or a
 * bespoke API is a matter of writing a sibling to this file that returns the
 * same types — no template touches required. That is the whole point of the
 * split, and it is why nothing downstream is allowed to read
 * `entry.data.price` directly.
 *
 * Two conversions happen here and nowhere else:
 *   1. Major units -> integer minor units. Content is authored as 1480 because
 *      that is what a shop owner reads off an invoice; everything downstream
 *      needs 148000. The source theme re-derived prices per surface by parsing
 *      formatted strings out of the DOM, which is how its cart and checkout
 *      came to disagree.
 *   2. Option groups -> a variant matrix. The source had swatches that changed
 *      a label and nothing else — no variant existed to add to a cart.
 */

type ProductEntry = CollectionEntry<'products'>;

const categoryLabel = new Map(CATEGORIES.map((c) => [c.slug, c.label]));

/**
 * Cartesian product of the option groups.
 *
 * Every combination inherits the product's price. Per-variant pricing is a
 * deliberate non-feature here: the source theme had none, and inventing it
 * would mean authoring 24 prices for a chair with 4 leathers × 4 finishes
 * (as the Noma has) with no source data to fill them. A backend adapter that
 * does have per-variant prices simply builds this array differently.
 */
function buildVariants(slug: string, options: ProductOptionGroup[], price: number, compareAtPrice?: number): ThemeVariant[] {
  if (options.length === 0) {
    return [{ id: slug, options: {}, price, compareAtPrice, available: true }];
  }

  let combos: Array<Record<string, string>> = [{}];
  for (const group of options) {
    const next: Array<Record<string, string>> = [];
    for (const combo of combos) {
      for (const value of group.values) {
        next.push({ ...combo, [group.name]: value.value });
      }
    }
    combos = next;
  }

  return combos.map((combo) => {
    // A combination is unavailable if any chosen value is. The source marked
    // Ebony unavailable on the Noma's frame finish but still let it be picked.
    const available = options.every((group) => {
      const chosen = group.values.find((v) => v.value === combo[group.name]);
      return chosen?.available !== false;
    });

    return {
      id: `${slug}:${Object.values(combo).join('/')}`,
      options: combo,
      price,
      compareAtPrice,
      available,
    };
  });
}

export function toThemeProduct(entry: ProductEntry): ThemeProduct {
  const d = entry.data;

  const price = toMinor(d.price);
  const compareAtPrice = d.compareAtPrice === undefined ? undefined : toMinor(d.compareAtPrice);

  const options = d.options as ProductOptionGroup[];
  const variants = buildVariants(entry.id, options, price, compareAtPrice);

  return {
    slug: entry.id,
    name: d.name,
    tagline: d.tagline,
    category: categoryLabel.get(d.category) ?? d.category,
    categorySlug: d.category,
    collections: d.collections,
    description: entry.body ?? '',

    price,
    compareAtPrice,
    onSale: compareAtPrice !== undefined,
    discountPercent: compareAtPrice === undefined ? 0 : discountPercent(price, compareAtPrice),

    images: d.images,
    options,
    variants,

    specs: d.specs,
    dimensions: d.dimensions,

    // A product with no purchasable combination is not available, regardless
    // of what the front matter claims.
    available: d.available && variants.some((v) => v.available),
    leadTime: d.leadTime,
    badge: d.badge,
  };
}

/**
 * Card-sized shape for /catalog.json — see src/pages/catalog.json.ts.
 *
 * `image` must be a resolved, servable URL. It carried the raw source
 * filename at first, which the cart then rendered as
 * `<img src="product-card__img-wrap_12.png">` — resolving relative to
 * whatever page the drawer happened to be open on, and 404ing everywhere
 * except the site root. Caught by opening the cart in a browser; neither
 * `astro check` nor the build can see it, because the string is only ever
 * assembled at runtime.
 */
export async function toIndexEntry(product: ThemeProduct) {
  const source = product.images[0];
  const asset = getImageAsset(source.src);

  // Cart and quick-view thumbnails are small; emit one optimised size rather
  // than shipping the full-resolution original to a 96px box.
  const image = asset
    ? (await getImage({ src: asset, width: 320, format: 'webp', quality: 80 })).src
    : getImageUrl(source.src);

  return {
    slug: product.slug,
    name: product.name,
    category: product.category,
    price: product.price,
    compareAtPrice: product.compareAtPrice,
    // Quick view shows this instead of the source's one paragraph of filler,
    // which was hard-coded into the panel and shown for every product.
    tagline: product.tagline ?? '',
    image,
    imageAlt: source.alt,
    url: `/products/${product.slug}`,

    /*
     * Options and variants, so quick view can offer a real choice instead of
     * silently adding whichever variant happens to be first.
     *
     * This lives in the shared catalog rather than a per-product endpoint on
     * purpose. It costs about 1.3 kB gzipped on a file the cart already fetches
     * once and caches for five minutes; the alternative is a second round-trip
     * at the exact moment the shopper is waiting for the modal to appear.
     * Trading a little bandwidth on every page for no latency on the
     * interaction is the right way round.
     */
    options: product.options,
    variants: product.variants.map((variant) => ({
      id: variant.id,
      options: variant.options,
      price: variant.price,
      compareAtPrice: variant.compareAtPrice,
      available: variant.available,
    })),
  };
}
