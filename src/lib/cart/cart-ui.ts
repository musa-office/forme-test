import { formatMoney } from '@/lib/money';
import { COMMERCE } from '@/config/commerce';
import { openOverlayById } from '@/lib/behaviors/overlay';
import {
  addToCart,
  applyPromo,
  clearPromo,
  initCart,
  onCartChange,
  removeFromCart,
  setQuantity,
} from './cart-store';
import { compare, wishlist } from './collections-store';
import type { CartLine, CartSnapshot } from './types';

/**
 * Binds the cart store to the DOM: the header badge, the drawer, and the
 * add/wishlist/compare controls that M6 rendered inert.
 *
 * Runs on every page, because the header and the drawer are on every page.
 * Everything here is defensive about missing elements for the same reason.
 */

const pad = (n: number) => String(n).padStart(2, '0');

/* ── header badge ─────────────────────────────────────────────────────── */

function renderBadge(snapshot: CartSnapshot): void {
  const badge = document.getElementById('ediCartBadge');
  if (!badge) return;
  const count = snapshot.totals.itemCount;
  badge.textContent = String(count);
  badge.hidden = count === 0;

  const trigger = document.getElementById('ediCartTrigger');
  trigger?.setAttribute('aria-label', count === 0 ? 'Cart, empty' : `Cart, ${count} item${count === 1 ? '' : 's'}`);
}

/* ── drawer ───────────────────────────────────────────────────────────── */

function lineMarkup(line: CartLine, index: number): string {
  const meta = line.options
    ? Object.values(line.options)
        // Newer lines already hold labels ("Cream Marble"). Older ones, saved
        // before that change, hold slugs — title-case those rather than
        // showing "cream marble".
        .map((v) => (/[A-Z]/.test(v) ? v : v.replace(/-/g, ' ').replace(/\w/g, (c) => c.toUpperCase())))
        .join(' · ')
    : line.category;

  // The source rendered the drawer with innerHTML too; the difference is that
  // every interpolated value here comes from the catalog or a number, never
  // from user input, so there is nothing to inject.
  return `
    <div class="edi-cart-item" data-variant-id="${line.variantId}">
      <div class="edi-cart-item__img">
        <a href="${line.url}"><img src="${line.image}" alt="${line.imageAlt}" loading="lazy" /></a>
      </div>
      <div>
        <p class="edi-cart-item__idx">${pad(index + 1)} — ${meta}</p>
        <p class="edi-cart-item__name"><a href="${line.url}">${line.name}</a></p>
        <div class="edi-cart-item__footer">
          <span class="edi-cart-item__price">${formatMoney(line.lineTotal)}</span>
          <div class="edi-cart-item__qty">
            <button class="edi-cart-item__qty-btn" type="button" data-qty-dec="${line.variantId}" aria-label="Decrease quantity of ${line.name}">−</button>
            <span class="edi-cart-item__qty-num">${line.quantity}</span>
            <button class="edi-cart-item__qty-btn" type="button" data-qty-inc="${line.variantId}" aria-label="Increase quantity of ${line.name}"${line.quantity >= COMMERCE.maxLineQuantity ? ' disabled' : ''}>+</button>
          </div>
        </div>
        <button class="edi-cart-item__remove" type="button" data-remove="${line.variantId}">Remove</button>
      </div>
    </div>`;
}

function renderDrawer(snapshot: CartSnapshot): void {
  const items = document.getElementById('ediCartItems');
  const content = document.getElementById('ediCartContent');
  const empty = document.getElementById('ediCartEmpty');
  const ship = document.getElementById('ediCartShip');
  if (!items || !content || !empty) return;

  const { lines, totals } = snapshot;
  const hasItems = lines.length > 0;

  content.hidden = !hasItems;
  empty.hidden = hasItems;
  if (ship) ship.hidden = !hasItems;
  if (!hasItems) return;

  items.innerHTML = lines.map(lineMarkup).join('');

  const set = (id: string, value: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  set('ediCartCount', `(${totals.itemCount} ${totals.itemCount === 1 ? 'item' : 'items'})`);
  set('ediSubLabel', `Subtotal (${totals.itemCount} ${totals.itemCount === 1 ? 'item' : 'items'})`);
  set('ediSubtotal', formatMoney(totals.subtotal));
  set('ediTotal', formatMoney(totals.total));
  set('ediCheckoutTotal', formatMoney(totals.total));

  const delivery = document.getElementById('ediDelivery');
  if (delivery) {
    delivery.innerHTML =
      totals.delivery === 0 ? '<span class="free-mark">Complimentary</span>' : formatMoney(totals.delivery);
  }

  const discRow = document.getElementById('ediDiscRow');
  if (discRow) {
    discRow.hidden = totals.discount === 0;
    set('ediDisc', `−${formatMoney(totals.discount)}`);
  }

  // Free-delivery progress.
  const shipText = document.getElementById('ediShipText');
  const shipFill = document.getElementById('ediShipFill');
  if (shipText) {
    shipText.innerHTML =
      totals.toFreeDelivery === 0
        ? '<strong>Complimentary delivery</strong> applied to your order'
        : `Spend <strong>${formatMoney(totals.toFreeDelivery)}</strong> more for complimentary delivery`;
  }
  if (shipFill) {
    const progress = Math.min(100, (totals.subtotal / COMMERCE.freeDeliveryThreshold) * 100);
    shipFill.style.width = `${progress}%`;
  }
  ship?.classList.toggle('edi-cart__ship--free', totals.toFreeDelivery === 0);
}

/* ── add-to-cart controls ─────────────────────────────────────────────── */

/** Brief confirmation on the button itself — no toast system to maintain. */
function flashAdded(button: HTMLElement): void {
  const label = button.textContent;
  button.classList.add('is-added');
  button.textContent = 'Added';
  window.setTimeout(() => {
    button.classList.remove('is-added');
    button.textContent = label;
  }, 1200);
}

function bindAddButtons(): void {
  document.addEventListener('click', (event) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-add-to-cart]');
    if (!target || target.hasAttribute('disabled')) return;

    const slug = target.dataset.addToCart!;
    // On the product page the resolved variant and quantity are authoritative;
    // on a card there is only the product.
    const selected = window.__FORME_SELECTED__;
    const onProductPage = Boolean(target.closest('.pdp-info'));
    const quantityInput = document.getElementById('qty-val') as HTMLInputElement | null;

    addToCart({
      slug,
      variantId: onProductPage ? selected?.id : undefined,
      // Labels, not slugs — see __FORME_SELECTED_LABELS__. The server resolves
      // the variant from `variantId`, so `options` is display-only and safe to
      // carry human text.
      options: onProductPage ? window.__FORME_SELECTED_LABELS__ : undefined,
      quantity: onProductPage ? Number(quantityInput?.value || 1) : 1,
    });

    flashAdded(target);
    openOverlayById('ediCart');
  });
}

function bindDrawerControls(): void {
  document.addEventListener('click', (event) => {
    const el = event.target as HTMLElement;

    const dec = el.closest<HTMLElement>('[data-qty-dec]');
    if (dec) {
      const row = dec.closest('.edi-cart-item');
      const current = Number(row?.querySelector('.edi-cart-item__qty-num')?.textContent ?? 1);
      setQuantity(dec.dataset.qtyDec!, current - 1);
      return;
    }

    const inc = el.closest<HTMLElement>('[data-qty-inc]');
    if (inc) {
      const row = inc.closest('.edi-cart-item');
      const current = Number(row?.querySelector('.edi-cart-item__qty-num')?.textContent ?? 1);
      setQuantity(inc.dataset.qtyInc!, current + 1);
      return;
    }

    const remove = el.closest<HTMLElement>('[data-remove]');
    if (remove) removeFromCart(remove.dataset.remove!);
  });

  // Promo field.
  const toggle = document.getElementById('ediPromoToggle');
  const field = document.getElementById('ediPromoField');
  toggle?.addEventListener('click', () => {
    const open = toggle.getAttribute('aria-expanded') === 'true';
    toggle.setAttribute('aria-expanded', String(!open));
    field?.classList.toggle('is-open', !open);
    // The chevron rotation hangs off the TOGGLE, not the field.
    toggle.classList.toggle('is-open', !open);

    // Collapsing takes the message with it. Otherwise "That code is not
    // recognised" hangs under a closed field with nothing to relate to.
    if (open) document.getElementById('ediPromoSuccess')?.classList.remove('is-shown');
  });

  document.getElementById('ediPromoApply')?.addEventListener('click', () => {
    const input = document.getElementById('ediPromoInput') as HTMLInputElement | null;
    const message = document.getElementById('ediPromoSuccessMsg');
    const box = document.getElementById('ediPromoSuccess');
    if (!input || !message || !box) return;

    if (!input.value.trim()) {
      clearPromo();
      box.classList.remove('is-shown');
      return;
    }

    const ok = applyPromo(input.value);
    box.classList.add('is-shown');
    box.classList.toggle('is-error', !ok);
    message.textContent = ok ? `${input.value.toUpperCase()} applied` : 'That code is not recognised';
    if (ok) input.value = '';
  });
}

/* ── wishlist and compare ─────────────────────────────────────────────── */

function bindListButtons(): void {
  document.addEventListener('click', (event) => {
    const el = event.target as HTMLElement;

    const wish = el.closest<HTMLElement>('[data-wishlist]');
    if (wish) {
      const on = wishlist.toggle(wish.dataset.wishlist!);
      wish.classList.toggle('product-card__icon-pill--wished', on);
      wish.classList.add('product-card__icon-pill--pop');
      window.setTimeout(() => wish.classList.remove('product-card__icon-pill--pop'), 400);
      return;
    }

    const cmp = el.closest<HTMLElement>('[data-compare]');
    if (cmp) {
      const on = compare.toggle(cmp.dataset.compare!);
      cmp.classList.toggle('product-card__icon-pill--comparing', on);
    }
  });

  // Reflect stored state onto whatever is on this page.
  const paint = (selector: string, className: string) => (slugs: string[]) => {
    for (const button of document.querySelectorAll<HTMLElement>(selector)) {
      const slug = button.dataset.wishlist ?? button.dataset.compare;
      const on = Boolean(slug && slugs.includes(slug));
      button.classList.toggle(className, on);
      button.setAttribute('aria-pressed', String(on));
    }
  };

  wishlist.subscribe(paint('[data-wishlist]', 'product-card__icon-pill--wished'));
  compare.subscribe(paint('[data-compare]', 'product-card__icon-pill--comparing'));
}

/* ── entry point ──────────────────────────────────────────────────────── */

export function initCartUI(): void {
  onCartChange((snapshot) => {
    renderBadge(snapshot);
    renderDrawer(snapshot);
  });

  bindAddButtons();
  bindDrawerControls();
  bindListButtons();

  wishlist.init();
  compare.init();
  void initCart();
}
