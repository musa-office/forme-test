import { ORDER_STORE } from 'astro:env/server';
import type { Order, OrderStore } from './types';

/**
 * Order persistence, chosen by `ORDER_STORE`.
 *
 * The default is `none`: nothing is stored and Stripe is the system of record.
 * That is not a stub — it is a legitimate way to run a small shop, it needs no
 * infrastructure, and it means the theme has no database to set up before it
 * can take money.
 *
 * Every implementation must make `save` and `seenEvent` idempotent, because
 * Stripe retries a webhook until it gets a 2xx and will happily deliver the
 * same event twice.
 */

/* ── none ─────────────────────────────────────────────────────────────── */

/**
 * Records nothing.
 *
 * `seenEvent` always returns false, so fulfilment side effects can run more
 * than once if Stripe retries. That is the honest trade: with no storage there
 * is nowhere to keep an idempotency ledger. The webhook handler's own work is
 * naturally repeatable, and anything a buyer adds that is NOT repeatable
 * (emailing a coupon, charging a fee) needs a real store — which is said again
 * at the point where that code would go.
 */
const noneStore: OrderStore = {
  async save() {},
  async get() {
    return null;
  },
  async listByEmail() {
    return [];
  },
  async seenEvent() {
    return false;
  },
  async markEventHandled() {},
};

/* ── memory ───────────────────────────────────────────────────────────── */

const orders = new Map<string, Order>();
const events = new Set<string>();

/**
 * In-process. For local development only.
 *
 * On Cloudflare Workers each isolate has its own module scope, so two requests
 * can land on two isolates and see different maps — which is exactly why this
 * is not the default and why the doc comment says development.
 */
const memoryStore: OrderStore = {
  async save(order) {
    orders.set(order.id, order);
  },
  async get(id) {
    return orders.get(id) ?? null;
  },
  async listByEmail(email, limit = 20) {
    return [...orders.values()]
      .filter((order) => order.email?.toLowerCase() === email.toLowerCase())
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, limit);
  },
  async seenEvent(eventId) {
    return events.has(eventId);
  },
  async markEventHandled(eventId) {
    events.add(eventId);
  },
};

/* ── kv ───────────────────────────────────────────────────────────────── */

/** The subset of Cloudflare KV this theme needs. */
interface KVLike {
  get(key: string, type?: 'text'): Promise<string | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  list(options: { prefix: string }): Promise<{ keys: Array<{ name: string }> }>;
}

let kv: KVLike | null = null;

/**
 * Hand the KV binding in from the request's runtime.
 *
 * Cloudflare exposes bindings per-request via `locals.runtime.env`, not as a
 * module-scope global, so the webhook route passes it in before use.
 */
export function setKVBinding(binding: unknown): void {
  if (binding && typeof binding === 'object' && 'get' in binding && 'put' in binding) {
    kv = binding as KVLike;
  }
}

const ORDER_PREFIX = 'order:';
const EMAIL_PREFIX = 'email:';
const EVENT_PREFIX = 'event:';
/** Stripe stops retrying long before this; 30 days is ample. */
const EVENT_TTL_SECONDS = 60 * 60 * 24 * 30;

const kvStore: OrderStore = {
  async save(order) {
    if (!kv) throw new Error('ORDER_STORE=kv but no KV binding was provided.');
    await kv.put(`${ORDER_PREFIX}${order.id}`, JSON.stringify(order));
    if (order.email) {
      // A secondary key per email so listByEmail is a prefix scan rather than
      // a full table walk.
      await kv.put(`${EMAIL_PREFIX}${order.email.toLowerCase()}:${order.createdAt}:${order.id}`, order.id);
    }
  },

  async get(id) {
    if (!kv) return null;
    const raw = await kv.get(`${ORDER_PREFIX}${id}`);
    return raw ? (JSON.parse(raw) as Order) : null;
  },

  async listByEmail(email, limit = 20) {
    if (!kv) return [];
    const { keys } = await kv.list({ prefix: `${EMAIL_PREFIX}${email.toLowerCase()}:` });
    // Keys sort ascending by the ISO timestamp embedded in them, so reverse
    // for newest-first.
    const ids = keys
      .map((key) => key.name.split(':').pop())
      .filter((id): id is string => Boolean(id))
      .reverse()
      .slice(0, limit);

    const found = await Promise.all(ids.map((id) => kvStore.get(id)));
    return found.filter((order): order is Order => order !== null);
  },

  async seenEvent(eventId) {
    if (!kv) return false;
    return Boolean(await kv.get(`${EVENT_PREFIX}${eventId}`));
  },

  async markEventHandled(eventId) {
    if (!kv) return;
    await kv.put(`${EVENT_PREFIX}${eventId}`, '1', { expirationTtl: EVENT_TTL_SECONDS });
  },
};

/* ── selection ────────────────────────────────────────────────────────── */

export function getOrderStore(): OrderStore {
  switch (ORDER_STORE) {
    case 'memory':
      return memoryStore;
    case 'kv':
      return kvStore;
    default:
      return noneStore;
  }
}

export const orderStoreMode = ORDER_STORE;

/**
 * A short reference a customer can quote.
 *
 * Derived from the session id rather than a counter — a counter needs
 * coordination the `none` store cannot provide, and a derived reference is
 * stable across retries, which a random one would not be.
 */
export function orderReference(sessionId: string): string {
  const tail = sessionId.replace(/[^A-Za-z0-9]/g, '').slice(-8).toUpperCase();
  return `FRM-${tail}`;
}
