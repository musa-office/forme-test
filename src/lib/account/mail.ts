import { ACCOUNT_FROM_EMAIL, RESEND_API_KEY } from 'astro:env/server';
import { SITE } from '@/config/site';

/**
 * Sending the sign-in email.
 *
 * Resend is wired because it needs one API key and no SDK. Any provider works
 * — `sendMagicLink` is the only function to replace.
 *
 * **In `astro dev` with no key, the link is logged and handed back instead.**
 * That is a development affordance so the sign-in flow can be exercised without
 * signing up for an email provider, and it is why `accountsEnabled()` does not
 * require a mail key.
 *
 * The `import.meta.env.DEV` gate on it is load-bearing. Returning the link to
 * whoever asked for it means anyone who types a stranger's address is signed in
 * as them, with their name, address and order history — and a build with Stripe
 * keys but no mail key would otherwise ship exactly that. In production a
 * missing provider is an error for the operator to fix, not a mode to run in.
 */

const MAGIC_SUBJECT = `Sign in to ${SITE.name}`;

interface SendResult {
  ok: boolean;
  /** Set only in `astro dev` with no provider, so the caller can surface it. */
  devLink?: string;
  /** Separates "nothing is configured" from "the provider refused". */
  reason?: 'not_configured' | 'send_failed';
}

export async function sendMagicLink(email: string, link: string): Promise<SendResult> {
  if (!RESEND_API_KEY || !ACCOUNT_FROM_EMAIL) {
    if (!import.meta.env.DEV) {
      console.error(
        '[account] Accounts are enabled but no email provider is configured. ' +
          'Set RESEND_API_KEY and ACCOUNT_FROM_EMAIL, or leave accounts disabled.',
      );
      return { ok: false, reason: 'not_configured' };
    }

    console.info(`[account] No email provider configured. Sign-in link for ${email}:\n  ${link}`);
    return { ok: true, devLink: link };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: ACCOUNT_FROM_EMAIL,
        to: email,
        subject: MAGIC_SUBJECT,
        text: plainText(link),
        html: html(link),
      }),
    });

    if (!response.ok) {
      console.error('[account] Resend rejected the request:', response.status, await response.text());
      return { ok: false, reason: 'send_failed' };
    }
    return { ok: true };
  } catch (error) {
    console.error('[account] Could not send the sign-in email:', error);
    return { ok: false, reason: 'send_failed' };
  }
}

function plainText(link: string): string {
  return [
    `Sign in to ${SITE.name}`,
    '',
    'Use this link to sign in. It expires in 15 minutes and can only be used once you open it:',
    link,
    '',
    'If you did not ask for this, you can ignore this email — nothing has changed.',
  ].join('\n');
}

/**
 * Deliberately plain HTML: tables and inline styles, no external CSS, no
 * images. Email clients strip most of what a web page relies on, and a sign-in
 * email that fails to render is a customer who cannot get in.
 */
function html(link: string): string {
  return `
<!doctype html>
<html><body style="margin:0;padding:32px;background:#f7f3ec;font-family:Georgia,serif;color:#1f1e1b;">
  <table role="presentation" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;">
    <tr><td style="padding:36px 36px 28px;">
      <p style="margin:0 0 24px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#a0603d;font-family:Arial,sans-serif;">${SITE.name}</p>
      <h1 style="margin:0 0 16px;font-size:30px;font-weight:500;line-height:1.2;">Sign in</h1>
      <p style="margin:0 0 28px;font-size:16px;line-height:1.6;color:#6f735e;font-family:Arial,sans-serif;">
        Use the button below to sign in. The link expires in 15 minutes.
      </p>
      <a href="${link}" style="display:inline-block;background:#1f1e1b;color:#f7f3ec;text-decoration:none;padding:16px 30px;font-family:Arial,sans-serif;font-size:15px;font-weight:600;">Sign in</a>
      <p style="margin:28px 0 0;font-size:13px;line-height:1.6;color:#b8aa9a;font-family:Arial,sans-serif;">
        If you did not ask for this, ignore this email — nothing has changed.
      </p>
    </td></tr>
  </table>
</body></html>`.trim();
}
