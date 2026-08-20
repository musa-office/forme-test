/**
 * The about page's journey timeline: year tabs switching dated panels, with a
 * progress line that runs to the selected dot.
 *
 * Ported from the source, plus the keyboard support a `role="tablist"` is
 * required to have. The source wired click only — so the markup announced
 * itself as a tablist to assistive tech while Arrow keys, Home and End did
 * nothing, which is worse than not using the role at all.
 */

const TAB_ACTIVE = 'journey__tab--active';
const PANEL_ACTIVE = 'journey__panel--active';

export function initYearTabs(): void {
  const timeline = document.querySelector<HTMLElement>('.journey__timeline');
  const tabs = Array.from(document.querySelectorAll<HTMLElement>('.journey__tab'));
  const panels = Array.from(document.querySelectorAll<HTMLElement>('.journey__panel'));
  const progress = document.querySelector<HTMLElement>('.journey__progress');
  if (tabs.length === 0) return;

  const positionProgress = (tab: HTMLElement) => {
    if (!progress || !timeline) return;
    const dot = tab.querySelector<HTMLElement>('.journey__tab-dot');
    if (!dot) return;
    const trackRect = timeline.getBoundingClientRect();
    const dotRect = dot.getBoundingClientRect();
    progress.style.width = `${dotRect.left + dotRect.width / 2 - trackRect.left}px`;
  };

  const activate = (tab: HTMLElement, moveFocus = false) => {
    const year = tab.dataset.year;

    tabs.forEach((t) => {
      const on = t === tab;
      t.classList.toggle(TAB_ACTIVE, on);
      t.setAttribute('aria-selected', String(on));
      // Roving tabindex: only the selected tab is in the tab order, so Tab
      // moves past the whole tablist rather than through every year.
      t.tabIndex = on ? 0 : -1;
    });

    panels.forEach((panel) => {
      const on = panel.dataset.panel === year;
      panel.classList.toggle(PANEL_ACTIVE, on);
      panel.hidden = !on;
    });

    positionProgress(tab);
    if (moveFocus) tab.focus();
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => activate(tab));

    tab.addEventListener('keydown', (e) => {
      const keys: Record<string, number> = {
        ArrowRight: i + 1,
        ArrowLeft: i - 1,
        Home: 0,
        End: tabs.length - 1,
      };
      const next = keys[e.key];
      if (next === undefined) return;
      e.preventDefault();
      activate(tabs[(next + tabs.length) % tabs.length], true);
    });
  });

  const initial = tabs.find((t) => t.classList.contains(TAB_ACTIVE)) ?? tabs[0];
  activate(initial);

  // The progress line is measured in pixels, so it has to be re-measured
  // whenever the timeline reflows.
  window.addEventListener('resize', () => {
    const current = tabs.find((t) => t.classList.contains(TAB_ACTIVE)) ?? tabs[0];
    positionProgress(current);
  });
}
