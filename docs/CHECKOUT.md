# Checkout shell and the payment seam

The handoff point. Everything up to "take the money" is finished and testable
**with no Stripe credentials at all**; M9 fills in the one branch that needs
them.

## The card fields were deleted, not ported

`frome-checkout.html` collected the card number, expiry, CVC and cardholder
name in its own inputs — `#card-number`, `#card-expiry`, `#card-cvc` — and
formatted the PAN as the shopper typed.

Shipping that would put the merchant's own page in the path of cardholder
data. That takes them out of **PCI DSS SAQ-A** — the short self-assessment most
small shops rely on, available when all card data is handled by a compliant
third party — and into SAQ A-EP, with the scanning and evidence requirements
that implies.

Stripe renders those fields in an iframe served from `stripe.com`, so the
number never enters this document. The inputs are gone, and the three CSS rules
that dressed them (`.co-pay-icons`, `.co-pay-icon`, `.co-input-wrap__icons`)
went with them.

**Do not add card inputs back.** If a design calls for the fields to look like
the rest of the form, style Stripe's Payment Element through its `appearance`
API instead.

## The steps are reordered

| Source | Port |
|---|---|
| Shipping → Payment → Review | Delivery → **Review** → **Payment** |

The source's order only works when you hold the card details yourself and can
re-display them on a later step. Stripe's payment step *completes the
purchase*, so nothing can come after it.

## `const base = 4650` is gone

The source's checkout computed its total as a literal plus a delivery cost —
it charged the same amount regardless of what was in the cart. The sidebar and
review step now render from the cart store, and the server re-prices the order
independently before any money moves.

## Server-side pricing is the security boundary

`/api/checkout/session` accepts **identity and quantity only**. It looks every
line up in the same catalog the pages were built from and recomputes the
amounts. Nothing a shopper can edit is trusted.

Verified against a running server:

| Attack | Result |
|---|---|
| Client sends `unitPrice: 1` for a €2,480 chair | Server priced it at **€2,480** |
| `quantity: 9999` | Clamped to 10 |
| Unknown slug `free-money-chair` | Rejected |
| Unavailable variant (Noma + Ebony frame) | Rejected |
| Slug `../../etc/passwd` | Rejected by the slug pattern |
| Empty cart / malformed JSON | 400 with a readable message |

## Nothing is revealed until the cart store has hydrated

`onCartChange` calls its listener immediately on subscribe, and that happens
before `initCart` has read localStorage — so the first snapshot always reports
zero items. The page acted on it and showed **"There is nothing to check out"**
to shoppers whose cart was full, correcting itself a moment later.

`renderSummary` now returns before the reveal unless `snapshot.hydrated`. Both
blocks are `hidden` in the markup, so the page shows nothing for that frame,
which is true, rather than a claim about the cart, which is not. `/cart` had
already solved this with `data-cart-state`; checkout had not.

`hydrated` is `catalog !== null`, and `loadCatalog` assigns an empty Map even
when the fetch fails, so a failed catalog cannot leave the page blank forever.

Measured over the frames after load: with two items, zero frames of the empty
state and the body at ~300ms; with an empty cart, the message at ~250ms and the
body never.

## The payment step shows a skeleton while the session is created

Reaching step three fires `POST /api/checkout/session` and then loads
js.stripe.com. Until both finish there is nothing to show, and the panel sat
empty under a "Payment" heading — long enough to read as a broken page.

There *was* a `.co-stripe-mount:empty::after` label for this, but it could
never fire: the mount is `hidden` until the session response arrives, so it was
invisible for exactly the wait it was meant to cover. It is replaced by
`#coPayLoading`, raised by `goToStep` — before the request, not after it.

`startPayment` is now a thin wrapper around `runPayment` whose only job is to
lower the skeleton on every outcome, so no early return can strand it. The one
exception is the hosted-checkout branch, which returns `'redirecting'`: the
browser is navigating away and clearing it would flash an empty panel on the
way out. Raising it also clears any demo notice or error the previous attempt
left behind, which matters when a shopper steps back to review and returns.

Verified against all four outcomes — HTTP error, demo mode, a failed mount, and
the redirect.

## Demo Mode

Demo Mode is not a flag anyone sets — it is the **absence of Stripe keys**,
detected in `src/lib/stripe/config.ts` and nowhere else. With an empty `.env`:

- `npm run build` succeeds (nothing in the prerendered path touches Stripe),
- the whole checkout is clickable,
- `/api/checkout/session` returns a fully priced order and `mode: "demo"`,
- the payment step shows a notice explaining what is missing, with the exact
  variable names to set,
- "Place demo order" completes the flow to `/order-confirmation?demo=1`.

If keys *are* configured before M9 lands, the route answers **501 with a plain
explanation** rather than a stub — a half-working payment path is worse than an
absent one.

Verified end to end with no `.env` present: add to cart → checkout → validation
blocks an incomplete address → review shows the real address and totals → the
demo notice appears → the order completes → the cart clears → no console errors.

## `/order-confirmation` never has side effects

The page is a **read-only receipt**. This is written at the top of the file
because it is the thing most likely to be "helpfully" broken later.

A shopper can close the tab the instant Stripe redirects and the payment is
still complete. Anything that must follow a successful payment — stock,
emails, fulfilment — belongs to the webhook (M10), which Stripe retries until
it succeeds. Put it here instead and every abandoned tab becomes an unfulfilled
paid order, and every refresh a duplicate.

The cart clears client-side, guarded by `sessionStorage` keyed on the order
reference. Verified: seeding a new cart and refreshing the receipt leaves the
new cart intact.

The source had no confirmation page at all — its "Place order" button swapped
the panel for an inline message, so there was no URL to return to and nowhere
for a payment provider to redirect back to.

## What M9 adds

One branch in `/api/checkout/session` (build a Stripe Checkout Session from the
already-priced order, return its client secret), the Embedded Checkout mount in
`checkout-client.ts`, and the `?session_id=` half of the receipt. The contract
between client and server does not change — the client already handles both
shapes.
