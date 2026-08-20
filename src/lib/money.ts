import { PUBLIC_CURRENCY, PUBLIC_LOCALE } from 'astro:env/client';

/**
 * Money, in integer minor units. One representation, everywhere.
 *
 * The source theme had four: `'€ 1,480'` strings in card markup, `1480` floats
 * in the cart drawer's `items` array, a `PRICES` map on the cart page, and a
 * `base = 4650` constant in checkout. Totals were computed by parsing the
 * strings back out of the DOM. That is exactly the arrangement that produces
 * a cart which disagrees with a checkout.
 *
 * Integer minor units (cents) because 0.1 + 0.2 !== 0.3 in float, and because
 * Stripe's API takes `unit_amount` in minor units too — so the number this
 * theme holds is the number Stripe is sent, with no conversion step to get
 * wrong.
 *
 * Currency and locale come from astro:env, so a buyer changes them in .env
 * rather than in seventeen template files.
 */

/** An amount in the smallest unit of PUBLIC_CURRENCY. 148000 === €1,480.00 */
export type Money = number;

/** Currencies whose smallest unit is the unit itself (¥100 is 100, not 10000). */
const ZERO_DECIMAL = new Set(['BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA', 'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF']);

export const CURRENCY = PUBLIC_CURRENCY;
export const LOCALE = PUBLIC_LOCALE;

const minorUnitsPerMajor = ZERO_DECIMAL.has(CURRENCY) ? 1 : 100;

/** €1,480 -> 148000. Use in content authoring helpers and tests, not hot paths. */
export function toMinor(major: number): Money {
  return Math.round(major * minorUnitsPerMajor);
}

export function toMajor(amount: Money): number {
  return amount / minorUnitsPerMajor;
}

/**
 * Format for display.
 *
 * Whole amounts drop the decimals — the source's product cards rendered
 * "€ 1,480" while its cart drawer rendered "€ 2,370.00" for the same kind of
 * value. Cards outnumbered the drawer heavily, and a storefront full of
 * trailing `.00` reads worse, so whole amounts are shown whole and only
 * genuine fractions get two places.
 */
export function formatMoney(amount: Money, options: { showDecimals?: boolean } = {}): string {
  const isWhole = amount % minorUnitsPerMajor === 0;
  const fractionDigits = options.showDecimals ?? !isWhole ? 2 : 0;

  return new Intl.NumberFormat(LOCALE, {
    style: 'currency',
    currency: CURRENCY,
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(toMajor(amount));
}

/** Sums line totals without ever leaving integer arithmetic. */
export function sumMoney(amounts: Money[]): Money {
  return amounts.reduce((total, amount) => total + amount, 0);
}

export function multiplyMoney(amount: Money, quantity: number): Money {
  return amount * quantity;
}

/**
 * Percentage off, rounded to the nearest minor unit.
 * `rate` is a fraction: 0.1 is 10%.
 */
export function percentOf(amount: Money, rate: number): Money {
  return Math.round(amount * rate);
}

/** Whole-percent discount for a compare-at price, e.g. 1480 vs 1780 -> 17. */
export function discountPercent(price: Money, compareAt: Money): number {
  if (compareAt <= price) return 0;
  return Math.round(((compareAt - price) / compareAt) * 100);
}
