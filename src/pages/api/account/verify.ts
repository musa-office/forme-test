import type { APIRoute } from 'astro';
import { accountsEnabled, isSecureRequest, readMagicToken, setSession } from '@/lib/account/session';

/**
 * GET /api/account/verify?token=…
 *
 * Exchanges a magic-link token for a session cookie, then redirects.
 *
 * A GET that changes state is normally a mistake, but this one is unavoidable:
 * the link is opened from an email client, which can only issue a GET. The
 * risks that usually argues against are handled by the token being
 * single-purpose, short-lived (15 minutes) and unguessable.
 *
 * Redirect rather than render, so the token does not stay in the address bar,
 * the history, or any `Referer` header sent to a third party from the landing
 * page.
 */
export const prerender = false;

export const GET: APIRoute = async ({ url, cookies, redirect }) => {
  if (!accountsEnabled()) return redirect('/401?reason=disabled', 302);

  const token = url.searchParams.get('token');
  if (!token) return redirect('/401?reason=missing', 302);

  const email = await readMagicToken(token);
  if (!email) {
    // Expired and forged are deliberately the same answer — telling the caller
    // which one it was tells an attacker which half to keep working on.
    return redirect('/401?reason=invalid', 302);
  }

  await setSession(cookies, email, isSecureRequest(url));

  return redirect('/account', 302);
};
