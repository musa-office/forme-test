import { toMinor, type Money } from '@/lib/money';

/**
 * Commercial rules: delivery, thresholds, promo codes, gift wrap.
 *
 * The source scattered these and they disagreed. The free-delivery threshold
 * alone had THREE values:
 *
 *   €200    the homepage cart drawer's `FREE_SHIP` constant
 *   €500    the homepage hero stats and the about page's copy
 *   €2,000  the promo bar on four pages, and the product page's price note
 *
 * €2,000 wins: it is what the customer-facing copy says on the most pages, it
 * is what the product page promises next to the price, and it is the only one
 * that makes sense against a catalogue that runs €290–€4,800 (at €200 almost
 * everything would ship free, which is not a threshold).
 *
 * These are display-and-cart figures. M9 recomputes shipping server-side when
 * it builds the Stripe session — a client that edits its own localStorage must
 * not be able to award itself free delivery.
 */

export const COMMERCE = {
  /** Order subtotal at or above which delivery is free. */
  freeDeliveryThreshold: toMinor(2000),

  /**
   * Standard delivery when the threshold is not met. The source's drawer
   * charged €14, which is not a plausible white-glove furniture delivery fee
   * and contradicted the checkout's own "Standard delivery · Free" line. €95
   * is the theme's stated white-glove service, priced as a placeholder a buyer
   * is expected to change.
   */
  standardDelivery: toMinor(95),

  /** Express, offered at checkout. Straight from frome-checkout.html. */
  expressDelivery: toMinor(180),

  /** Optional gift wrapping, from the cart page. */
  giftWrap: toMinor(45),

  /** Most a single line can hold, matching the PDP quantity input. */
  maxLineQuantity: 10,

  /**
   * Structural guarantee, in years.
   *
   * The source contradicted itself: the shop page's trust bar promised a
   * 10-year guarantee while the product page and two other places said 5. Five
   * wins — it appears three times to the other's once, and it is what the
   * product page says at the point where someone decides to buy. A shop that
   * advertises two different guarantee periods has made a promise it cannot
   * keep on one of them.
   */
  guaranteeYears: 5,
} as const;

export interface PromoCode {
  code: string;
  /** Fraction off the subtotal: 0.1 is 10%. */
  rate: number;
  label: string;
}

/**
 * Demo promo codes, carried over from the source's `CODES` array.
 *
 * These are CLIENT-SIDE and cosmetic: they show the shopper what a discount
 * would look like. The Stripe session in M9 does not read them — real
 * discounts belong to Stripe Coupons/Promotion Codes, which are validated
 * server-side and cannot be granted by editing localStorage. See
 * docs/PAYMENTS.md.
 */
export const PROMO_CODES: PromoCode[] = [
  { code: 'FORME10', rate: 0.1, label: '10% off' },
  { code: 'WELCOME', rate: 0.1, label: '10% off your first order' },
  { code: 'EDIT10', rate: 0.1, label: '10% off the edit' },
];

export function findPromo(code: string): PromoCode | undefined {
  const normalised = code.trim().toUpperCase();
  return PROMO_CODES.find((promo) => promo.code === normalised);
}

/** Delivery cost for a subtotal, before any promo discount. */
export function deliveryFor(subtotal: Money, method: 'standard' | 'express' = 'standard'): Money {
  if (method === 'express') return COMMERCE.expressDelivery;
  return subtotal >= COMMERCE.freeDeliveryThreshold ? 0 : COMMERCE.standardDelivery;
}

/** How much more to spend to reach free delivery; 0 once reached. */
export function amountToFreeDelivery(subtotal: Money): Money {
  return Math.max(0, COMMERCE.freeDeliveryThreshold - subtotal);
}
