import type { APIRoute } from 'astro';
import { clearSession } from '@/lib/account/session';

/**
 * POST /api/account/logout
 *
 * POST, not GET: a link that signs you out can be triggered by any page that
 * embeds it — including an <img> tag on someone else's site. Requiring a form
 * submission from this origin keeps that from being a nuisance.
 *
 * The session is stateless, so signing out is simply discarding the cookie.
 * There is nothing server-side to revoke, which is the trade a stateless
 * session makes: it cannot be killed remotely before it expires. For a
 * storefront that is the right side of the trade; a bank would choose
 * differently.
 */
export const prerender = false;

export const POST: APIRoute = ({ cookies, redirect }) => {
  clearSession(cookies);
  return redirect('/', 302);
};
