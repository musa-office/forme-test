import { getOrderStore, orderStoreMode } from './store';
import { orderFromStripe } from './from-stripe';
import type { Order } from './types';

/**
 * Fetches one order **for a specific signed-in customer**.
 *
 * This is the only way a page is allowed to load a single order, and the
 * ownership check is inside it rather than at the call site — a page cannot
 * forget to do it, because there is no function here that skips it.
 *
 * Why it matters: an order id is a Stripe Checkout Session id, and that id
 * travels in a URL the shopper has already seen
 * (`/order-confirmation?session_id=cs_test_…`). It ends up in browser history,
 * in shared links, and in any analytics that records query strings. Without
 * this check, anyone holding an id could read the buyer's name, address and
 * purchase history — an IDOR, and one that would look completely fine in
 * testing, because the person testing it is always the owner.
 *
 * Returns null for "not found" and for "not yours" alike. The caller must not
 * distinguish them either: a 403 tells the guesser their id was real.
 */
export async function getOrderForEmail(orderId: string, email: string): Promise<Order | null> {
  // Stripe session ids are `cs_` plus an opaque string. Reject anything else
  // before it reaches an API call or a store lookup.
  if (!/^cs_[A-Za-z0-9_]{10,120}$/.test(orderId)) return null;

  const order =
    orderStoreMode === 'none' ? await orderFromStripe(orderId) : await getOrderStore().get(orderId);

  if (!order) return null;

  // The comparison that does the work. Emails are stored lowercased on both
  // sides, but normalise again — an order recorded by an older build, or by a
  // buyer's own store implementation, may not have been.
  const owner = order.email?.trim().toLowerCase();
  if (!owner || owner !== email.trim().toLowerCase()) return null;

  return order;
}
