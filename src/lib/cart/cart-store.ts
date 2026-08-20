import { COMMERCE, deliveryFor, amountToFreeDelivery, findPromo } from '@/config/commerce';
import { percentOf, sumMoney } from '@/lib/money';
import type { CartLine, CartSnapshot, CartTotals, StoredCart, StoredLine } from './types';

/**
 * The cart. One store, three surfaces: the header badge, the drawer, and
 * /cart.
 *
 * The source had three separate implementations that never spoke to each
 * other — an `items` array in the homepage drawer, a `PRICES` map on the cart
 * page, and a `base = 4650` constant at checkout. Adding something in one
 * place changed nothing anywhere else.
 *
 * Design notes:
 *
 * - **Stored lines carry no prices.** See ./types.ts. Prices come from
 *   /catalog.json, which is prerendered from the same catalog the pages are
 *   built from, so the cart cannot show a price the shop does not.
 * - **Catalog is the authority on existence too.** A line whose slug has left
 *   the catalog is marked unresolved and excluded from totals rather than
 *   silently priced at zero.
 * - **Cross-tab sync** via the `storage` event: add something in one tab and
 *   the other tab's badge follows.
 * - Writes are debounced; renders are not. A quantity click should feel
 *   instant while localStorage catches up.
 */

const STORAGE_KEY = 'forme:cart';
const CART_VERSION = 1;
const CATALOG_URL = '/catalog.json';

interface CatalogEntry {
  slug: string;
  name: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  image: string;
  imageAlt: string;
  url: string;
}

type Listener = (snapshot: CartSnapshot) => void;

let cart: StoredCart = { version: CART_VERSION, lines: [] };
let catalog: Map<string, CatalogEntry> | null = null;
let giftWrap = false;
let deliveryMethod: 'standard' | 'express' = 'standard';
const listeners = new Set<Listener>();
let writeTimer = 0;

/* ── persistence ──────────────────────────────────────────────────────── */

function read(): StoredCart {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { version: CART_VERSION, lines: [] };
    const parsed = JSON.parse(raw) as StoredCart;
    // A cart from an older shape is discarded rather than migrated. It is a
    // shopping cart, not a document — losing it is a smaller harm than
    // rendering it wrongly.
    if (parsed.version !== CART_VERSION || !Array.isArray(parsed.lines)) {
      return { version: CART_VERSION, lines: [] };
    }
    return {
      version: CART_VERSION,
      promo: typeof parsed.promo === 'string' ? parsed.promo : undefined,
      lines: parsed.lines
        .filter((line) => line && typeof line.slug === 'string' && typeof line.variantId === 'string')
        .map((line) => ({
          slug: line.slug,
          variantId: line.variantId,
          quantity: clampQuantity(Number(line.quantity) || 1),
          options: line.options,
        })),
    };
  } catch {
    // Private-mode Safari and quota errors both throw here. An unusable
    // localStorage should degrade to a session-only cart, not a broken page.
    return { version: CART_VERSION, lines: [] };
  }
}

function write(): void {
  window.clearTimeout(writeTimer);
  writeTimer = window.setTimeout(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
    } catch {
      /* Quota or private mode — the in-memory cart still works for this tab. */
    }
  }, 120);
}

function clampQuantity(n: number): number {
  return Math.min(COMMERCE.maxLineQuantity, Math.max(1, Math.floor(n)));
}

/* ── catalog join ─────────────────────────────────────────────────────── */

async function loadCatalog(): Promise<Map<string, CatalogEntry>> {
  if (catalog) return catalog;
  try {
    const response = await fetch(CATALOG_URL);
    if (!response.ok) throw new Error(String(response.status));
    const data = (await response.json()) as { products: CatalogEntry[] };
    catalog = new Map(data.products.map((product) => [product.slug, product]));
  } catch {
    // Offline or a failed deploy: show an empty-but-honest cart rather than
    // inventing prices.
    catalog = new Map();
  }
  return catalog;
}

/* ── derivation ───────────────────────────────────────────────────────── */

function buildLines(): CartLine[] {
  return cart.lines.map((line) => {
    const entry = catalog?.get(line.slug);
    if (!entry) {
      return {
        ...line,
        name: line.slug,
        category: '',
        image: '',
        imageAlt: '',
        url: `/products/${line.slug}`,
        unitPrice: 0,
        lineTotal: 0,
        resolved: false,
      };
    }
    return {
      ...line,
      name: entry.name,
      category: entry.category,
      image: entry.image,
      imageAlt: entry.imageAlt,
      url: entry.url,
      unitPrice: entry.price,
      compareAtPrice: entry.compareAtPrice,
      lineTotal: entry.price * line.quantity,
      resolved: true,
    };
  });
}

function buildTotals(lines: CartLine[]): CartTotals {
  const priced = lines.filter((line) => line.resolved);
  const subtotal = sumMoney(priced.map((line) => line.lineTotal));
  const promo = cart.promo ? findPromo(cart.promo) : undefined;
  const discount = promo ? percentOf(subtotal, promo.rate) : 0;
  const delivery = deliveryFor(subtotal, deliveryMethod);
  const wrap = giftWrap ? COMMERCE.giftWrap : 0;

  return {
    itemCount: priced.reduce((n, line) => n + line.quantity, 0),
    subtotal,
    discount,
    delivery,
    giftWrap: wrap,
    // Discount applies to goods, not to delivery — charging delivery on a
    // discounted total is the kind of thing shoppers notice.
    total: subtotal - discount + delivery + wrap,
    toFreeDelivery: amountToFreeDelivery(subtotal),
  };
}

export function snapshot(): CartSnapshot {
  const lines = buildLines();
  return { lines, totals: buildTotals(lines), promo: cart.promo, hydrated: catalog !== null };
}

function notify(): void {
  const current = snapshot();
  for (const listener of listeners) listener(current);
}

/* ── public API ───────────────────────────────────────────────────────── */

export function onCartChange(listener: Listener): () => void {
  listeners.add(listener);
  listener(snapshot());
  return () => listeners.delete(listener);
}

export function addToCart(input: {
  slug: string;
  variantId?: string;
  quantity?: number;
  options?: Record<string, string>;
}): void {
  const variantId = input.variantId || input.slug;
  const quantity = clampQuantity(input.quantity ?? 1);
  const existing = cart.lines.find((line) => line.variantId === variantId);

  if (existing) existing.quantity = clampQuantity(existing.quantity + quantity);
  else cart.lines.push({ slug: input.slug, variantId, quantity, options: input.options });

  write();
  notify();
}

export function setQuantity(variantId: string, quantity: number): void {
  const line = cart.lines.find((l) => l.variantId === variantId);
  if (!line) return;
  if (quantity <= 0) {
    removeFromCart(variantId);
    return;
  }
  line.quantity = clampQuantity(quantity);
  write();
  notify();
}

export function removeFromCart(variantId: string): void {
  cart.lines = cart.lines.filter((line) => line.variantId !== variantId);
  write();
  notify();
}

export function clearCart(): void {
  cart = { version: CART_VERSION, lines: [] };
  write();
  notify();
}

/** Returns false when the code is not recognised, so the UI can say so. */
export function applyPromo(code: string): boolean {
  const promo = findPromo(code);
  if (!promo) return false;
  cart.promo = promo.code;
  write();
  notify();
  return true;
}

export function clearPromo(): void {
  cart.promo = undefined;
  write();
  notify();
}

/** Gift wrap and delivery method are per-session, not persisted. */
export function setGiftWrap(on: boolean): void {
  giftWrap = on;
  notify();
}

export function setDeliveryMethod(method: 'standard' | 'express'): void {
  deliveryMethod = method;
  notify();
}

export function getGiftWrap(): boolean {
  return giftWrap;
}

/** The lines as stored — what M9 posts to the server to price. */
export function getStoredLines(): StoredLine[] {
  return cart.lines.map((line) => ({ ...line }));
}

let initialised = false;

export async function initCart(): Promise<void> {
  if (initialised) return;
  initialised = true;

  cart = read();
  notify(); // Render counts immediately; prices fill in once the catalog lands.

  await loadCatalog();
  notify();

  // Another tab changed the cart.
  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    cart = read();
    notify();
  });
}
