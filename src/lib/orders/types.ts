import type { Money } from '@/lib/money';

/**
 * An order, as this theme records it.
 *
 * Deliberately thin. Stripe already stores the authoritative record — the
 * session, the payment intent, the customer, the address, the receipt. This is
 * a local index so a shop can answer "what did this person buy?" without a
 * round-trip, and so /account/orders (M12) has something to list.
 *
 * If `ORDER_STORE=none` (the default) none of this is persisted at all and
 * Stripe remains the only system of record. That is a legitimate way to run a
 * small shop, and it is the setting that requires no infrastructure.
 */

export type OrderStatus = 'paid' | 'processing' | 'refunded' | 'cancelled';

export interface OrderLine {
  slug: string;
  name: string;
  quantity: number;
  unitPrice: Money;
  lineTotal: Money;
}

export interface Order {
  /** Stripe Checkout Session id — the natural primary key. */
  id: string;
  /** Short, human-quotable reference for emails and support. */
  reference: string;
  status: OrderStatus;
  /** ISO 8601, stamped when the webhook recorded it. */
  createdAt: string;

  email: string | null;
  customerName: string | null;

  lines: OrderLine[];
  subtotal: Money;
  delivery: Money;
  total: Money;
  currency: string;

  /** Free-form, from the session's shipping details. */
  shippingAddress: string | null;
  deliveryMethod: string | null;

  /** Stripe ids, for looking the order up in the dashboard. */
  paymentIntentId: string | null;
  customerId: string | null;
}

/**
 * The persistence seam.
 *
 * Three implementations ship: `none` (a no-op), `memory` (development), and
 * `kv` (Cloudflare KV or anything with the same shape). A buyer with a real
 * database writes a fourth and changes one line in store.ts.
 */
export interface OrderStore {
  /** Must be safe to call twice with the same order — webhooks are retried. */
  save(order: Order): Promise<void>;
  get(id: string): Promise<Order | null>;
  /** Newest first. Used by /account/orders in M12. */
  listByEmail(email: string, limit?: number): Promise<Order[]>;
  /**
   * Idempotency ledger: has this event already been handled SUCCESSFULLY?
   *
   * Read-only. It must not record anything — see `markEventHandled`.
   */
  seenEvent(eventId: string): Promise<boolean>;

  /**
   * Records an event as handled. Called only after the handler succeeded.
   *
   * The split matters. Marking an event seen *before* running the handler
   * means a handler that throws — a Stripe API blip, a database timeout —
   * poisons its own retry: Stripe redelivers, the ledger says "already done",
   * and a paid order is silently never recorded.
   */
  markEventHandled(eventId: string): Promise<void>;
}
