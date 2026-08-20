/**
 * Contact form submission.
 *
 * The source intercepted submit, showed a success message and reset the form —
 * it never sent anything anywhere, on any page. That is fine as a demo default
 * (the theme ships without a backend), but a buyer needs a way to make it
 * real without editing this file.
 *
 * So: if PUBLIC_CONTACT_ENDPOINT is set (a Formspree/Basin/Netlify URL), the
 * form POSTs there and the success state reflects the actual result. If it is
 * unset, the original demo behaviour is kept — and the fact that nothing was
 * sent is logged to the console rather than silently pretended away.
 */

import { PUBLIC_CONTACT_ENDPOINT } from 'astro:env/client';

export function initContactForm(): void {
  const form = document.getElementById('ctForm') as HTMLFormElement | null;
  const success = document.getElementById('ctSuccess');
  const errorBox = document.getElementById('ctError');
  if (!form || !success) return;

  const submitBtn = form.querySelector<HTMLButtonElement>('button[type="submit"]');
  const originalLabel = submitBtn?.textContent ?? '';

  const showSuccess = () => {
    success.classList.add('is-shown');
    errorBox?.classList.remove('is-shown');
    form.reset();
    // Let the class land before scrolling, or the target has zero height.
    requestAnimationFrame(() => success.scrollIntoView({ behavior: 'smooth', block: 'center' }));
  };

  const showError = (message: string) => {
    if (!errorBox) return;
    errorBox.textContent = message;
    errorBox.classList.add('is-shown');
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }

    if (!PUBLIC_CONTACT_ENDPOINT) {
      // Demo Mode: no endpoint configured, so nothing is transmitted.
      console.info(
        '[forme] PUBLIC_CONTACT_ENDPOINT is not set — the contact form is in demo mode and this message was not sent.',
      );
      showSuccess();
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Sending…';
    }

    try {
      const response = await fetch(PUBLIC_CONTACT_ENDPOINT, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new FormData(form),
      });
      if (!response.ok) throw new Error(`Request failed: ${response.status}`);
      showSuccess();
    } catch {
      showError('Sorry — your message could not be sent. Please email hello@forme.studio directly.');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = originalLabel;
      }
    }
  });
}
