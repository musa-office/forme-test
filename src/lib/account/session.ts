import type { AstroCookies } from 'astro';
import { ACCOUNT_MODE, ACCOUNT_TOKEN_SECRET } from 'astro:env/server';
import { createSignedToken, readSignedToken } from './crypto';

/**
 * Customer sessions — stateless, in a signed cookie.
 *
 * No server-side session store. `astro.config.mjs` configures an LRU cache
 * session driver, but that is per-isolate: on Cloudflare Workers two requests
 * from the same visitor can land on different isolates and see different
 * memory. A session that evaporates depending on which machine answers is
 * worse than no session at all, so the cookie carries its own proof.
 *
 * What is in it: an email address and an expiry, signed. Nothing secret,
 * nothing a customer could not tell you themselves — the signature is what
 * makes it trustworthy, not obscurity.
 */

const COOKIE_NAME = 'forme_session';
const SESSION_DAYS = 30;

/** Magic links are short-lived; a session is not. */
export const MAGIC_LINK_MINUTES = 15;

export interface Session {
  email: string;
  /** Milliseconds since epoch. */
  exp: number;
}

export function accountsEnabled(): boolean {
  // Both are required: the mode is the operator's intent, the secret is what
  // makes it possible. Missing either means accounts are off — and the pages
  // say so rather than half-working.
  return ACCOUNT_MODE === 'on' && Boolean(ACCOUNT_TOKEN_SECRET);
}

export async function createMagicToken(email: string): Promise<string> {
  return createSignedToken({
    email: email.trim().toLowerCase(),
    purpose: 'magic-link',
    exp: Date.now() + MAGIC_LINK_MINUTES * 60_000,
    // A nonce so two links requested in the same millisecond differ. Without
    // it the token is a pure function of the email and the minute, which makes
    // it guessable for anyone who knows both.
    nonce: crypto.randomUUID(),
  });
}

/**
 * Validates a magic-link token and returns the email it proves.
 *
 * The `purpose` check matters: without it a session cookie would be accepted
 * as a magic link and vice versa, since both are signed with the same key.
 */
export async function readMagicToken(token: string): Promise<string | null> {
  const data = await readSignedToken<{ email?: string; purpose?: string }>(token);
  if (!data || data.purpose !== 'magic-link' || typeof data.email !== 'string') return null;
  return data.email;
}

export async function setSession(cookies: AstroCookies, email: string, secure: boolean): Promise<void> {
  const token = await createSignedToken({
    email: email.trim().toLowerCase(),
    purpose: 'session',
    exp: Date.now() + SESSION_DAYS * 24 * 60 * 60_000,
  });

  cookies.set(COOKIE_NAME, token, {
    path: '/',
    // No JavaScript access. A session cookie readable by script is one XSS
    // away from being an account takeover.
    httpOnly: true,
    // Lax rather than Strict: the magic link arrives from an email client, and
    // Strict would drop the cookie on that first cross-site navigation.
    sameSite: 'lax',
    // Off on plain-HTTP localhost, on everywhere else.
    secure,
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function getSession(cookies: AstroCookies): Promise<Session | null> {
  if (!accountsEnabled()) return null;

  const token = cookies.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const data = await readSignedToken<{ email?: string; purpose?: string; exp?: number }>(token);
  if (!data || data.purpose !== 'session' || typeof data.email !== 'string') return null;

  return { email: data.email, exp: data.exp ?? 0 };
}

export function clearSession(cookies: AstroCookies): void {
  cookies.delete(COOKIE_NAME, { path: '/' });
}

/** True when the request arrived over HTTPS, for the cookie's Secure flag. */
export function isSecureRequest(url: URL): boolean {
  return url.protocol === 'https:';
}
