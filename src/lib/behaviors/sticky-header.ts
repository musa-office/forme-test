/**
 * Drops a shadow under the sticky header once the page has scrolled.
 *
 * The source did this inline on every page with an unguarded
 * `header.style.boxShadow = …` inside a scroll listener — which threw on any
 * page where `.header` was missing, and wrote an inline style on every scroll
 * event. This toggles a class instead (so the value stays in CSS) and only
 * touches the DOM when the state actually changes.
 */

const SCROLLED_CLASS = 'header--scrolled';
const THRESHOLD = 8;

export function initStickyHeader(): void {
  const header = document.querySelector<HTMLElement>('.header');
  if (!header) return;

  let scrolled: boolean | null = null;

  const update = () => {
    const next = window.scrollY > THRESHOLD;
    if (next === scrolled) return;
    scrolled = next;
    header.classList.toggle(SCROLLED_CLASS, next);
  };

  update();
  window.addEventListener('scroll', update, { passive: true });
}
