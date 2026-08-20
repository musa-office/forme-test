/**
 * Lights a statement word by word as it scrolls through the viewport.
 *
 * Used by the about page's stats statement. Ported from the source with two
 * changes:
 *
 *   - The source rebuilt the element's innerHTML from `textContent`, which
 *     silently destroyed any markup inside the sentence. It also meant the
 *     un-split text was painted first and then replaced, so the statement
 *     visibly reflowed on load. The words are wrapped server-side instead
 *     (see about.astro), and this module only toggles classes.
 *   - Reduced motion is honoured by lighting everything at once, as before,
 *     but without registering the scroll listener at all.
 */

const LIT_CLASS = 'is-lit';

export function initWordFill(selector = '#stats-statement'): void {
  const el = document.querySelector<HTMLElement>(selector);
  if (!el) return;

  const words = Array.from(el.querySelectorAll<HTMLElement>('.word'));
  if (words.length === 0) return;

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    words.forEach((w) => w.classList.add(LIT_CLASS));
    return;
  }

  let ticking = false;
  let lastLit = -1;

  const update = () => {
    ticking = false;
    const rect = el.getBoundingClientRect();
    const vh = window.innerHeight || document.documentElement.clientHeight;
    // The sentence fills between 88% and 32% of the viewport height.
    const startY = vh * 0.88;
    const endY = vh * 0.32;
    const progress = Math.max(0, Math.min(1, (startY - rect.top) / (startY - endY)));
    const lit = Math.round(progress * words.length);

    // The source re-toggled every word on every frame; only the words that
    // actually changed need touching.
    if (lit === lastLit) return;
    lastLit = lit;
    words.forEach((w, i) => w.classList.toggle(LIT_CLASS, i < lit));
  };

  const onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(update);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  update();
}
