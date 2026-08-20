/**
 * Scroll-in reveal. Adds `.is-visible` to every `.reveal` element as it enters
 * the viewport, then stops observing it.
 *
 * Ported from the IntersectionObserver each source page declared at the top of
 * its own <script>, with two fixes:
 *
 *   - Elements already in view on load are revealed immediately. The source
 *     relied on the observer's initial callback, which works, but any element
 *     added later (quick view, filtered shop grid) was never picked up. The
 *     exported `observeReveals` lets those surfaces register new nodes.
 *   - If the visitor asked for reduced motion, everything is shown at once and
 *     no observer is created. The CSS already neutralises the transition; this
 *     stops the work happening at all.
 */

const VISIBLE_CLASS = 'is-visible';

let observer: IntersectionObserver | null = null;

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getObserver(): IntersectionObserver {
  observer ??= new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add(VISIBLE_CLASS);
        observer?.unobserve(entry.target);
      }
    },
    { threshold: 0.08, rootMargin: '0px 0px -48px 0px' },
  );
  return observer;
}

/** Register elements added after the initial page render. */
export function observeReveals(root: ParentNode = document): void {
  const els = root.querySelectorAll<HTMLElement>(`.reveal:not(.${VISIBLE_CLASS})`);
  if (els.length === 0) return;

  if (prefersReducedMotion()) {
    els.forEach((el) => el.classList.add(VISIBLE_CLASS));
    return;
  }

  const io = getObserver();
  els.forEach((el) => io.observe(el));
}

export function initReveal(): void {
  observeReveals();
}
