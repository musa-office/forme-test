import { ACCOUNT_TOKEN_SECRET } from 'astro:env/server';

/**
 * HMAC signing for magic-link tokens and session cookies.
 *
 * Web Crypto, not `node:crypto` — the theme's default adapter is Cloudflare
 * Workers, where the Node module does not exist. The same code runs on Node 18+
 * and on Vercel/Netlify edge functions without a branch.
 *
 * There are no passwords anywhere in this theme, by design. Nothing is stored
 * that can be leaked: a magic link is a short-lived signed assertion, and the
 * session cookie is the same. A shop that never holds a password cannot lose
 * one.
 */

const encoder = new TextEncoder();

/** base64url — the URL-safe alphabet, no padding. Tokens travel in URLs. */
export function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const padded = value.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(value.length / 4) * 4, '=');
  const binary = atob(padded);
  // Allocated over a plain ArrayBuffer so it satisfies BufferSource — a
  // Uint8Array can also sit on a SharedArrayBuffer, which Web Crypto rejects,
  // and TypeScript is right to insist on the distinction.
  const bytes = new Uint8Array(new ArrayBuffer(binary.length));
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function encodeText(value: string): string {
  return toBase64Url(encoder.encode(value));
}

export function decodeText(value: string): string {
  return new TextDecoder().decode(fromBase64Url(value));
}

let keyPromise: Promise<CryptoKey> | null = null;

function getKey(): Promise<CryptoKey> {
  if (!ACCOUNT_TOKEN_SECRET) {
    throw new Error('ACCOUNT_TOKEN_SECRET is not set. Accounts are disabled without it.');
  }
  // Cached: importKey is not free and this runs on every request that carries
  // a session cookie.
  keyPromise ??= crypto.subtle.importKey(
    'raw',
    encoder.encode(ACCOUNT_TOKEN_SECRET),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
  return keyPromise;
}

export async function sign(payload: string): Promise<string> {
  const signature = await crypto.subtle.sign('HMAC', await getKey(), encoder.encode(payload));
  return toBase64Url(new Uint8Array(signature));
}

/**
 * Verify a signature.
 *
 * Uses `crypto.subtle.verify` rather than comparing strings — it is
 * constant-time, so it cannot leak the expected signature one byte at a time
 * through response timing. Never replace this with `a === b`.
 */
export async function verify(payload: string, signature: string): Promise<boolean> {
  try {
    return await crypto.subtle.verify(
      'HMAC',
      await getKey(),
      fromBase64Url(signature),
      encoder.encode(payload),
    );
  } catch {
    // Malformed base64 in the signature lands here. A bad token is a false,
    // not a 500.
    return false;
  }
}

/** `payload.signature`, both base64url. */
export async function createSignedToken(data: Record<string, unknown>): Promise<string> {
  const payload = encodeText(JSON.stringify(data));
  return `${payload}.${await sign(payload)}`;
}

/**
 * Returns the payload if the signature checks out and `exp` has not passed.
 * Any failure returns null — callers must not distinguish "bad signature" from
 * "expired" to the client, since that tells an attacker which half to work on.
 */
export async function readSignedToken<T = Record<string, unknown>>(token: string): Promise<T | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payload, signature] = parts;
  if (!(await verify(payload, signature))) return null;

  try {
    const data = JSON.parse(decodeText(payload)) as T & { exp?: unknown };

    // An expiry is REQUIRED, not optional. Treating a missing `exp` as "never
    // expires" makes any future code path that forgets to set one mint an
    // immortal credential — and it would pass every test, because it works.
    // Nothing in this theme should ever hold a token that does not die.
    if (typeof data.exp !== 'number' || !Number.isFinite(data.exp)) return null;
    if (Date.now() > data.exp) return null;

    return data as T;
  } catch {
    return null;
  }
}
