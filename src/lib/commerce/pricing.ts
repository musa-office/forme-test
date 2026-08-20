import { getCollection } from 'astro:content';
import { toThemeProduct } from '@/lib/catalog/theme-adapter';
import { deliveryFor, COMMERCE } from '@/config/commerce';
import { sumMoney, type Money } from '@/lib/money';
import type { StoredLine } from '@/lib/cart/types';

/**
 * Server-side pricing. **The client never decides what it is charged.**
 *
 * The browser posts identity and quantity — slug, variant, how many. This
 * module looks every one of them up in the same catalog the pages were built
 * from, recomputes the amounts, and returns the result. Nothing a shopper can
 * edit (localStorage, a fetch body, a devtools breakpoint) is trusted.
 *
 * That is why cart lines never store prices, and why /catalog.json is
 * documented as display-only. This file is the other half of that promise.
 */

export interface PricedLine {
  slug: string;
  variantId: string;
  name: string;
  quantity: number;
  unitPrice: Money;
  lineTotal: Money;
  image: string;
  options?: Record<string, string>;
}

export interface PricedOrder {
  lines: PricedLine[];
  subtotal: Money;
  delivery: Money;
  total: Money;
  currency: string;
  /** Lines the client sent that no longer exist, so the caller can say so. */
  rejected: string[];
}

const MAX_LINES = 50;

/** Narrows an untrusted request body to lines we are willing to price. */
export function parseLines(input: unknown): StoredLine[] {
  if (!Array.isArray(input)) return [];
  const parsed: StoredLine[] = [];

  for (const raw of input.slice(0, MAX_LINES)) {
    if (!raw || typeof raw !== 'object') continue;
    const line = raw as Record<string, unknown>;

    // Slugs are used to look up catalog entries, so constrain them to the
    // shape a slug can actually have rather than trusting the string.
    if (typeof line.slug !== 'string' || !/^[a-z0-9-]{1,80}$/.test(line.slug)) continue;

    const quantity = Number(line.quantity);
    if (!Number.isFinite(quantity)) continue;

    parsed.push({
      slug: line.slug,
      variantId: typeof line.variantId === 'string' ? line.variantId.slice(0, 160) : line.slug,
      quantity: Math.min(COMMERCE.maxLineQuantity, Math.max(1, Math.floor(quantity))),
      options:
        line.options && typeof line.options === 'object'
          ? (line.options as Record<string, string>)
          : undefined,
    });
  }

  return parsed;
}

export async function priceOrder(
  lines: StoredLine[],
  options: { deliveryMethod?: 'standard' | 'express'; currency?: string } = {},
): Promise<PricedOrder> {
  const entries = await getCollection('products', ({ data }) => !data.draft);
  const catalog = new Map(entries.map((entry) => [entry.id, toThemeProduct(entry)]));

  const priced: PricedLine[] = [];
  const rejected: string[] = [];

  for (const line of lines) {
    const product = catalog.get(line.slug);
    if (!product || !product.available) {
      rejected.push(line.slug);
      continue;
    }

    // Prefer the exact variant; fall back to the product's own price rather
    // than rejecting a line whose variant id came from an older build.
    const variant = product.variants.find((v) => v.id === line.variantId);
    if (variant && !variant.available) {
      rejected.push(line.slug);
      continue;
    }

    const unitPrice = variant?.price ?? product.price;
    priced.push({
      slug: product.slug,
      variantId: variant?.id ?? product.slug,
      name: product.name,
      quantity: line.quantity,
      unitPrice,
      lineTotal: unitPrice * line.quantity,
      image: product.images[0].src,
      options: variant?.options,
    });
  }

  const subtotal = sumMoney(priced.map((line) => line.lineTotal));
  const delivery = deliveryFor(subtotal, options.deliveryMethod ?? 'standard');

  return {
    lines: priced,
    subtotal,
    delivery,
    total: subtotal + delivery,
    currency: options.currency ?? 'EUR',
    rejected,
  };
}
