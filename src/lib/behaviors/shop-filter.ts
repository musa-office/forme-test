/**
 * Faceted filtering, sorting and pagination for the shop grid.
 *
 * The source's sidebar was decoration. Checkbox handlers toggled a tick and
 * bumped a counter without filtering; the price slider had no JavaScript at
 * all; the stock switch did nothing; and the category counts were hard-coded
 * numbers (42/31/24/36) beside a twelve-product grid. Only the chips above the
 * grid filtered, by lowercasing the visible category label and comparing
 * strings — so renaming a category silently emptied its own filter.
 *
 * This reads real values off the cards' data attributes and keeps the whole
 * state in the URL, so a filtered view can be linked, bookmarked, and reached
 * with the back button. That is also why filtering is client-side: every shop
 * surface is prerendered to the CDN, and a server round-trip per checkbox
 * would give that up for no benefit at this catalogue size.
 */

interface FilterState {
  categories: string[];
  /** Finish labels, matched against a card's `data-colours`. */
  colours: string[];
  collections: string[];
  maxPrice: number | null;
  inStockOnly: boolean;
  onSaleOnly: boolean;
  sort: string;
  page: number;
}

const PER_PAGE = 12;

function readState(): FilterState {
  const params = new URLSearchParams(window.location.search);
  const list = (key: string) => (params.get(key) ?? '').split(',').filter(Boolean);
  return {
    categories: list('cat'),
    colours: list('colour'),
    collections: list('collection'),
    maxPrice: params.has('max') ? Number(params.get('max')) : null,
    inStockOnly: params.get('stock') === '1',
    onSaleOnly: params.get('sale') === '1',
    sort: params.get('sort') ?? 'featured',
    page: Math.max(1, Number(params.get('page') ?? 1)),
  };
}

function writeState(state: FilterState, replace = false): void {
  const params = new URLSearchParams();
  if (state.categories.length) params.set('cat', state.categories.join(','));
  if (state.colours.length) params.set('colour', state.colours.join(','));
  if (state.collections.length) params.set('collection', state.collections.join(','));
  if (state.maxPrice !== null) params.set('max', String(state.maxPrice));
  if (state.inStockOnly) params.set('stock', '1');
  if (state.onSaleOnly) params.set('sale', '1');
  if (state.sort !== 'featured') params.set('sort', state.sort);
  if (state.page > 1) params.set('page', String(state.page));

  const query = params.toString();
  const url = query ? `${window.location.pathname}?${query}` : window.location.pathname;
  // Filter changes are navigation; sort and paging within them are too. Using
  // pushState is what makes the back button undo a filter rather than leave
  // the page entirely.
  if (replace) window.history.replaceState({}, '', url);
  else window.history.pushState({}, '', url);
}

interface Card {
  el: HTMLElement;
  category: string;
  collections: string[];
  price: number;
  name: string;
  sale: boolean;
  available: boolean;
  colours: string[];
  /** Position in the server-rendered order, for "featured". */
  index: number;
}

function readCards(grid: HTMLElement): Card[] {
  return Array.from(grid.querySelectorAll<HTMLElement>('.product-card')).map((el, index) => ({
    el,
    category: el.dataset.category ?? '',
    collections: (el.dataset.collections ?? '').split(' ').filter(Boolean),
    price: Number(el.dataset.price ?? 0),
    name: el.dataset.name ?? '',
    sale: el.dataset.sale === 'true',
    available: el.dataset.available === 'true',
    colours: (el.dataset.colours ?? '').split('|').filter(Boolean),
    index,
  }));
}

function matches(card: Card, state: FilterState): boolean {
  if (state.categories.length && !state.categories.includes(card.category)) return false;
  if (state.collections.length && !state.collections.some((c) => card.collections.includes(c))) return false;
  if (state.maxPrice !== null && card.price > state.maxPrice) return false;
  if (state.inStockOnly && !card.available) return false;
  if (state.onSaleOnly && !card.sale) return false;
  // Any-of, not all-of: picking two finishes should widen the results, which
  // is what a shopper choosing "Ebony or Walnut" means.
  if (state.colours.length && !state.colours.some((c) => card.colours.includes(c))) return false;
  return true;
}

const SORTS: Record<string, (a: Card, b: Card) => number> = {
  featured: (a, b) => a.index - b.index,
  'price-asc': (a, b) => a.price - b.price || a.index - b.index,
  'price-desc': (a, b) => b.price - a.price || a.index - b.index,
  'name-asc': (a, b) => a.name.localeCompare(b.name),
  'name-desc': (a, b) => b.name.localeCompare(a.name),
};

export function initShopFilter(): void {
  const grid = document.getElementById('shopGrid');
  if (!grid) return;

  const cards = readCards(grid);
  const countEl = document.getElementById('shopCount');
  const emptyEl = document.getElementById('shopEmpty');
  const activeCountEl = document.querySelector<HTMLElement>('.shop-sidebar__active-count');
  const sortSelect = document.getElementById('shop-sort') as HTMLSelectElement | null;
  const pagination = document.getElementById('shopPagination');
  const rangeInput = document.querySelector<HTMLInputElement>('.shop-range-input');

  /**
   * Paint the filled portion of the track.
   *
   * The stylesheet reads `--range-fraction` (0–1) and offsets by half the
   * thumb; see the comment on `.shop-range-input`. The source hard-coded the
   * gradient at 65% and never touched it, so the fill sat still while the
   * handle moved.
   */
  const paintRange = () => {
    if (!rangeInput) return;
    const min = Number(rangeInput.min || 0);
    const max = Number(rangeInput.max || 100);
    const span = max - min;
    const fraction = span > 0 ? (Number(rangeInput.value) - min) / span : 1;
    rangeInput.style.setProperty('--range-fraction', String(Math.min(1, Math.max(0, fraction))));
  };
  const rangeLabel = document.querySelector<HTMLElement>('[data-range-label]');

  let state = readState();

  const apply = () => {
    const visible = cards.filter((card) => matches(card, state));
    visible.sort(SORTS[state.sort] ?? SORTS.featured);

    const pageCount = Math.max(1, Math.ceil(visible.length / PER_PAGE));
    if (state.page > pageCount) state.page = pageCount;
    const start = (state.page - 1) * PER_PAGE;
    const shown = new Set(visible.slice(start, start + PER_PAGE).map((c) => c.el));

    for (const card of cards) card.el.hidden = !shown.has(card.el);

    // Reordering by DOM position rather than CSS `order` so the tab sequence
    // matches the visual one — a grid sorted with `order` reads correctly and
    // tabs in the original sequence.
    for (const card of visible) grid.appendChild(card.el);

    if (countEl) {
      countEl.textContent = `${visible.length} ${visible.length === 1 ? 'piece' : 'pieces'}`;
    }
    if (emptyEl) emptyEl.hidden = visible.length > 0;

    const activeCount =
      state.categories.length +
      state.collections.length +
      (state.maxPrice !== null ? 1 : 0) +
      (state.inStockOnly ? 1 : 0) +
      (state.onSaleOnly ? 1 : 0);
    if (activeCountEl) activeCountEl.textContent = String(activeCount);

    renderPagination(pageCount);
    syncControls();
  };

  const renderPagination = (pageCount: number) => {
    if (!pagination) return;
    pagination.innerHTML = '';
    if (pageCount <= 1) {
      pagination.hidden = true;
      return;
    }
    pagination.hidden = false;

    for (let page = 1; page <= pageCount; page += 1) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'shop-page-btn';
      if (page === state.page) {
        button.classList.add('is-active');
        button.setAttribute('aria-current', 'page');
      }
      button.textContent = String(page);
      button.addEventListener('click', () => {
        state = { ...state, page };
        writeState(state);
        apply();
        grid.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
      pagination.appendChild(button);
    }
  };

  /** Reflect state back into the controls, including on back/forward. */
  const syncControls = () => {
    for (const item of document.querySelectorAll<HTMLElement>('[data-filter-category]')) {
      const on = state.categories.includes(item.dataset.filterCategory!);
      item.classList.toggle('is-checked', on);
      item.querySelector('[role="checkbox"]')?.setAttribute('aria-checked', String(on));
    }
    for (const chip of document.querySelectorAll<HTMLElement>('[data-chip]')) {
      const value = chip.dataset.chip!;
      const on =
        value === 'all'
          ? state.categories.length === 0 && !state.onSaleOnly
          : value === 'sale'
            ? state.onSaleOnly
            : state.categories.includes(value);
      chip.classList.toggle('cat-chips__item--active', on);
      chip.setAttribute('aria-pressed', String(on));
    }
      const stockToggle = document.querySelector<HTMLElement>('[data-filter-stock]');
    if (stockToggle) {
      stockToggle.classList.toggle('is-on', state.inStockOnly);
      stockToggle.setAttribute('aria-checked', String(state.inStockOnly));
    }
    const saleToggle = document.querySelector<HTMLElement>('[data-filter-sale]');
    if (saleToggle) {
      // `aria-checked`, not `aria-pressed`: the element declares role="switch",
      // and a switch reports its state with aria-checked.
      saleToggle.classList.toggle('is-on', state.onSaleOnly);
      saleToggle.setAttribute('aria-checked', String(state.onSaleOnly));
    }
    for (const swatch of document.querySelectorAll<HTMLElement>('[data-filter-colour]')) {
      const on = state.colours.includes(swatch.dataset.filterColour!);
      swatch.classList.toggle('is-selected', on);
      swatch.setAttribute('aria-pressed', String(on));
    }
    if (sortSelect) sortSelect.value = state.sort;
    if (rangeInput && state.maxPrice !== null) rangeInput.value = String(state.maxPrice / 100);
    paintRange();
    if (rangeLabel) {
      const max = state.maxPrice ?? Number(rangeInput?.max ?? 0) * 100;
      rangeLabel.textContent = `€0 — €${(max / 100).toLocaleString('en-IE')}`;
    }
  };

  const update = (next: Partial<FilterState>) => {
    // Any change to the result set returns to page one; staying on page 3 of a
    // set that now has one page is the classic faceted-search bug.
    state = { ...state, ...next, page: next.page ?? 1 };
    writeState(state);
    apply();
  };

  for (const item of document.querySelectorAll<HTMLElement>('[data-filter-category]')) {
    const value = item.dataset.filterCategory!;
    item.addEventListener('click', (e) => {
      e.preventDefault();
      const next = state.categories.includes(value)
        ? state.categories.filter((c) => c !== value)
        : [...state.categories, value];
      update({ categories: next });
    });
  }

  for (const chip of document.querySelectorAll<HTMLElement>('[data-chip]')) {
    const value = chip.dataset.chip!;
    chip.addEventListener('click', () => {
      if (value === 'all') update({ categories: [], onSaleOnly: false, collections: [] });
      else if (value === 'sale') update({ onSaleOnly: !state.onSaleOnly, categories: [] });
      else update({ categories: state.categories.includes(value) ? [] : [value], onSaleOnly: false });
    });
  }

  // Bound ONCE, here in the init body — not inside syncControls(), which runs
  // on every render. A listener added per render means two handlers on the
  // second click, which toggle the same value on and then off, so the control
  // works exactly once and then appears dead.
  document.querySelector<HTMLElement>('[data-filter-sale]')?.addEventListener('click', () => {
    update({ onSaleOnly: !state.onSaleOnly });
  });

  for (const swatch of document.querySelectorAll<HTMLElement>('[data-filter-colour]')) {
    swatch.addEventListener('click', () => {
      const label = swatch.dataset.filterColour!;
      const colours = state.colours.includes(label)
        ? state.colours.filter((c) => c !== label)
        : [...state.colours, label];
      update({ colours });
    });
  }

  const stockToggle = document.querySelector<HTMLElement>('[data-filter-stock]');
  stockToggle?.addEventListener('click', () => update({ inStockOnly: !state.inStockOnly }));
  stockToggle?.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    update({ inStockOnly: !state.inStockOnly });
  });

  if (rangeInput) {
    // `input` for the label so the number tracks the thumb, `change` for the
    // filter so the grid is not re-sorted on every pixel of drag.
    rangeInput.addEventListener('input', () => {
      // Repaint on every pixel of the drag — this is what makes the fill
      // follow the handle rather than snap when the drag ends.
      paintRange();
      if (rangeLabel) rangeLabel.textContent = `€0 — €${Number(rangeInput.value).toLocaleString('en-IE')}`;
    });
    rangeInput.addEventListener('change', () => {
      const major = Number(rangeInput.value);
      update({ maxPrice: major >= Number(rangeInput.max) ? null : major * 100 });
    });
  }

  sortSelect?.addEventListener('change', () => update({ sort: sortSelect.value }));

  document.querySelector('.shop-sidebar__clear')?.addEventListener('click', () =>
    update({ categories: [], collections: [], maxPrice: null, inStockOnly: false, onSaleOnly: false }),
  );

  document.getElementById('shopClearEmpty')?.addEventListener('click', () =>
    update({ categories: [], collections: [], maxPrice: null, inStockOnly: false, onSaleOnly: false }),
  );

  // Back/forward through filter states.
  window.addEventListener('popstate', () => {
    state = readState();
    apply();
  });

  apply();
}
