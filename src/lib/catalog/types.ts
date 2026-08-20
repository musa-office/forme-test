import type { Money } from '@/lib/money';

/**
 * The catalog's domain model — the shape every surface in the theme renders.
 *
 * This is the seam. Product cards, the PDP, the cart, quick view and the
 * Stripe line-item builder all speak `ThemeProduct` and nothing else. Today it
 * is filled from Markdown in src/content/products; swapping in Shopify,
 * Medusa or a bespoke API means writing one adapter that returns these types,
 * with no template changes. Adding a field the source theme did not have is
 * cheap; changing one of these shapes is not.
 *
 * Prices are `Money` (integer minor units) throughout — see src/lib/money.ts
 * for why the source's mix of formatted strings and floats is not repeated.
 */

export interface SwatchOption {
  /** Stable key, e.g. "cognac". */
  value: string;
  label: string;
  /** CSS colour for the swatch chip. */
  hex: string;
  available?: boolean;
}

export interface PillOption {
  value: string;
  label: string;
  /** The source rendered unavailable finishes greyed but still present. */
  available?: boolean;
}

export interface ProductOptionGroup {
  /** "Leather", "Frame Finish". */
  name: string;
  /** How the PDP renders it. */
  kind: 'swatch' | 'pill';
  values: Array<SwatchOption | PillOption>;
}

export interface ProductImage {
  /** Filename in src/assets/images, resolved by src/lib/assets.ts. */
  src: string;
  alt: string;
}

export interface ProductSpec {
  label: string;
  value: string;
}

export interface ProductDimension {
  label: string;
  value: number;
  unit: string;
}

/** What a shopper actually buys. */
export interface ThemeVariant {
  /** Stable id: `${productSlug}:${optionValues.join('/')}` or just the slug. */
  id: string;
  /** Option values keyed by group name, e.g. { Leather: 'cognac' }. */
  options: Record<string, string>;
  price: Money;
  /** Original price when on sale; always greater than `price` when present. */
  compareAtPrice?: Money;
  available: boolean;
  /** Optional per-variant SKU for the buyer's own systems. */
  sku?: string;
}

export interface ThemeProduct {
  slug: string;
  name: string;
  /** One line under the name on the PDP. */
  tagline?: string;
  /** Display category, e.g. "Seating". Matches CATEGORIES below. */
  category: string;
  /** Category slug for /categories/[slug]. */
  categorySlug: string;
  /** Editorial groupings: "editors-picks", "flash-sale", "new". */
  collections: string[];
  /** Marketing copy, rendered as Markdown on the PDP. */
  description: string;

  /** Cheapest available variant price — what cards show. */
  price: Money;
  compareAtPrice?: Money;
  /** True when any variant has a compareAtPrice. */
  onSale: boolean;
  /** Whole percent off, 0 when not on sale. */
  discountPercent: number;

  images: ProductImage[];
  options: ProductOptionGroup[];
  variants: ThemeVariant[];

  specs: ProductSpec[];
  dimensions: ProductDimension[];

  available: boolean;
  /** "Ships within 4–6 weeks, made to order" */
  leadTime?: string;
  badge?: 'Sale' | 'New' | "Editor's Pick";
}

/**
 * The five categories the shop page's filter recognised. Its `catKeyMap`
 * matched on lowercased display names, which broke the moment a name changed;
 * slug and label are separate here.
 */
export const CATEGORIES = [
  { slug: 'seating', label: 'Seating' },
  { slug: 'tables', label: 'Tables & Surfaces' },
  { slug: 'bedroom', label: 'Bedroom & Rest' },
  { slug: 'lighting', label: 'Lighting & Objects' },
  { slug: 'outdoor', label: 'Outdoor' },
] as const;

export type CategorySlug = (typeof CATEGORIES)[number]['slug'];

/** Editorial groupings, used by /collections/[slug] and the homepage. */
export const COLLECTIONS = [
  { slug: 'editors-picks', label: "Editor's Picks" },
  { slug: 'flash-sale', label: 'Flash Sale' },
  { slug: 'new', label: 'New Arrivals' },
  { slug: 'the-edit', label: 'The Edit' },
  { slug: 'materials', label: 'Materials' },
  { slug: 'rooms', label: 'Room Studies' },
] as const;

export type CollectionSlug = (typeof COLLECTIONS)[number]['slug'];

/** Minimal shape for the client — cart hydration, search, quick view. */
export interface CatalogIndexEntry {
  slug: string;
  name: string;
  category: string;
  price: Money;
  compareAtPrice?: Money;
  image: string;
  imageAlt: string;
  url: string;
}
