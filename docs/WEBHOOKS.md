# Webhooks and orders

Where everything that must happen after a successful payment happens. Stripe
calls this endpoint; the shopper never does.

## Why not the confirmation page

A shopper can close the tab the instant Stripe redirects, and the payment is
still complete. `/order-confirmation` is a receipt they may never load. Stripe
retries the webhook until it gets a 2xx, which makes it the only place a side
effect will reliably occur.

`fulfil()` in `src/pages/api/webhooks/stripe.ts` is deliberately empty — what
fulfilment means is shop-specific, and guessing would be worse than making the
location obvious.

## Three rules

**1. Verify the signature first, on the raw body.**

`await request.text()`, never `request.json()`. Parsing and re-serialising
changes the bytes and the signature stops matching — the most common cause of a
webhook that "mysteriously" always 400s.

The theme uses `constructEventAsync` with `Stripe.createSubtleCryptoProvider()`
rather than the synchronous `constructEvent`. The sync version quietly depends
on Node's `crypto` module, which does not exist on Cloudflare Workers or other
edge runtimes — and this theme's default adapter is Cloudflare.

**2. Be idempotent — but only mark success after success.**

This one bit during development, and it is worth understanding because it is
the kind of bug that loses paid orders silently.

The first version marked the event id as seen *before* running the handler.
Verified against a running server: a handler that threw returned 500, Stripe
redelivered, the ledger answered "already processed", and the order was never
recorded. Money taken, nothing shipped, no error anywhere.

`seenEvent()` is read-only now, and `markEventHandled()` runs only after the
handler returns. Verified:

| Scenario | Delivery 1 | 2 | 3 | Handler runs |
|---|---|---|---|---|
| Handler fails | 500 | 500 | 500 | every time — retry works |
| Handler succeeds | 200 | Already processed | Already processed | once |

**3. Answer 2xx quickly.** Slow handlers get retried on top of themselves. Long
work belongs in a queue.

## `completed` is not `paid`

Bank debits and vouchers complete the session first and pay later, arriving
again as `checkout.session.async_payment_succeeded` — or as
`async_payment_failed`. Fulfilling on `checkout.session.completed` alone ships
goods for payments that can still fail, so the handler checks
`payment_status === 'paid'` and waits otherwise.

## Order storage

`ORDER_STORE` picks one of three:

| Value | Behaviour |
|---|---|
| `none` *(default)* | Nothing stored; Stripe is the system of record. No infrastructure. |
| `memory` | In-process. Development only — each Workers isolate has its own map. |
| `kv` | Cloudflare KV, or anything with the same three methods. |

With `none`, `seenEvent` always returns false, so retries re-run the handler.
The handler's own work is repeatable; anything a buyer adds that is **not**
(emailing a coupon, charging a fee) needs a real store. That warning is
repeated at the point where such code would go.

## Two bugs found by testing, worth knowing about

**`charge.refunded` carried no session id.** The first version read
`charge.metadata.session_id`, which looks tidy and never matches — session
metadata is not copied onto charges. The handler now finds the session via
`sessions.list({ payment_intent })`.

**The webhook depended on the publishable key.** It guarded with
`isDemoMode()`, which requires *both* Stripe keys. A publishable key is a
browser concern and a webhook never uses one, so a correctly configured server
missing only that value would have had its webhook endpoint refuse traffic. It
checks `STRIPE_SECRET_KEY` directly now.

## astro:env: `access: 'public'` is inlined at build time

Found while testing `ORDER_STORE=memory` and watching it do nothing.

In `astro:env`, a **server** variable declared `access: 'public'` is baked into
the bundle at build time. `access: 'secret'` is read from the environment at
runtime. The flag is about *exposure*, not confidentiality.

Setting `ORDER_STORE=kv` in a host's environment panel would have been silently
ignored until the next rebuild. The operational flags — `ORDER_STORE`,
`STRIPE_CHECKOUT_MODE`, `STRIPE_AUTOMATIC_TAX`, `ACCOUNT_MODE`,
`ACCOUNT_FROM_EMAIL` — are declared `access: 'secret'` for that reason, and
confirmed absent from the built bundle.

`PUBLIC_*` client variables are inlined by design and always need a rebuild;
that is documented in `.env.example` and `docs/STRIPE_SETUP.md`.

## Local testing

```bash
stripe listen --forward-to localhost:4321/api/webhooks/stripe
stripe trigger checkout.session.completed
```

Without a Stripe account, the signature can be produced directly — it is
`HMAC-SHA256("{timestamp}.{raw_body}", whsec)` sent as
`Stripe-Signature: t=…,v1=…`. That is how the table above was verified.

Rejection paths, all confirmed:

| Condition | Response |
|---|---|
| No `STRIPE_SECRET_KEY` | 503 |
| No `STRIPE_WEBHOOK_SECRET` | 503 — refusing beats processing unverified events |
| No signature header | 400 |
| Forged signature | 400 — not 500, so Stripe does not retry a bad caller |
| Valid signature, unhandled event type | 200, ignored |
