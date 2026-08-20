/**
 * Studio and showroom locations, shown on /contact.
 *
 * Photography is self-hosted (M1 downloaded the source's remote Unsplash URLs)
 * so <Img> can optimise it; `image` is the filename as stored in
 * src/assets/images. See docs/ASSETS.md.
 */

export interface Office {
  city: string;
  /** Country plus the role this location plays, e.g. "Denmark · Atelier". */
  country: string;
  /** Street lines, rendered one per line. */
  address: string[];
  image: string;
  imageAlt: string;
}

export const OFFICES: Office[] = [
  {
    city: 'London',
    country: 'United Kingdom · Flagship',
    address: ['48 Redchurch Street, Shoreditch', 'London E2 7DP'],
    image: 'office-london.jpg',
    imageAlt: 'London cityscape',
  },
  {
    city: 'Copenhagen',
    country: 'Denmark · Atelier',
    address: ['Bredgade 22', '1260 København K'],
    image: 'office-copenhagen.jpg',
    imageAlt: 'Copenhagen waterfront',
  },
  {
    city: 'New York',
    country: 'United States · Showroom',
    address: ['76 Greene Street, SoHo', 'New York, NY 10012'],
    image: 'office-new-york.jpg',
    imageAlt: 'New York architecture',
  },
  {
    city: 'Milan',
    country: 'Italy · Studio',
    address: ['Via Tortona 31', '20144 Milano MI'],
    image: 'office-milan.jpg',
    imageAlt: 'Milan street and architecture',
  },
];

export interface ContactDetail {
  label: string;
  /** Rendered one per line; `href` turns the line into a link. */
  lines: Array<{ text: string; href?: string }>;
}

/** The "get in touch" block beside the form. */
export const CONTACT_DETAILS: ContactDetail[] = [
  {
    label: 'Email',
    lines: [
      { text: 'hello@forme.studio', href: 'mailto:hello@forme.studio' },
      { text: 'trade@forme.studio', href: 'mailto:trade@forme.studio' },
    ],
  },
  {
    label: 'Studio address',
    lines: [{ text: '48 Redchurch Street, Shoreditch' }, { text: 'London E2 7DP, UK' }],
  },
  {
    label: 'Call directly',
    lines: [
      { text: '+44 (0)20 7123 4567', href: 'tel:+442071234567' },
      { text: '+44 (0)20 7946 0000', href: 'tel:+442079460000' },
    ],
  },
  {
    label: 'Schedule a visit',
    lines: [{ text: 'Mon – Sat' }, { text: '10:00 — 18:00 GMT' }],
  },
];

/** Options in the contact form's service picker. */
export const CONTACT_SUBJECTS = [
  { value: 'design', label: 'Design advice' },
  { value: 'order', label: 'Order & delivery' },
  { value: 'trade', label: 'Trade / interior designer' },
  { value: 'visit', label: 'Book a studio visit' },
  { value: 'press', label: 'Press & partnerships' },
  { value: 'other', label: 'Something else' },
] as const;
