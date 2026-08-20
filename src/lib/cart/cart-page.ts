import { formatMoney } from '@/lib/money';
import { COMMERCE } from '@/config/commerce';
import { clearCart, getGiftWrap, onCartChange, removeFromCart, setDeliveryMethod, setGiftWrap, setQuantity } from './cart-store';
import type { CartLine, CartSnapshot } from './types';

/**
 * Renders /cart from the cart store.
 *
 * The page is prerendered as an empty shell and filled here, because the cart
 * lives in localStorage — server-rendering line items would bake one visitor's
 * cart into the CDN copy everyone else receives.
 *
 * The source's cart page was three hard-coded rows with a `PRICES` map beside
 * them, and recomputed totals by reading prices back out of the DOM.
 */

const els = {
  root: () => document.querySelector<HTMLElement>('.cart-page'),
  list: () => document.getElementById('cartLines'),
  empty: () => document.getElementById('cartEmpty'),
  body: () => document.getElementById('cartBody'),
  count: () => document.getElementById('cart-header-count'),
  ghost: () => document.getElementById('cartGhostNum'),
  summaryItems: () => document.getElementById('osItems'),
};

/**
 * Newer cart lines store human labels ("Cream Marble"); lines saved before
 * that change hold slugs. Title-case the old ones rather than rendering
 * "cream marble" — a saved cart must keep working across an upgrade.
 */
function optionLabel(value: string): string {
  if (/[A-Z]/.test(value)) return value;
  return value.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function lineMarkup(line: CartLine): string {
  if (!line.resolved) {
    // A saved cart can outlive the product it points at. Say so rather than
    // pricing it at zero and letting it into a total.
    return `
      <article class="cart-item cart-item--unresolved" data-variant-id="${line.variantId}">
        <div>
          <p class="cart-item__name">${line.slug}</p>
          <p class="cart-item__unresolved-note">This piece is no longer available.</p>
          <button class="cart-item__action-btn cart-item__action-btn--remove" type="button" data-remove="${line.variantId}">Remove</button>
        </div>
      </article>`;
  }

  // FOUR grid children, one per column of `.cart-cols`:
  //   img-wrap (104px) · info (1fr) · qty-wrap (116px) · price-wrap (140px)
  //
  // An earlier version wrapped the quantity and the price together in a
  // `.cart-item__right` div. That gave the grid only three children, so the
  // price landed in the QUANTITY column and stacked under the stepper while
  // the PRICE column sat empty. Adding a wrapper to a grid child is never
  // free — it consumes a track.
  return `
    <article class="cart-item" data-variant-id="${line.variantId}">
      <div class="cart-item__img-wrap">
        <a href="${line.url}" aria-label="View ${line.name}">
          <img src="${line.image}" alt="${line.imageAlt}" loading="lazy" />
        </a>
      </div>

      <div class="cart-item__info">
        <p class="cart-item__category">${line.category}</p>
        <a href="${line.url}" class="cart-item__name">${line.name}</a>
        ${
          line.options
            ? `<div class="cart-item__variants">${Object.values(line.options)
                .map((value) => `<span class="cart-item__variant-tag">${optionLabel(value)}</span>`)
                .join('')}</div>`
            : ''
        }
        <div class="cart-item__actions">
          <button class="cart-item__action-btn cart-item__action-btn--remove" type="button" data-remove="${line.variantId}">Remove</button>
        </div>
      </div>

      <div class="cart-item__qty-wrap">
        <div class="cart-qty" role="group" aria-label="Quantity for ${line.name}">
          <button class="cart-qty__btn" type="button" data-qty-dec="${line.variantId}" aria-label="Decrease quantity">−</button>
          <input class="cart-qty__val" type="number" value="${line.quantity}" min="1" max="${COMMERCE.maxLineQuantity}" data-qty-set="${line.variantId}" aria-label="Quantity" />
          <button class="cart-qty__btn" type="button" data-qty-inc="${line.variantId}" aria-label="Increase quantity"${line.quantity >= COMMERCE.maxLineQuantity ? ' disabled' : ''}>+</button>
        </div>
      </div>

      <div class="cart-item__price-wrap">
        <p class="cart-item__price">${formatMoney(line.lineTotal)}</p>
        <p class="cart-item__unit-price">${formatMoney(line.unitPrice)} each</p>
      </div>
    </article>`;
}

function summaryItemMarkup(line: CartLine): string {
  return `
    <div class="os-item">
      <div class="os-item__thumb"><img src="${line.image}" alt="" loading="lazy" /></div>
      <span class="os-item__name">${line.name}</span>
      <span class="os-item__qty">× ${line.quantity}</span>
      <span class="os-item__price">${formatMoney(line.lineTotal)}</span>
    </div>`;
}

function render(snapshot: CartSnapshot): void {
  const root = els.root();
  if (!root) return;

  const { lines, totals } = snapshot;
  const hasItems = lines.length > 0;

  root.dataset.cartState = snapshot.hydrated ? 'ready' : 'loading';

  const body = els.body();
  const empty = els.empty();
  if (body) body.hidden = !hasItems;
  if (empty) empty.hidden = hasItems;

  const list = els.list();
  if (list) list.innerHTML = lines.map(lineMarkup).join('');

  const summary = els.summaryItems();
  if (summary) summary.innerHTML = lines.filter((l) => l.resolved).map(summaryItemMarkup).join('');

  const set = (id: string, value: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  const plural = totals.itemCount === 1 ? 'Item' : 'Items';
  set('cart-header-count', `${totals.itemCount} ${plural}`);
  const ghost = els.ghost();
  if (ghost) ghost.textContent = String(totals.itemCount);

  set('os-subtotal-label', `Subtotal (${totals.itemCount} ${plural.toLowerCase()})`);
  set('summary-subtotal', formatMoney(totals.subtotal));
  set('summary-total', formatMoney(totals.total));

  const deliveryValue = document.getElementById('os-delivery-val');
  if (deliveryValue) {
    deliveryValue.textContent = totals.delivery === 0 ? 'Free' : formatMoney(totals.delivery);
    deliveryValue.classList.toggle('os-row__value--free', totals.delivery === 0);
  }

  const discountRow = document.getElementById('os-discount-row');
  if (discountRow) {
    discountRow.hidden = totals.discount === 0;
    set('os-discount-val', `− ${formatMoney(totals.discount)}`);
  }

  const giftRow = document.getElementById('os-giftwrap-row');
  if (giftRow) {
    giftRow.hidden = totals.giftWrap === 0;
    set('os-giftwrap-val', `+ ${formatMoney(totals.giftWrap)}`);
  }

  const note = document.getElementById('cartDeliveryNote');
  if (note) {
    note.textContent =
      totals.toFreeDelivery === 0
        ? 'Free delivery confirmed'
        : `${formatMoney(totals.toFreeDelivery)} more for free delivery`;
  }

  const checkout = document.getElementById('cartCheckoutBtn') as HTMLAnchorElement | null;
  if (checkout) {
    checkout.setAttribute('aria-disabled', String(!hasItems));
    checkout.classList.toggle('is-disabled', !hasItems);
  }
}

export function initCartPage(): void {
  if (!els.root()) return;

  onCartChange(render);

  document.addEventListener('click', (event) => {
    const el = event.target as HTMLElement;

    const dec = el.closest<HTMLElement>('[data-qty-dec]');
    if (dec) {
      const input = dec.parentElement?.querySelector<HTMLInputElement>('[data-qty-set]');
      setQuantity(dec.dataset.qtyDec!, Number(input?.value ?? 1) - 1);
      return;
    }

    const inc = el.closest<HTMLElement>('[data-qty-inc]');
    if (inc) {
      const input = inc.parentElement?.querySelector<HTMLInputElement>('[data-qty-set]');
      setQuantity(inc.dataset.qtyInc!, Number(input?.value ?? 1) + 1);
      return;
    }

    const remove = el.closest<HTMLElement>('[data-remove]');
    if (remove) removeFromCart(remove.dataset.remove!);

    if (el.closest('#cartClear')) clearCart();
  });

  // Typed quantity, which the source left unclamped.
  document.addEventListener('change', (event) => {
    const input = (event.target as HTMLElement).closest<HTMLInputElement>('[data-qty-set]');
    if (!input) return;
    setQuantity(input.dataset.qtySet!, Number(input.value));
  });

  // Delivery method.
  for (const option of document.querySelectorAll<HTMLElement>('[data-delivery-method]')) {
    option.addEventListener('click', () => {
      const method = option.dataset.deliveryMethod as 'standard' | 'express';
      setDeliveryMethod(method);
      for (const other of document.querySelectorAll('[data-delivery-method]')) {
        other.classList.toggle('is-selected', other === option);
        other.querySelector('input')?.toggleAttribute('checked', other === option);
      }
    });
  }

  // Gift wrap.
  const giftToggle = document.getElementById('gift-wrap-toggle');
  giftToggle?.addEventListener('click', () => {
    const on = !getGiftWrap();
    setGiftWrap(on);

    // `is-on` belongs on the `.gift-wrap` BLOCK, not on the switch. The
    // stylesheet keys both the track colour and the knob's translate off
    // `.gift-wrap.is-on .gift-wrap__switch`, so putting the class on the
    // switch itself left the control looking permanently off — while the
    // €45 quietly appeared in the total. A toggle whose state you can only
    // discover by reading the summary is worse than one that does nothing.
    giftToggle.closest('.gift-wrap')?.classList.toggle('is-on', on);
    giftToggle.setAttribute('aria-checked', String(on));
  });

  // Order note / gift message accordions, with their character counters.
  for (const trigger of document.querySelectorAll<HTMLElement>('.cart-options__trigger')) {
    trigger.addEventListener('click', () => {
      const open = trigger.getAttribute('aria-expanded') === 'true';
      trigger.setAttribute('aria-expanded', String(!open));
      const body = document.getElementById(trigger.getAttribute('aria-controls') ?? '');
      body?.classList.toggle('is-open', !open);
    });
  }

  for (const textarea of document.querySelectorAll<HTMLTextAreaElement>('.cart-options__textarea')) {
    const counter = textarea.parentElement?.querySelector('span');
    textarea.addEventListener('input', () => {
      if (counter) counter.textContent = String(textarea.value.length);
    });
  }
}
