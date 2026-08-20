/**
 * Contact-page FAQ. Rendered as a two-column accordion, split down the middle.
 *
 * Kept as data rather than markup so M13 can also emit `FAQPage` JSON-LD from
 * the same source without the answers drifting apart.
 */

export interface Faq {
  question: string;
  answer: string;
}

export const FAQS: Faq[] = [
  {
    question: 'How quickly will I hear back?',
    answer:
      'Most messages are answered within 24 hours, Monday to Saturday. Trade and bespoke enquiries may take a little longer as we prepare considered, project-specific guidance.',
  },
  {
    question: 'Can I book a one-to-one design consultation?',
    answer:
      'Yes. Select "Book a studio visit" on the form, or simply mention it in your message. Consultations are complimentary, in any of our studios or over video.',
  },
  {
    question: 'Do you work with interior designers?',
    answer:
      "We do — our Trade Programme offers preferential pricing, dedicated account management and specification support. Write to trade@forme.studio and we'll set you up.",
  },
  {
    question: 'What payment methods do you accept?',
    answer:
      'All major cards, Apple Pay and Google Pay, plus interest-free instalments at checkout. For trade accounts we also offer invoicing on agreed terms.',
  },
  {
    question: 'How do you protect my data?',
    answer:
      'Your details are used only to reply to your enquiry and are never sold. Everything is handled in line with GDPR — read the full detail in our Privacy Policy.',
  },
  {
    question: 'Where do I track an existing order?',
    answer:
      'Every order has a tracking link in its confirmation email, and live status under Orders in your account. For anything urgent, choose "Order & delivery" on the form.',
  },
  {
    question: 'Can I visit a studio without an appointment?',
    answer:
      'Always. Our studios are open during the hours listed above — walk in whenever you like. Booking ahead simply guarantees dedicated time with an advisor.',
  },
  {
    question: 'Do you deliver and assemble?',
    answer:
      'Our white-glove service delivers, places and assembles every piece, then removes the packaging — available across the UK, EU and US metro areas.',
  },
];
