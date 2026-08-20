import type { Money } from '@/lib/money';

/**
 * Cart types.
 *
 * A stored line holds **identity and quantity only** — never a price. Prices
 * are looked up from /catalog.json for display and recomputed server-side
 * before a Stripe session is created (M9).
 *
 * That is the single most important decision in this file. The source's drawer
 * kept `price: 1480` in its items array; had that array been persisted, a
 * shopper could have edited localStorage and set their own prices. Storing
 * only a slug and a quantity makes that impossible by construction rather than
 * by validation.
 */

/** What goes in localStorage. Keep it small and boring — it has to survive upgrades. */
export interface StoredLine {
  slug: string;
  /** Variant id from the catalog, or the slug for products without options. */
  variantId: string;
  quantity: number;
  /** Option values, kept for display so the cart can say "Cognac / Natural Oak". */
  options?: Record<string, string>;
}

export interface StoredCart {
  /** Bumped when the shape changes; an older cart is discarded, not migrated. */
  version: number;
  lines: StoredLine[];
  /** Applied promo code, if any. Cosmetic — see src/config/commerce.ts. */
  promo?: string;
}

/** A line joined against the catalog, ready to render. */
export interface CartLine extends StoredLine {
  name: string;
  category: string;
  image: string;
  imageAlt: string;
  url: string;
  unitPrice: Money;
  compareAtPrice?: Money;
  lineTotal: Money;
  /** False when the catalog no longer contains this slug. */
  resolved: boolean;
}

export interface CartTotals {
  itemCount: number;
  subtotal: Money;
  discount: Money;
  delivery: Money;
  giftWrap: Money;
  total: Money;
  /** Remaining spend for free delivery; 0 once reached. */
  toFreeDelivery: Money;
}

export interface CartSnapshot {
  lines: CartLine[];
  totals: CartTotals;
  promo?: string;
  /** False until /catalog.json has been fetched and joined. */
  hydrated: boolean;
}
