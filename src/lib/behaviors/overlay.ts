/**
 * One controller for every header panel: search, account, cart, mobile nav,
 * quick view, compare.
 *
 * The source theme wrote a separate open/close IIFE per panel, each with its
 * own copy of the trigger wiring — and none of them trapped focus, restored
 * focus on close, closed on Escape, or locked body scroll. A keyboard user
 * could tab straight out of an "open" drawer into the page behind it.
 *
 * Registering panels here means those behaviours are written once and every
 * panel gets them. Only one panel is open at a time, which also matches what
 * the shared backdrop implies.
 */

export interface OverlayOptions {
  /** Element id of the panel. */
  panel: string;
  /**
   * Element id of the control that opens it.
   *
   * Optional: quick view is opened from any product card rather than one fixed
   * button, so it registers without a trigger and calls `openOverlayById`
   * directly. Focus restoration still works — it remembers whatever had focus
   * at the moment of opening, which is the card that was clicked.
   */
  trigger?: string;
  /** Class toggled on the panel, e.g. `edi-cart--open`. */
  openClass: string;
  /** Element id of a close button inside the panel. */
  closeButton?: string;
  /** Dim the page and close on outside click. Default true. */
  backdrop?: boolean;
  /** Focused when the panel opens, instead of the first tabbable element. */
  initialFocus?: string;
}

const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

interface Registered extends OverlayOptions {
  panelEl: HTMLElement;
  /** Null for panels opened programmatically rather than by one control. */
  triggerEl: HTMLElement | null;
}

const registry: Registered[] = [];
let openOverlay: Registered | null = null;
let lastFocused: HTMLElement | null = null;
let listenersBound = false;

function backdropEl(): HTMLElement | null {
  return document.getElementById('ediBackdrop');
}

function tabbablesIn(panel: HTMLElement): HTMLElement[] {
  return Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
    (el) => el.offsetParent !== null || el === document.activeElement,
  );
}

export function closeOverlay(): void {
  if (!openOverlay) return;
  const { panelEl, triggerEl, openClass } = openOverlay;

  panelEl.classList.remove(openClass);
  panelEl.setAttribute('aria-hidden', 'true');
  triggerEl?.setAttribute('aria-expanded', 'false');
  backdropEl()?.classList.remove('edi-backdrop--on');
  document.body.style.removeProperty('overflow');

  openOverlay = null;
  // Return focus where the user left it, or the panel becomes a dead end.
  lastFocused?.focus();
  lastFocused = null;
}

export function openOverlayById(panelId: string): void {
  const entry = registry.find((r) => r.panel === panelId);
  if (!entry || openOverlay === entry) return;

  // Only ever one open — they share a backdrop and a scroll lock.
  if (openOverlay) closeOverlay();

  lastFocused = document.activeElement as HTMLElement | null;

  entry.panelEl.classList.add(entry.openClass);
  entry.panelEl.setAttribute('aria-hidden', 'false');
  entry.triggerEl?.setAttribute('aria-expanded', 'true');
  if (entry.backdrop !== false) backdropEl()?.classList.add('edi-backdrop--on');
  document.body.style.overflow = 'hidden';

  openOverlay = entry;

  const target = entry.initialFocus
    ? entry.panelEl.querySelector<HTMLElement>(entry.initialFocus)
    : tabbablesIn(entry.panelEl)[0];
  // The transform transition is 380ms; focusing mid-flight is fine, but the
  // element must exist first.
  target?.focus();
}

function bindGlobalListeners(): void {
  if (listenersBound) return;
  listenersBound = true;

  document.addEventListener('keydown', (e) => {
    if (!openOverlay) return;

    if (e.key === 'Escape') {
      e.preventDefault();
      closeOverlay();
      return;
    }

    if (e.key !== 'Tab') return;

    // Focus trap: wrap at both ends so Tab cannot reach the page behind.
    const items = tabbablesIn(openOverlay.panelEl);
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;

    if (e.shiftKey && (active === first || !openOverlay.panelEl.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  });

  backdropEl()?.addEventListener('click', closeOverlay);

  // A drawer opened on a phone must not survive a rotate to desktop, where the
  // panel is display:none and the scroll lock would be stuck on.
  window.addEventListener('resize', () => {
    if (openOverlay && openOverlay.panelEl.offsetParent === null) closeOverlay();
  });
}

export function registerOverlay(options: OverlayOptions): void {
  const panelEl = document.getElementById(options.panel);
  // Panels are global but a page may legitimately omit one; skip quietly.
  if (!panelEl) return;
  const triggerEl = options.trigger ? document.getElementById(options.trigger) : null;
  if (options.trigger && !triggerEl) return;

  const entry: Registered = { ...options, panelEl, triggerEl };
  registry.push(entry);

  panelEl.setAttribute('aria-hidden', 'true');

  triggerEl?.addEventListener('click', () => {
    if (openOverlay === entry) closeOverlay();
    else openOverlayById(entry.panel);
  });

  if (options.closeButton) {
    document.getElementById(options.closeButton)?.addEventListener('click', closeOverlay);
  }

  /*
   * A panel may carry its own dim layer rather than using the shared one — the
   * quick view does, because that is how its ported CSS is built. Mark it
   * `data-overlay-dismiss` and clicking it closes the panel, the same as
   * clicking the shared backdrop.
   *
   * Without this, a panel that opts out of the shared backdrop (`backdrop:
   * false`) has nothing to click outside the card: escape works, the close
   * button works, and clicking the dimmed area does nothing — which reads as a
   * stuck modal.
   */
  for (const dismiss of panelEl.querySelectorAll<HTMLElement>('[data-overlay-dismiss]')) {
    dismiss.addEventListener('click', closeOverlay);
  }

  bindGlobalListeners();
}
