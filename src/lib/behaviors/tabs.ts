/**
 * Generic tab panel switcher.
 *
 * Ported from the product page's specs tabs. The source set `aria-selected`
 * but wired click only — the same gap the about page's journey timeline had.
 * Arrow keys, Home and End work here, with a roving tabindex so Tab steps past
 * the whole tablist rather than through every tab.
 */

const ACTIVE = 'is-active';

export interface TabsOptions {
  tab: string;
  panel: string;
  activeClass?: string;
  root?: ParentNode;
}

export function initTabs(options: TabsOptions): void {
  const { tab: tabSel, panel: panelSel, activeClass = ACTIVE, root = document } = options;

  const tabs = Array.from(root.querySelectorAll<HTMLElement>(tabSel));
  const panels = Array.from(root.querySelectorAll<HTMLElement>(panelSel));
  if (tabs.length === 0) return;

  const activate = (tab: HTMLElement, moveFocus = false) => {
    for (const t of tabs) {
      const on = t === tab;
      t.classList.toggle(activeClass, on);
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
    }

    const targetId = tab.getAttribute('aria-controls');
    for (const panel of panels) {
      const on = panel.id === targetId;
      panel.classList.toggle(activeClass, on);
      // `hidden` as well as the class: a panel that is only visually hidden is
      // still reachable by Tab and still read aloud.
      panel.hidden = !on;
    }

    if (moveFocus) tab.focus();
  };

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => activate(tab));
    tab.addEventListener('keydown', (e) => {
      const moves: Record<string, number> = {
        ArrowRight: i + 1,
        ArrowLeft: i - 1,
        Home: 0,
        End: tabs.length - 1,
      };
      const next = moves[e.key];
      if (next === undefined) return;
      e.preventDefault();
      activate(tabs[(next + tabs.length) % tabs.length], true);
    });
  });

  activate(tabs.find((t) => t.classList.contains(activeClass)) ?? tabs[0]);
}
