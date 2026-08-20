import type { APIRoute } from 'astro';
import { accountsEnabled, createMagicToken } from '@/lib/account/session';
import { sendMagicLink } from '@/lib/account/mail';

/**
 * POST /api/account/request-link
 *
 * Emails a sign-in link. No password is involved anywhere in this theme.
 *
 * **The response is the same whether or not the address has an account.** It
 * has to be: a different answer for a known address turns this endpoint into a
 * way to test whether someone shops here, which is exactly the enumeration
 * this design is meant to avoid. There is no user table to check against
 * either — the link proves control of the inbox, and that is the whole
 * authentication.
 */
export const prerender = false;

/** Deliberately loose. Real validation is "can you open the email". */
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

export const POST: APIRoute = async ({ request }) => {
  if (!accountsEnabled()) {
    return json({ error: 'Accounts are not enabled on this site.' }, 503);
  }

  let email: string;
  try {
    const body = (await request.json()) as { email?: unknown };
    email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  } catch {
    return json({ error: 'Malformed request.' }, 400);
  }

  // Length cap before the regex: a pathological input should not become a
  // regex workload.
  if (email.length > 254 || !EMAIL.test(email)) {
    return json({ error: 'Enter a valid email address.' }, 400);
  }

  const token = await createMagicToken(email);
  const link = new URL(`/api/account/verify?token=${encodeURIComponent(token)}`, request.url).href;

  const result = await sendMagicLink(email, link);

  if (!result.ok) {
    // Both are the operator's problem, not the shopper's, so neither says
    // anything a shopper could act on beyond trying again. The distinction is
    // in the server log, where the person who can fix it will look.
    return json(
      {
        error:
          result.reason === 'not_configured'
            ? 'Sign-in is temporarily unavailable. Please try again later.'
            : 'The sign-in email could not be sent. Please try again shortly.',
      },
      503,
    );
  }

  return json({
    sent: true,
    // Present only in `astro dev` with no mail provider — see mail.ts, where
    // the gate is explained. It is not a production code path.
    devLink: result.devLink,
  });
};
