/**
 * Option selection on the product page: swatches, finish pills and quantity.
 *
 * The source's selectors changed a label and nothing else — no variant was
 * resolved, no price updated, and the "Add to Cart" button always referred to
 * the product's base price regardless of what was picked. The Ebony finish was
 * even marked unavailable and remained fully selectable.
 *
 * This resolves a real variant from `window.__FORME_VARIANTS__` (serialised by
 * the page) on every change, reflects the choice in the URL so a configured
 * product can be linked or reloaded, and disables the CTA when the chosen
 * combination cannot be bought. M7 reads the resolved variant when wiring
 * add-to-cart.
 */

import { formatMoney } from '@/lib/money';
import { findVariant } from '@/lib/catalog/variants';

interface Variant {
  id: string;
  options: Record<string, string>;
  price: number;
  compareAtPrice?: number;
  available: boolean;
}

declare global {
  interface Window {
    __FORME_VARIANTS__?: Variant[];
    /** The currently resolved variant, read by the cart in M7. */
    __FORME_SELECTED__?: Variant;
    /**
     * The chosen options as HUMAN LABELS ("Cream Marble"), not slugs
     * ("cream-marble"), for the cart to display.
     *
     * The variant's own `options` are slugs because that is what resolves a
     * variant, and the cart was showing those directly — so a line read
     * "cream marble" in lower case, and "Natural Bouclé" lost its accent. The
     * label is the string the shopper actually clicked.
     */
    __FORME_SELECTED_LABELS__?: Record<string, string>;
  }
}

const ACTIVE = 'is-active';

export function initProductOptions(): void {
  const root = document.querySelector<HTMLElement>('.pdp-info');
  const variants = window.__FORME_VARIANTS__;
  if (!root || !variants?.length) return;

  const groups = Array.from(root.querySelectorAll<HTMLElement>('[data-option-group]'));
  const selection: Record<string, string> = {};

  // Seed from the URL so /products/x?Leather=charcoal opens on that variant —
  // which is what the product-card swatch links promise.
  const params = new URLSearchParams(window.location.search);
  for (const group of groups) {
    const name = group.dataset.optionGroup!;
    const buttons = Array.from(group.querySelectorAll<HTMLElement>('[data-option-value]'));
    const fromUrl = params.get(name);
    const initial =
      buttons.find((b) => b.dataset.optionValue === fromUrl) ??
      buttons.find((b) => b.classList.contains(ACTIVE)) ??
      buttons[0];
    selection[name] = initial?.dataset.optionValue ?? '';
  }

  const priceEl = root.querySelector<HTMLElement>('.pdp-info__price');
  const addBtn = root.querySelector<HTMLButtonElement>('[data-add-to-cart]');
  const addLabel = addBtn?.querySelector<HTMLElement>('[data-add-label]');
  const buyBtn = root.querySelector<HTMLButtonElement>('[data-buy-now]');
  const leadEl = root.querySelector<HTMLElement>('.pdp-lead__text');
  const leadDefault = leadEl?.innerHTML ?? '';

  // Shared with quick view — see src/lib/catalog/variants.ts for why this
  // matching lives in one place.
  const findSelected = () => findVariant(variants, selection);

  const render = () => {
    for (const group of groups) {
      const name = group.dataset.optionGroup!;
      for (const button of group.querySelectorAll<HTMLElement>('[data-option-value]')) {
        const on = button.dataset.optionValue === selection[name];
        button.classList.toggle(ACTIVE, on);
        button.setAttribute('aria-checked', String(on));
        button.tabIndex = on ? 0 : -1;
      }
      // The source printed the chosen swatch name into a label; keep that.
      const label = group.parentElement?.querySelector<HTMLElement>('[data-option-selected]');
      if (label) {
        const chosen = group.querySelector<HTMLElement>(`[data-option-value="${selection[name]}"]`);
        label.textContent = chosen ? `— ${chosen.dataset.optionLabel ?? chosen.dataset.optionValue}` : '';
      }
    }

    const variant = findSelected();
    window.__FORME_SELECTED__ = variant;

    // Display labels, collected from the buttons that are currently active.
    const labels: Record<string, string> = {};
    for (const group of groups) {
      const name = group.dataset.optionGroup!;
      const chosen = group.querySelector<HTMLElement>(`[data-option-value="${selection[name]}"]`);
      if (chosen) labels[name] = chosen.dataset.optionLabel ?? chosen.dataset.optionValue ?? '';
    }
    window.__FORME_SELECTED_LABELS__ = labels;

    if (variant && priceEl) priceEl.textContent = formatMoney(variant.price);

    const available = variant?.available ?? false;
    if (addBtn) {
      addBtn.disabled = !available;
      addBtn.dataset.variantId = variant?.id ?? '';
      if (addLabel) {
        addLabel.textContent = available && variant ? formatMoney(variant.price) : '';
      }
      addBtn.firstChild!.textContent = available ? 'Add to Cart' : 'Unavailable';
    }
    if (buyBtn) buyBtn.disabled = !available;

    if (leadEl) {
      leadEl.innerHTML = available
        ? leadDefault
        : '<strong>Unavailable</strong> · this combination is not currently made';
    }

    // Keep the URL in step without adding a history entry per click.
    const next = new URLSearchParams(window.location.search);
    for (const [name, value] of Object.entries(selection)) next.set(name, value);
    window.history.replaceState({}, '', `${window.location.pathname}?${next}`);
  };

  for (const group of groups) {
    const name = group.dataset.optionGroup!;
    const buttons = Array.from(group.querySelectorAll<HTMLElement>('[data-option-value]'));

    buttons.forEach((button, i) => {
      button.addEventListener('click', () => {
        selection[name] = button.dataset.optionValue!;
        render();
      });

      // radiogroup semantics: arrows move between options.
      button.addEventListener('keydown', (e) => {
        const moves: Record<string, number> = {
          ArrowRight: i + 1,
          ArrowDown: i + 1,
          ArrowLeft: i - 1,
          ArrowUp: i - 1,
        };
        const next = moves[e.key];
        if (next === undefined) return;
        e.preventDefault();
        const target = buttons[(next + buttons.length) % buttons.length];
        target.focus();
        target.click();
      });
    });
  }

  render();
}

/** Quantity stepper. Clamped to the input's own min/max. */
export function initQuantity(): void {
  const input = document.getElementById('qty-val') as HTMLInputElement | null;
  if (!input) return;

  const min = Number(input.min || 1);
  const max = Number(input.max || 99);
  const clamp = (n: number) => Math.min(max, Math.max(min, n));

  const step = (delta: number) => {
    input.value = String(clamp(Number(input.value || min) + delta));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  };

  document.getElementById('qty-minus')?.addEventListener('click', () => step(-1));
  document.getElementById('qty-plus')?.addEventListener('click', () => step(1));

  // Typed input needs clamping too; the source only guarded the buttons, so a
  // shopper could type 999 or -5 straight into the field.
  input.addEventListener('change', () => {
    const parsed = Number(input.value);
    input.value = String(Number.isFinite(parsed) ? clamp(parsed) : min);
  });
}
