/**
 * Site-wide content and navigation.
 *
 * The source theme hard-coded this markup seven times, once per page, and the
 * copies had already drifted apart. Everything a shop owner is likely to
 * rename lives here instead, so the chrome components stay presentational.
 *
 * Paths are the theme's real Astro routes. The source HTML linked to files
 * that never existed in that folder (`index.html`, `seating.html`,
 * `product.html?id=…`) — it was describing intended production routing, and
 * these are that routing made real. Routes not yet built are listed in
 * PLACEHOLDER_ROUTES below.
 */

export interface NavLink {
  label: string;
  href: string;
  /** Matches this link when the current path starts with `href`. */
  match?: string;
}

export interface FooterColumn {
  heading: string;
  links: NavLink[];
}

export const SITE = {
  name: 'Forme',
  /** Shown in the oversized footer wordmark. */
  wordmark: 'Forme',
  tagline:
    'A curated edit of furniture and objects for rooms that tell a story. Each piece chosen to work harder as time passes.',
  brandLabel: 'Est. 2019 · Contemporary Interiors',
  description:
    'A curated edit of furniture and objects for rooms that tell a story. Shop the collection.',
  /** Rendered into the rotating footer badge. Keep it short — it wraps a circle. */
  badgeText: 'GET IN TOUCH WITH US · FORME · GET IN TOUCH ·',
  copyright: `© ${new Date().getFullYear()} Forme. All rights reserved.`,
} as const;

/** Primary navigation — identical in all seven source files. */
export const MAIN_NAV: NavLink[] = [
  { label: 'Collections', href: '/shop', match: '/shop' },
  { label: 'Rooms', href: '/collections/rooms' },
  { label: 'The Edit', href: '/collections/the-edit' },
  { label: 'Materials', href: '/collections/materials' },
  { label: 'Journal', href: '/journal', match: '/journal' },
  { label: 'About', href: '/about' },
];

export const FOOTER_COLUMNS: FooterColumn[] = [
  {
    heading: 'Collections',
    links: [
      { label: 'Seating', href: '/categories/seating' },
      { label: 'Tables & Surfaces', href: '/categories/tables' },
      { label: 'Bedroom', href: '/categories/bedroom' },
      { label: 'Lighting & Objects', href: '/categories/lighting' },
      { label: 'Outdoor', href: '/categories/outdoor' },
    ],
  },
  {
    heading: 'The Edit',
    links: [
      { label: 'Current Edit', href: '/collections/the-edit' },
      { label: 'New Arrivals', href: '/collections/new' },
      { label: 'Room Studies', href: '/collections/rooms' },
      { label: 'Materials', href: '/collections/materials' },
      { label: 'Journal', href: '/journal' },
    ],
  },
  {
    heading: 'Support',
    links: [
      { label: 'Delivery & Returns', href: '/delivery' },
      { label: 'Care & Repair', href: '/care' },
      { label: 'Trade Programme', href: '/trade' },
      { label: 'FAQ', href: '/contact#faq' },
      { label: 'Contact Us', href: '/contact' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { label: 'About Forme', href: '/about' },
      { label: 'Our Studios', href: '/about#studios' },
      { label: 'Commitments', href: '/about#commitments' },
      { label: 'Press', href: '/about#press' },
      { label: 'Careers', href: '/about#careers' },
    ],
  },
];

/**
 * The footer's bottom row.
 *
 * The last three are theme documentation rather than shop pages — they belong
 * on a demo, not on a live storefront. Delete them from this array when you
 * launch; the routes can stay, since nothing else links to them.
 */
export const LEGAL_LINKS: NavLink[] = [
  { label: 'Privacy Policy', href: '/privacy' },
  { label: 'Terms of Use', href: '/terms' },
  { label: 'Cookie Settings', href: '/cookies' },
  { label: 'Style Guide', href: '/style-guide' },
  { label: 'Licenses', href: '/licenses' },
  { label: 'Changelog', href: '/changelog' },
];

export const SOCIAL_LINKS = [
  { label: 'Instagram', href: 'https://instagram.com', icon: 'instagram' },
  { label: 'Pinterest', href: 'https://pinterest.com', icon: 'pinterest' },
  { label: 'LinkedIn', href: 'https://linkedin.com', icon: 'linkedin' },
] as const;

/**
 * Promo bar messages. The source ran three different lines — the homepage and
 * about pages announced the seasonal edit, four pages advertised free
 * delivery, and checkout had its own white-glove line. A page can still pass
 * its own `message`/`href` to <PromoBar>; this is the default.
 */
export const PROMO = {
  message: 'Free delivery on orders over €2,000',
  linkLabel: 'Learn more',
  href: '/delivery',
  /** Rotates through these when more than one is given. */
  messages: [
    { text: 'Free delivery on orders over €2,000', linkLabel: 'Learn more', href: '/delivery' },
    { text: 'The Spring Edit is now live', linkLabel: 'Complimentary styling', href: '/collections/the-edit' },
    { text: 'Free white-glove delivery on all orders', linkLabel: 'Delivery details', href: '/delivery' },
  ],
} as const;

/**
 * Routes referenced by the chrome that no page implements yet. They are real
 * links, not dead ones — each is a stub the buyer is expected to fill, and
 * M13's link check asserts every one of these resolves rather than 404s.
 *
 * Kept as a list rather than scattered TODOs so it can be checked mechanically.
 */
export const PLACEHOLDER_ROUTES = [
  '/delivery',
  '/care',
  '/trade',
  '/privacy',
  '/terms',
  '/cookies',
  '/wishlist',
  '/search',
] as const;
