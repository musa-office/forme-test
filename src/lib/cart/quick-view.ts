import { formatMoney } from '@/lib/money';
import { openOverlayById, registerOverlay } from '@/lib/behaviors/overlay';
import { addToCart } from './cart-store';
import {
  defaultSelection,
  findVariant,
  isOptionReachable,
  type OptionGroupLike,
  type VariantLike,
} from '@/lib/catalog/variants';
import { compare } from './collections-store';

/**
 * Quick view and the compare bar — the two card actions the source styled
 * fully and never wired.
 *
 * Both read /catalog.json rather than the page they were triggered from, so
 * they work identically on the homepage, the shop grid and a category page
 * without each of those having to serialise product data.
 */

interface CatalogEntry {
  slug: string;
  name: string;
  category: string;
  price: number;
  compareAtPrice?: number;
  tagline?: string;
  options?: OptionGroupLike[];
  variants?: VariantLike[];
  image: string;
  imageAlt: string;
  url: string;
}

let catalogPromise: Promise<Map<string, CatalogEntry>> | null = null;

function catalog(): Promise<Map<string, CatalogEntry>> {
  catalogPromise ??= fetch('/catalog.json')
    .then((response) => response.json())
    .then((data: { products: CatalogEntry[] }) => new Map(data.products.map((p) => [p.slug, p])))
    .catch(() => new Map<string, CatalogEntry>());
  return catalogPromise;
}

/* ── quick view ───────────────────────────────────────────────────────── */


/* ── quick-view option rendering ──────────────────────────────────────── */

let currentEntry: CatalogEntry | null = null;
let selection: Record<string, string> = {};

/** The chosen values as display labels, keyed by group name. */
function labelsFor(entry: CatalogEntry): Record<string, string> | undefined {
  if (!entry.options?.length) return undefined;
  const labels: Record<string, string> = {};
  for (const group of entry.options) {
    const chosen = group.values.find((value) => value.value === selection[group.name]);
    if (chosen) labels[group.name] = chosen.label;
  }
  return labels;
}

/**
 * Reflect the current selection into the panel: which chips are active, which
 * are unreachable, the price, and whether Add to Cart can be pressed.
 */
function syncVariant(entry: CatalogEntry): void {
  const variants = entry.variants ?? [];
  const variant = variants.length ? findVariant(variants, selection) : undefined;

  const priceEl = document.getElementById('ediQvPrice');
  const wasEl = document.getElementById('ediQvWas');
  const price = variant?.price ?? entry.price;
  const compareAt = variant ? variant.compareAtPrice : entry.compareAtPrice;

  if (priceEl) priceEl.textContent = formatMoney(price);
  if (wasEl) {
    wasEl.textContent = compareAt ? formatMoney(compareAt) : '';
    wasEl.hidden = !compareAt;
  }

  for (const group of entry.options ?? []) {
    for (const chip of document.querySelectorAll<HTMLElement>(
      `[data-qv-group="${cssEscape(group.name)}"]`,
    )) {
      const value = chip.dataset.qvValue!;
      const active = selection[group.name] === value;
      // Greying out a finish that cannot be had with the frame already chosen
      // is computed here; the source shipped one hard-coded "unavailable" pill.
      const reachable = variants.length ? isOptionReachable(variants, selection, group.name, value) : true;

      chip.classList.toggle('is-active', active);
      chip.classList.toggle('is-unavailable', !reachable && !active);
      chip.setAttribute('aria-checked', String(active));
    }

    const label = document.querySelector<HTMLElement>(`[data-qv-label="${cssEscape(group.name)}"]`);
    if (label) {
      const chosen = group.values.find((value) => value.value === selection[group.name]);
      label.textContent = chosen ? chosen.label : '';
    }
  }

  const add = document.getElementById('ediQvAdd') as HTMLButtonElement | null;
  if (add) {
    const buyable = variants.length === 0 || Boolean(variant?.available);
    add.disabled = !buyable;
    add.textContent = buyable ? 'Add to Cart' : 'Unavailable';
  }
}

/** `CSS.escape` with a fallback — attribute selectors here take option names. */
function cssEscape(value: string): string {
  return typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(value) : value.replace(/"/g, '\\"');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderOptions(entry: CatalogEntry): void {
  const host = document.getElementById('ediQvOptions');
  if (!host) return;

  currentEntry = entry;
  const groups = entry.options ?? [];

  if (groups.length === 0) {
    host.innerHTML = '';
    selection = {};
    syncVariant(entry);
    return;
  }

  selection = defaultSelection(groups, entry.variants ?? []);

  host.innerHTML = groups
    .map((group) => {
      const chips = group.values
        .map((value) => {
          const shared = `type="button" role="radio" aria-checked="false" data-qv-group="${escapeHtml(group.name)}" data-qv-value="${escapeHtml(value.value)}" title="${escapeHtml(value.label)}"`;
          return group.kind === 'swatch'
            ? `<button class="edi-qv__swatch" ${shared} style="background:${escapeHtml(value.hex ?? '#ccc')}" aria-label="${escapeHtml(value.label)}"></button>`
            : `<button class="edi-qv__pill" ${shared}>${escapeHtml(value.label)}</button>`;
        })
        .join('');

      return `
        <div class="edi-qv__option">
          <p class="edi-qv__option-label">
            ${escapeHtml(group.name)} — <span data-qv-label="${escapeHtml(group.name)}"></span>
          </p>
          <div class="${group.kind === 'swatch' ? 'edi-qv__swatches' : 'edi-qv__pills'}" role="radiogroup" aria-label="${escapeHtml(group.name)}">
            ${chips}
          </div>
        </div>`;
    })
    .join('');

  syncVariant(entry);
}

function initQuickView(): void {
  const panel = document.getElementById('ediQuickView');
  if (!panel) return;

  // No trigger: quick view is opened from any product card, not one fixed
  // control. (An earlier version injected a hidden proxy button to satisfy the
  // controller — an empty, unlabelled <button> in every page's DOM purely to
  // fit an API. Making `trigger` optional was the better fix.)
  registerOverlay({
    panel: 'ediQuickView',
    openClass: 'edi-qv--open',
    closeButton: 'ediQvClose',
    initialFocus: '#ediQvAdd',
    // The panel paints its own dim layer (`.edi-qv__backdrop`, from the source
    // CSS). Using the shared one as well stacked two translucent blacks —
    // 0.52 over 0.62 — and made the page behind noticeably darker here than
    // behind any other panel.
    backdrop: false,
  });

  let currentSlug = '';

  document.addEventListener('click', async (event) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-quick-view]');
    if (!button) return;

    const slug = button.dataset.quickView!;
    const entry = (await catalog()).get(slug);
    if (!entry) return;

    currentSlug = slug;

    const set = (id: string, value: string) => {
      const el = document.getElementById(id);
      if (el) el.textContent = value;
    };

    const image = document.getElementById('ediQvImage') as HTMLImageElement | null;
    if (image) {
      image.src = entry.image;
      image.alt = entry.imageAlt;
    }
    set('ediQvCategory', entry.category);
    set('ediQvName', entry.name);

    // The panel has its own price elements; the first version injected
    // product-card classes in here instead, which is why the was-price never
    // picked up the panel's styling.
    set('ediQvPrice', formatMoney(entry.price));
    const was = document.getElementById('ediQvWas');
    if (was) {
      was.textContent = entry.compareAtPrice ? formatMoney(entry.compareAtPrice) : '';
      was.hidden = !entry.compareAtPrice;
    }

    set('ediQvDesc', entry.tagline ?? '');

    renderOptions(entry);

    const link = document.getElementById('ediQvLink') as HTMLAnchorElement | null;
    if (link) link.href = entry.url;

    openOverlayById('ediQuickView');
  });

  // Delegated, and bound once — the chips are re-rendered on every open, so a
  // listener per chip would accumulate. See scripts/check-bindings.mjs.
  document.getElementById('ediQvOptions')?.addEventListener('click', (event) => {
    const chip = (event.target as HTMLElement).closest<HTMLElement>('[data-qv-group]');
    if (!chip || !currentEntry || chip.classList.contains('is-unavailable')) return;
    selection = { ...selection, [chip.dataset.qvGroup!]: chip.dataset.qvValue! };
    syncVariant(currentEntry);
  });

  document.getElementById('ediQvAdd')?.addEventListener('click', () => {
    if (!currentSlug || !currentEntry) return;

    const variant = currentEntry.variants?.length
      ? findVariant(currentEntry.variants, selection)
      : undefined;
    if (currentEntry.variants?.length && !variant?.available) return;

    addToCart({
      slug: currentSlug,
      variantId: variant?.id,
      // Human labels, not slugs — the cart displays these. See
      // product-options.ts for the same decision on the product page.
      options: labelsFor(currentEntry),
    });
    openOverlayById('ediCart');
  });
}

/* ── compare bar ──────────────────────────────────────────────────────── */

function initCompareBar(): void {
  const bar = document.getElementById('ediCompareBar');
  const items = document.getElementById('ediCompareItems');
  const count = document.getElementById('ediCompareCount');
  if (!bar || !items) return;

  compare.subscribe(async (slugs) => {
    const hasAny = slugs.length > 0;

    // `hidden` takes it out of the layout; `--open` is what removes the
    // `translateY` that parks it below the fold. Setting only the first left a
    // bar that reported itself visible and sat entirely off-screen — the
    // compare feature looked like it did nothing at all.
    bar.hidden = !hasAny;
    bar.classList.toggle('edi-compare-bar--open', hasAny);

    // Reserve room for the bar so it does not cover the end of the page. Set on
    // the root rather than per page, because the bar follows the shopper
    // everywhere.
    document.documentElement.style.setProperty(
      '--compare-bar-height',
      hasAny ? `${bar.offsetHeight}px` : '0px',
    );

    if (count) count.textContent = String(slugs.length);
    if (slugs.length === 0) {
      items.innerHTML = '';
      return;
    }

    const map = await catalog();
    items.innerHTML = slugs
      .map((slug) => {
        const entry = map.get(slug);
        if (!entry) return '';
        // A slot is a 46×54 thumbnail, nothing more — the name and the remove
        // control were rendered inside it at first, which squeezed the image
        // to nothing and clipped the title to "A ARM". The name lives in the
        // accessible label instead, where a screen reader still reads it.
        return `
          <div class="edi-compare-bar__slot" title="${entry.name}">
            <img src="${entry.image}" alt="${entry.name}" loading="lazy" />
            <button
              class="edi-compare-bar__slot-remove"
              type="button"
              data-compare-remove="${slug}"
              aria-label="Remove ${entry.name} from comparison"
            >×</button>
          </div>`;
      })
      .join('');
  });

  document.addEventListener('click', (event) => {
    const remove = (event.target as HTMLElement).closest<HTMLElement>('[data-compare-remove]');
    if (remove) compare.remove(remove.dataset.compareRemove!);
    if ((event.target as HTMLElement).closest('#ediCompareClear')) compare.clear();
  });
}

export function initQuickViewAndCompare(): void {
  initQuickView();
  initCompareBar();
}
