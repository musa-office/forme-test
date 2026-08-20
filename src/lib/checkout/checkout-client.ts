import { formatMoney } from '@/lib/money';
import { COMMERCE } from '@/config/commerce';
import { PUBLIC_STRIPE_PUBLISHABLE_KEY } from 'astro:env/client';
import { getStoredLines, onCartChange, setDeliveryMethod } from '@/lib/cart/cart-store';
import type { CartSnapshot } from '@/lib/cart/types';
import type { StripeEmbeddedCheckout } from '@stripe/stripe-js';

/**
 * Checkout: stepper, delivery form, order summary, and the payment handoff.
 *
 * Two structural changes from the source:
 *
 * 1. **The steps are reordered.** The source ran Shipping → Payment → Review,
 *    which only works when you collect the card yourself. Stripe's payment UI
 *    is the last thing a shopper touches — it completes the purchase — so the
 *    order is Delivery → Review → Payment.
 *
 * 2. **The totals are real.** The source computed `const base = 4650` plus a
 *    delivery cost, which is to say the checkout charged the same amount no
 *    matter what was in the cart. Everything here comes from the cart store,
 *    and the server re-prices it independently before taking any money.
 */

type Step = 1 | 2 | 3;

const CHECK_SVG =
  '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

let currentStep: Step = 1;
let latestSnapshot: CartSnapshot | null = null;
/** Kept so re-entering the payment step can tear the old iframe down first. */
let embedded: StripeEmbeddedCheckout | null = null;

/* ── stepper ──────────────────────────────────────────────────────────── */

function goToStep(step: Step): void {
  currentStep = step;

  for (let i = 1; i <= 3; i += 1) {
    const item = document.getElementById(`step-${i}`);
    const panel = document.getElementById(`panel-step-${i}`);
    if (!item || !panel) continue;

    const done = i < step;
    const active = i === step;

    item.classList.toggle('stepper__item--active', active);
    item.classList.toggle('stepper__item--done', done);
    item.classList.toggle('stepper__item--upcoming', i > step);
    if (active) item.setAttribute('aria-current', 'step');
    else item.removeAttribute('aria-current');

    const check = item.querySelector('.stepper__check');
    if (check) check.innerHTML = done ? CHECK_SVG : '';

    panel.classList.toggle('is-active', active);
    // `hidden` as well as the class — an inactive panel full of form fields is
    // otherwise still tabbable and still read aloud.
    panel.hidden = !active;
  }

  document.querySelector('.co-heading')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // The payment step is where money happens, so the session is created on
  // arrival rather than on page load — a shopper who never gets this far never
  // creates one.
  if (step === 3) {
    setPayLoading(true);
    void startPayment();
  }
}

/* ── order summary ────────────────────────────────────────────────────── */

function renderSummary(snapshot: CartSnapshot): void {
  latestSnapshot = snapshot;

  // The quantity badge is nested INSIDE `.co-sb-item__thumb`, matching the
  // source. Its CSS is `position: absolute; top: -4px; right: -4px` — a corner
  // badge — so as a sibling it found no positioned ancestor nearby, resolved
  // against the page instead, and hung 4px off the right edge of a phone.
  const items = document.getElementById('sbItems');
  if (items) {
    items.innerHTML = snapshot.lines
      .filter((line) => line.resolved)
      .map(
        (line) => `
        <div class="co-sb-item">
          <div class="co-sb-item__thumb">
            <img src="${line.image}" alt="" loading="lazy" />
            <span class="co-sb-item__qty-dot">${line.quantity}</span>
          </div>
          <p class="co-sb-item__name">${line.name}</p>
          <p class="co-sb-item__price">${formatMoney(line.lineTotal)}</p>
        </div>`,
      )
      .join('');
  }

  const set = (id: string, value: string) => {
    const el = document.getElementById(id);
    if (el) el.textContent = value;
  };

  const { totals } = snapshot;
  set('sb-subtotal', formatMoney(totals.subtotal));
  set('sb-total', formatMoney(totals.total));
  set('sb-delivery', totals.delivery === 0 ? 'Free' : formatMoney(totals.delivery));
  set('sb-count', `${totals.itemCount} ${totals.itemCount === 1 ? 'item' : 'items'}`);

  const discountRow = document.getElementById('sb-discount-row');
  if (discountRow) {
    discountRow.hidden = totals.discount === 0;
    set('sb-discount', `− ${formatMoney(totals.discount)}`);
  }

  // Review step mirrors the same lines.
  const review = document.getElementById('reviewItems');
  if (review) {
    review.innerHTML = snapshot.lines
      .filter((line) => line.resolved)
      .map(
        (line) => `
        <div class="co-review-item">
          <div class="co-review-item__img"><img src="${line.image}" alt="" loading="lazy" /></div>
          <p class="co-review-item__name">${line.name}</p>
          <span class="co-review-item__qty">×${line.quantity}</span>
          <p class="co-review-item__price">${formatMoney(line.lineTotal)}</p>
        </div>`,
      )
      .join('');
  }
  set('reviewCount', `${totals.itemCount} ${totals.itemCount === 1 ? 'item' : 'items'}`);

  // An empty cart cannot check out. The source could not reach this state,
  // because its total was a constant.
  //
  // Nothing is revealed until the store has hydrated. `onCartChange` calls its
  // listener immediately on subscribe, before `initCart` has read
  // localStorage, so the first snapshot always says zero items — and a shopper
  // with a full cart was shown "There is nothing to check out" for a moment
  // before the page corrected itself. Both blocks start `hidden`; leaving them
  // that way for one frame is honest, claiming the cart is empty is not.
  // /cart solves the same problem with `data-cart-state`.
  if (!snapshot.hydrated) return;

  const empty = document.getElementById('coEmpty');
  const body = document.getElementById('coBody');
  const hasItems = totals.itemCount > 0;
  if (empty) empty.hidden = hasItems;
  if (body) body.hidden = !hasItems;
}

/* ── review ───────────────────────────────────────────────────────────── */

/**
 * The review step's delivery card.
 *
 * It used to echo back a name and address collected on step 1. Those fields
 * are gone — Stripe collects them on the payment step, and a Checkout Session
 * cannot be pre-filled with a shipping address, so keeping our own copy meant
 * the shopper typed everything twice.
 *
 * What remains is the one thing chosen before the session exists, because it
 * changes the amount.
 */
function renderReviewCards(): void {
  const method = (document.querySelector('input[name="shipping"]:checked') as HTMLInputElement | null)?.value;
  const methodEl = document.getElementById('reviewMethod');
  if (!methodEl) return;

  if (method === 'express') {
    methodEl.textContent = `Express delivery · ${formatMoney(COMMERCE.expressDelivery)} · 2–3 weeks`;
    return;
  }

  // Standard is free above the threshold, so quote what this order actually
  // pays rather than the list price.
  const delivery = latestSnapshot?.totals.delivery ?? COMMERCE.standardDelivery;
  const price = delivery === 0 ? 'Free' : formatMoney(delivery);
  methodEl.textContent = `Standard delivery · ${price} · 4–6 weeks`;
}

/* ── payment handoff ──────────────────────────────────────────────────── */

function showError(message: string): void {
  const box = document.getElementById('coError');
  if (!box) return;
  box.textContent = message;
  box.classList.add('is-shown');
}

/**
 * The skeleton in the payment panel.
 *
 * It has to be raised by `goToStep`, not by `startPayment`, or it would only
 * appear after the request it is meant to cover has already been sent.
 */
function setPayLoading(on: boolean): void {
  const el = document.getElementById('coPayLoading');
  if (el) el.hidden = !on;

  // Coming back to step three has to clear whatever the last attempt left
  // behind, or a stale demo notice or error sits beside the skeleton.
  if (!on) return;
  const demo = document.getElementById('coDemoNotice');
  if (demo) demo.hidden = true;
  document.getElementById('coError')?.classList.remove('is-shown');
}

async function startPayment(): Promise<void> {
  // One place to lower the skeleton, so no early return can leave it up. The
  // hosted branch is the exception: the browser is navigating away, and
  // clearing it there would flash an empty panel on the way out.
  const outcome = await runPayment();
  if (outcome !== 'redirecting') setPayLoading(false);
}

async function runPayment(): Promise<'redirecting' | void> {
  const mount = document.getElementById('stripe-checkout');
  const demo = document.getElementById('coDemoNotice');
  const errorBox = document.getElementById('coError');
  errorBox?.classList.remove('is-shown');
  if (!mount) return;

  const method = (document.querySelector('input[name="shipping"]:checked') as HTMLInputElement | null)?.value;

  let response: Response;
  try {
    response = await fetch('/api/checkout/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        // Identity and quantity only. The server prices it; see pricing.ts.
        lines: getStoredLines(),
        deliveryMethod: method === 'express' ? 'express' : 'standard',
      }),
    });
  } catch {
    showError('Could not reach the payment service. Check your connection and try again.');
    return;
  }

  const payload = (await response.json().catch(() => ({}))) as {
    mode?: string;
    error?: string;
    clientSecret?: string;
    url?: string;
  };

  if (payload.mode === 'demo') {
    // Demo Mode: no keys configured. Show the notice instead of a dead panel.
    if (demo) demo.hidden = false;
    mount.hidden = true;
    const place = document.getElementById('coPlaceOrder') as HTMLButtonElement | null;
    if (place) place.hidden = false;
    return;
  }

  if (!response.ok) {
    showError(payload.error ?? 'Payment could not be started. Please try again.');
    return;
  }

  if (demo) demo.hidden = true;
  mount.hidden = false;

  // Hosted mode: Stripe's own page takes over.
  if (payload.mode === 'hosted') {
    if (!payload.url) {
      showError('Payment could not be started. Please try again.');
      return;
    }
    window.location.href = payload.url;
    return 'redirecting';
  }

  if (!payload.clientSecret) {
    showError('Payment could not be started. Please try again.');
    return;
  }

  await mountEmbeddedCheckout(mount, payload.clientSecret);
}

/**
 * Mounts Stripe Embedded Checkout.
 *
 * Stripe.js is loaded here rather than in the page head: it is a third-party
 * script on every page view otherwise, and it is only ever needed by the
 * shopper who reaches step three. Stripe requires the script be served from
 * js.stripe.com — self-hosting it is not supported and breaks PCI SAQ-A
 * eligibility, which is the whole reason the card fields are not in this
 * document.
 */
async function mountEmbeddedCheckout(mount: HTMLElement, clientSecret: string): Promise<void> {
  try {
    const { loadStripe } = await import('@stripe/stripe-js');
    const stripe = await loadStripe(PUBLIC_STRIPE_PUBLISHABLE_KEY ?? '');
    if (!stripe) {
      showError('Could not load the payment form. Please refresh and try again.');
      return;
    }

    // Re-entering step three must not stack a second iframe on the first.
    // `destroy` is the teardown; `unmount` only detaches and leaves the
    // instance alive, so an unmounted-then-recreated checkout would leak.
    embedded?.destroy();
    embedded = null;

    // `createEmbeddedCheckoutPage`, not `initEmbeddedCheckout` — the method was
    // renamed in @stripe/stripe-js v9. Most guides still show the old name.
    const instance = await stripe.createEmbeddedCheckoutPage({
      clientSecret,
    });
    embedded = instance;
    instance.mount(mount);
  } catch (error) {
    console.error('[checkout] Embedded Checkout failed to mount:', error);
    showError('Could not load the payment form. Please refresh and try again.');
  }
}

/* ── entry point ──────────────────────────────────────────────────────── */

export function initCheckout(): void {
  if (!document.querySelector('.co-page')) return;

  onCartChange(renderSummary);

  for (const button of document.querySelectorAll<HTMLElement>('[data-next]')) {
    button.addEventListener('click', () => {
      // Nothing to validate on step 1 any more: it is a single radio group
      // with a default already selected.
      if (currentStep === 1) renderReviewCards();
      goToStep(Number(button.dataset.next) as Step);
    });
  }

  for (const button of document.querySelectorAll<HTMLElement>('[data-prev]')) {
    button.addEventListener('click', () => goToStep(Number(button.dataset.prev) as Step));
  }

  for (const option of document.querySelectorAll<HTMLElement>('.co-method')) {
    option.addEventListener('click', () => {
      for (const other of document.querySelectorAll('.co-method')) {
        other.classList.toggle('is-selected', other === option);
      }
      const input = option.querySelector('input');
      const method = input?.value === 'express' ? 'express' : 'standard';
      setDeliveryMethod(method);
    });
  }

  const sameBilling = document.getElementById('same-billing') as HTMLInputElement | null;
  const billingFields = document.getElementById('billing-fields');
  sameBilling?.addEventListener('change', () => {
    billingFields?.classList.toggle('is-hidden', sameBilling.checked);
  });

  // Demo Mode's stand-in for paying.
  document.getElementById('coPlaceOrder')?.addEventListener('click', () => {
    window.location.href = '/order-confirmation?demo=1';
  });

  goToStep(1);
}
