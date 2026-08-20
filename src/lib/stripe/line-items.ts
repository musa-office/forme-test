import type Stripe from 'stripe';
import type { PricedOrder } from '@/lib/commerce/pricing';

/**
 * Turns a server-priced order into Stripe line items.
 *
 * `price_data` rather than pre-created Price objects, deliberately: the theme's
 * catalog is Markdown a buyer edits, and requiring them to mirror every product
 * into the Stripe dashboard before anything works would make the theme
 * unusable out of the box. The amounts come from `priceOrder()`, which is the
 * only thing allowed to decide them.
 *
 * A shop that *does* keep Prices in Stripe can swap this one function for
 * `{ price: 'price_…', quantity }` without touching anything else.
 */

const MAX_NAME = 250;
const MAX_DESCRIPTION = 500;

/** Stripe rejects empty strings, so blank descriptions must be omitted. */
function describe(options?: Record<string, string>): string | undefined {
  if (!options) return undefined;
  const text = Object.entries(options)
    .map(([name, value]) => `${name}: ${value.replace(/-/g, ' ')}`)
    .join(' · ');
  return text ? text.slice(0, MAX_DESCRIPTION) : undefined;
}

export function toLineItems(
  order: PricedOrder,
  options: { siteUrl: string },
): Stripe.Checkout.SessionCreateParams.LineItem[] {
  const items: Stripe.Checkout.SessionCreateParams.LineItem[] = order.lines.map((line) => {
    const description = describe(line.options);

    return {
      quantity: line.quantity,
      price_data: {
        currency: order.currency.toLowerCase(),
        // Minor units, which is what `Money` already is — no conversion here,
        // and therefore no rounding to get wrong. See src/lib/money.ts.
        unit_amount: line.unitPrice,
        product_data: {
          name: line.name.slice(0, MAX_NAME),
          ...(description ? { description } : {}),
          // Absolute URLs: Stripe fetches these server-side and cannot resolve
          // a site-relative path.
          images: line.image ? [new URL(line.image, options.siteUrl).href] : [],
          metadata: {
            slug: line.slug,
            variant_id: line.variantId,
          },
        },
      },
    };
  });

  return items;
}

/**
 * Delivery as a shipping option rather than a line item.
 *
 * As a line item it would be taxed as goods and would appear in the order as
 * something that can be refunded independently; as a shipping option Stripe
 * treats it correctly and shows it on its own row.
 */
export function toShippingOptions(
  order: PricedOrder,
  method: 'standard' | 'express',
): Stripe.Checkout.SessionCreateParams.ShippingOption[] {
  return [
    {
      shipping_rate_data: {
        type: 'fixed_amount',
        fixed_amount: { amount: order.delivery, currency: order.currency.toLowerCase() },
        display_name: method === 'express' ? 'Express delivery' : 'Standard delivery',
        delivery_estimate: {
          minimum: { unit: 'week', value: method === 'express' ? 2 : 4 },
          maximum: { unit: 'week', value: method === 'express' ? 3 : 6 },
        },
      },
    },
  ];
}

/**
 * Cart contents recorded on the session.
 *
 * The webhook (M10) reads this to fulfil the order without having to re-expand
 * line items. Stripe caps metadata at 50 keys and 500 characters per value, so
 * this is one compact JSON string rather than a key per line — and it is
 * truncated rather than allowed to fail session creation, because a metadata
 * limit must never be the reason a shopper cannot pay.
 */
export function toMetadata(order: PricedOrder, extra: Record<string, string> = {}): Record<string, string> {
  const compact = order.lines.map((line) => `${line.slug}:${line.quantity}`).join(',');

  return {
    ...extra,
    cart: compact.slice(0, 500),
    cart_truncated: String(compact.length > 500),
    subtotal: String(order.subtotal),
    delivery: String(order.delivery),
    computed_total: String(order.total),
  };
}
