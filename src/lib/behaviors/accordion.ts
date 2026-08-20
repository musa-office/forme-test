/**
 * Single-open accordion, driven by a max-height transition.
 *
 * Generalised from the contact page's FAQ script so the product-detail specs
 * accordion (M6) and the cart's promo toggle can reuse it instead of each
 * shipping another copy.
 *
 * Fixes carried over from the source version:
 *   - `aria-controls` / `id` are paired up, which the source never set, so a
 *     screen reader had no link between the button and the panel it opens.
 *   - The panel is `inert`-like when closed: `hidden` is not used (it would
 *     kill the transition), but `aria-hidden` tracks the state.
 *   - Re-measures on resize. The source wrote `scrollHeight` once, so an open
 *     answer that reflowed narrower kept its old height and clipped its text.
 */

export interface AccordionOptions {
  /** Selector for each item wrapper. */
  item: string;
  /** Selector for the toggle button inside an item. */
  trigger: string;
  /** Selector for the collapsible panel inside an item. */
  panel: string;
  /** Class applied to an open item. */
  openClass?: string;
  /** Allow several panels open at once. Default false. */
  multiple?: boolean;
  root?: ParentNode;
}

export function initAccordion(options: AccordionOptions): void {
  const {
    item: itemSel,
    trigger: triggerSel,
    panel: panelSel,
    openClass = 'is-open',
    multiple = false,
    root = document,
  } = options;

  const items = Array.from(root.querySelectorAll<HTMLElement>(itemSel));
  if (items.length === 0) return;

  const entries = items
    .map((el) => ({
      el,
      trigger: el.querySelector<HTMLElement>(triggerSel),
      panel: el.querySelector<HTMLElement>(panelSel),
    }))
    .filter((e): e is { el: HTMLElement; trigger: HTMLElement; panel: HTMLElement } =>
      Boolean(e.trigger && e.panel),
    );

  const measure = (panel: HTMLElement) => `${panel.scrollHeight}px`;

  const setState = (entry: (typeof entries)[number], open: boolean) => {
    entry.el.classList.toggle(openClass, open);
    entry.trigger.setAttribute('aria-expanded', String(open));
    entry.panel.setAttribute('aria-hidden', String(!open));
    entry.panel.style.maxHeight = open ? measure(entry.panel) : '';
  };

  entries.forEach((entry, i) => {
    // Wire the button to its panel so assistive tech can follow the pair.
    if (!entry.panel.id) entry.panel.id = `${entry.trigger.id || 'accordion'}-panel-${i}`;
    entry.trigger.setAttribute('aria-controls', entry.panel.id);

    const startsOpen = entry.el.classList.contains(openClass);
    setState(entry, startsOpen);

    entry.trigger.addEventListener('click', () => {
      const willOpen = !entry.el.classList.contains(openClass);
      if (!multiple) entries.forEach((other) => other !== entry && setState(other, false));
      setState(entry, willOpen);
    });
  });

  // An open panel keeps a pixel max-height, so a reflow to a narrower column
  // would otherwise clip the text that now needs more lines.
  let frame = 0;
  window.addEventListener('resize', () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      for (const entry of entries) {
        if (entry.el.classList.contains(openClass)) entry.panel.style.maxHeight = measure(entry.panel);
      }
    });
  });
}
