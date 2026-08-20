# Customer accounts

Optional, off by default, and built so the shop has nothing worth stealing.

## No passwords, anywhere

The source theme's header carried an email field, a password field, a "Sign In"
button and a "Forgot password?" link — none of which submitted anywhere.

They were not rebuilt. Rebuilding them means storing password hashes, handling
resets and lockouts, and owning a breach risk — for a furniture shop whose only
reason to have accounts is looking up past orders.

A magic link proves control of the inbox, which is exactly what a password
reset proves, with nothing to store and nothing to leak. Confirmed: no
`password` field exists anywhere in `src/`.

## How it works

```
POST /api/account/request-link   email  → signed token, emailed as a link
GET  /api/account/verify?token=…        → validates, sets a session cookie, 302 to /account
POST /api/account/logout                → clears the cookie
POST /api/account/portal                → hands the customer to Stripe
```

**Sessions are stateless.** A signed cookie carries an email and an expiry, and
nothing else. There is no server-side session store because
`astro.config.mjs`'s LRU driver is per-isolate: on Cloudflare Workers two
requests from one visitor can land on different isolates and see different
memory. A session that survives only if the same machine answers is worse than
none.

The trade is that a session cannot be revoked remotely before it expires. For a
storefront that is the right side of it; a bank would choose differently.

## Security properties, verified

Web Crypto HMAC-SHA256, not `node:crypto` — the default adapter is Cloudflare
Workers, where the Node module does not exist. Verification uses
`crypto.subtle.verify`, which is constant-time; **never replace it with
`a === b`**, which leaks the expected signature through response timing.

Attacks run against a live server:

| Attempt | Result |
|---|---|
| Token signed with a different secret | rejected |
| Signature truncated, or one character flipped | rejected |
| Attacker's payload + a valid signature | rejected |
| Empty signature / signature = payload | rejected |
| Expired token | rejected |
| Session cookie replayed as a magic link | rejected |
| Magic-link token replayed as a session cookie | rejected |
| Unsigned payload only | rejected |

The `purpose` field is what stops the last two: both tokens are signed with the
same key, so without it either would be accepted as the other.

### A latent hazard, found and closed

`readSignedToken` originally treated a **missing `exp` as "never expires"**. It
was not directly exploitable — forging one still needs the secret — but any
future code path that created a token and forgot the expiry would have minted
an immortal credential, and it would have passed every test, because it works.
An expiry is required now: no `exp`, or a non-numeric one, is invalid.

### Deliberately identical answers

`/401` gives the same wording and the same options for "expired" and "forged",
and `/api/account/request-link` answers identically whether or not the address
has ever ordered. Distinguishing them turns the endpoints into oracles — one
for which half of a token to keep attacking, the other for whether someone
shops here.

There is no user table to check against, either. The link proves control of the
inbox, and that is the entire authentication.

## Cookie flags

`HttpOnly` (no script access — a readable session cookie is one XSS away from
account takeover), `SameSite=Lax` (not `Strict`: the magic link arrives from an
email client, and `Strict` would drop the cookie on that first cross-site
navigation), `Secure` on HTTPS, 30-day `Max-Age`.

## Stripe Customer Portal

Invoices, receipts, saved payment methods and billing addresses are **not**
rebuilt. `POST /api/account/portal` hands the customer to Stripe's own portal.

Rebuilding those screens would mean a second copy of Stripe's data that drifts,
and handling card details again after the checkout was carefully arranged not
to.

The customer is matched by the email the session proves control of. A Stripe
customer id is never accepted from the client — that would let anyone open
anyone's portal.

## Configuration

| Variable | Effect |
|---|---|
| `ACCOUNT_TOKEN_SECRET` | Required. `openssl rand -base64 32`. Unset ⇒ accounts off. |
| `ACCOUNT_MODE` | `on` / `off`. Both this and the secret are needed. |
| `RESEND_API_KEY`, `ACCOUNT_FROM_EMAIL` | Sending the email. Optional — see below. |

### The mail keys are optional in dev, required in production

**In `astro dev` with no mail provider, the sign-in link is logged and returned
to the browser**, so the whole flow can be exercised without signing up for an
email service.

**In a production build it is not.** `sendMagicLink` gates the link on
`import.meta.env.DEV`; without a provider it logs an error naming the two
variables and returns `not_configured`, and the route answers 503.

That gate is the whole safety of the feature. The link signs in whoever opens
it, so returning it in the response means anyone who types a stranger's address
is signed in as them — name, shipping address and full order history. Accounts
switch on with `ACCOUNT_TOKEN_SECRET` and `ACCOUNT_MODE`, neither of which
mentions email, so a deployment could otherwise reach that state by simply
forgetting one variable. It was in this state until the gate was added.

A buyer selling this theme therefore configures `RESEND_API_KEY` and
`ACCOUNT_FROM_EMAIL` (or swaps `sendMagicLink` for another provider — it is the
only function to replace) before enabling accounts. Leaving accounts off is
fine: buying never requires one.

Accounts off is a complete state, not a broken one: `/account` explains that
they are switched off and which variables to set, the API routes answer 503,
and the shop works exactly as it does with them. Buying never requires an
account.

## Not built, on purpose

**Rate limiting.** `request-link` will email a link as often as it is asked to.
Stateless by design means there is nowhere to count attempts — a real limiter
needs the shared store that `ORDER_STORE=kv` provides, or the platform's own
(Cloudflare Rate Limiting, Vercel's WAF), which is where it belongs. Worth
adding before a launch that expects traffic.

**Single-use links.** A magic link works until it expires, rather than until it
is used once. Enforcing single use needs a store of consumed nonces — the same
missing piece. The 15-minute window is the mitigation.

Both are noted here rather than half-implemented, because a rate limiter that
resets every isolate is worse than none: it reads as protection and is not.

## Order detail — `/account/orders/[id]`

Clicking an order on `/account` opens it in full: line items with thumbnails
linked back to the product, the totals breakdown, the delivery address, and the
email the confirmation went to.

**The access check is inside the lookup, not at the call site.**
`getOrderForEmail(id, email)` in `src/lib/orders/lookup.ts` is the only way to
load a single order, and it returns `null` unless the signed-in session owns
it. There is no function here that skips the check, so a page cannot forget it.

This matters more than it looks. An order id **is** a Stripe Checkout Session
id, and that id has already travelled in a URL the shopper saw
(`/order-confirmation?session_id=cs_test_…`) — so it lives in browser history,
in shared links, and in any analytics that logs query strings. Without the
check, anyone holding an id could read the buyer's name, address and purchase
history. It is a textbook IDOR, and it would look perfectly fine in testing,
because whoever tests it is always the owner.

"Not found" and "not yours" return the same page on purpose: a distinct 403
would confirm to someone guessing that an id was real.

Verified against a running server:

| Attempt | Result |
|---|---|
| Not signed in | 302 → `/401?reason=signin` |
| Signed in as someone else, valid id | "Order not found" — no name, address or line items leaked |
| Signed in as the owner | Full order renders |
| Malformed id (not `cs_…`) | Rejected before any API call |

Orders come from the local store when `ORDER_STORE` is `memory`/`kv`, and
straight from Stripe when it is `none`.
