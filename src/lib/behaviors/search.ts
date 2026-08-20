/**
 * Site search.
 *
 * The theme's catalog is 19 products, all of them already rendered into the
 * page as cards with `data-*` attributes. So search filters and reorders the
 * DOM rather than fetching an index and building markup — the same approach
 * the shop page's facets use.
 *
 * That choice is worth stating because it is the reason there is no search
 * service here: at this size, an index would be slower (a round trip) and
 * would duplicate the card markup in JavaScript, where it would drift from
 * `ProductCard.astro`. A shop with thousands of products should replace this
 * module with a real index — nothing else needs to change, because the page
 * only asks it to hide, order and count cards.
 */

interface Entry {
  el: HTMLElement;
  name: string;
  category: string;
  colours: string;
  collections: string;
  score: number;
}

/** Matching is diacritic-insensitive: "boucle" should find "Bouclé". */
function fold(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .trim();
}

/**
 * How well one card answers one query.
 *
 * Every term must match something, so "oak table" cannot be satisfied by a
 * product that is merely oak. Within that, a name hit outranks a category hit
 * — someone typing "lamp" wants the lamps, not everything filed under
 * lighting.
 */
function scoreEntry(entry: Entry, terms: string[]): number {
  let total = 0;

  for (const term of terms) {
    let best = 0;

    if (entry.name === term) best = 100;
    else if (entry.name.startsWith(term)) best = 60;
    else if (entry.name.includes(term)) best = 40;
    else if (entry.category.includes(term)) best = 20;
    else if (entry.collections.includes(term)) best = 12;
    else if (entry.colours.includes(term)) best = 8;

    // One unmatched term disqualifies the card entirely.
    if (best === 0) return 0;
    total += best;
  }

  return total;
}

export function initSearch(): void {
  const grid = document.getElementById('searchGrid');
  const input = document.getElementById('searchInput') as HTMLInputElement | null;
  if (!grid || !input) return;

  const countEl = document.getElementById('searchCount');
  const emptyEl = document.getElementById('searchEmpty');
  const promptEl = document.getElementById('searchPrompt');
  const termEl = document.getElementById('searchTerm');

  const entries: Entry[] = Array.from(grid.querySelectorAll<HTMLElement>('[data-product-slug]')).map(
    (el) => ({
      el,
      name: fold(el.dataset.name ?? ''),
      category: fold(el.dataset.category ?? ''),
      colours: fold((el.dataset.colours ?? '').replace(/\|/g, ' ')),
      collections: fold(el.dataset.collections ?? ''),
      score: 0,
    }),
  );

  const render = (query: string) => {
    const terms = fold(query).split(/\s+/).filter(Boolean);

    // No query is a state, not a failure: show everything and say so, rather
    // than an empty page that looks broken.
    if (terms.length === 0) {
      for (const entry of entries) entry.el.hidden = false;
      if (countEl) countEl.textContent = `${entries.length} pieces`;
      if (emptyEl) emptyEl.hidden = true;
      if (promptEl) promptEl.hidden = false;
      if (termEl) termEl.textContent = '';
      return;
    }

    for (const entry of entries) {
      entry.score = scoreEntry(entry, terms);
      entry.el.hidden = entry.score === 0;
    }

    const matched = entries.filter((entry) => entry.score > 0).sort((a, b) => b.score - a.score);

    // Reorder so the best answers come first. Appending a node that is already
    // in the grid moves it, so this needs no removal step.
    for (const entry of matched) grid.appendChild(entry.el);

    if (countEl) {
      countEl.textContent =
        matched.length === 0
          ? 'No matches'
          : `${matched.length} ${matched.length === 1 ? 'piece' : 'pieces'}`;
    }
    if (emptyEl) emptyEl.hidden = matched.length > 0;
    if (promptEl) promptEl.hidden = true;
    if (termEl) termEl.textContent = query.trim();
  };

  // The URL is the source of truth, so a result page can be shared, bookmarked
  // and reloaded — which is the whole point of `/search?q=` over a dropdown.
  const initial = new URLSearchParams(window.location.search).get('q') ?? '';
  input.value = initial;
  render(initial);

  let frame = 0;
  input.addEventListener('input', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      render(input.value);

      // Keep the address bar in step without stacking a history entry per
      // keystroke — Back should leave the search, not walk back through it.
      const url = new URL(window.location.href);
      if (input.value.trim()) url.searchParams.set('q', input.value.trim());
      else url.searchParams.delete('q');
      window.history.replaceState({}, '', url);
    });
  });

  // The form would otherwise reload the page to do what has already happened.
  document.getElementById('searchForm')?.addEventListener('submit', (event) => event.preventDefault());
}
