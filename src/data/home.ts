/**
 * Homepage editorial copy, lifted out of frome-homepage.html.
 *
 * Anything catalog-driven (the editor's picks, the flash-sale cards, the
 * journal strip) is NOT here — those come from src/data/products.ts and the
 * journal collection, so the homepage cannot drift from the shop the way the
 * source's hard-coded arrays did.
 */

export const HERO = {
  badge: 'Spring 2025 Edit',
  /** Split so the accented word can carry its underline flourish. */
  titleBefore: 'The Contour of',
  titleAccent: 'Gentle',
  titleAfter: 'Home',
  body: 'A curated selection of furniture and objects for rooms that carry meaning — chosen for material, proportion, and the life lived around them.',
  primaryCta: { label: 'Shop the Edit', href: '/shop' },
  secondaryCta: { label: 'Read the Story', href: '/journal' },
  editRef: 'No. 01 / 2025',
  mediaLabel: 'The Edit · Spring 2025 · No. 01',
  caption: ['Maret Sofa — Undyed Bouclé', 'Natural Oak frame · Spring Edit 2025'],
  image: 'hero__img.png',
};

export const HERO_STATS = [
  { value: '240+', label: 'Curated Pieces' },
  { value: '12', label: 'Design Studios' },
  { value: 'Free', label: 'Delivery over €500' },
  { value: 'Lifetime', label: 'Repair Service' },
];

export const BANNER_CARDS = [
  {
    eyebrow: 'Seating',
    heading: ['Sculptural Room', 'Seating'],
    href: '/categories/seating',
    image: 'banner-card__img_1.png',
    imageAlt: 'Sculptural armchair with warm bouclé upholstery',
  },
  {
    eyebrow: 'Lighting',
    heading: ['Objects Of', 'Light'],
    href: '/categories/lighting',
    image: 'banner-card__img_2.png',
    imageAlt: 'Hand-blown glass pendant lamp in warm light',
  },
  {
    eyebrow: 'Bedroom',
    heading: ['A Room for', 'Rest'],
    href: '/categories/bedroom',
    image: 'banner-card__img_3.png',
    imageAlt: 'Calm minimal bedroom with natural linen bedding',
  },
];

/**
 * The two portrait cards beside the category list. Counts are NOT stored —
 * the source hard-coded "48" and "32" beside a catalogue that has 8 and 5, and
 * index.astro reads the real numbers from `categoriesWithCounts()`.
 */
export const CATEGORY_PHOTOS = [
  { slug: 'seating', displayName: 'Seating', image: 'cat-photo__img_2.png', imageAlt: 'Warm sculptural sofa in natural light' },
  { slug: 'tables', displayName: 'Surfaces', image: 'cat-photo__img_1.png', imageAlt: 'Round walnut dining table with chairs' },
];

export const ROOM_STUDY = {
  label: 'Inside the Room',
  badge: 'Room Study No. 04',
  sectionNum: '04 / Inside the Room',
  heading: ['A Softer Approach to', 'Modern Dining'],
  body: 'A linen-toned palette, hand-thrown ceramics, and a long oak table designed to slow down a meal. Each piece was chosen to earn its place.',
  image: 'room-study__media.png',
  imageAlt: 'Styled living room with warm light, a bouclé sofa, accent chair, and oak coffee table',
  /**
   * The three shoppable thumbnails. These reference real catalog slugs so the
   * prices come from the catalog — the source hard-coded "€ 2,640" and
   * "€ 580 each" for products that existed nowhere else in the theme.
   */
  items: [
    { slug: 'faro-dining', thumb: 'room-study__thumb_1.png' },
    { slug: 'noma-chair', thumb: 'room-study__thumb_2.png', suffix: 'each' },
    { slug: 'lune-pendant', thumb: 'room-study__thumb_3.png' },
  ],
  /** The source pointed this at `rooms.html`; the port's equivalent route. */
  cta: { label: 'Shop the Room', href: '/collections/rooms' },
};

export const FEATURE_STORY = {
  label: 'Material Focus',
  heading: ['The Return Of', 'Tactile Materials'],
  body: 'After years of surfaces stripped smooth, something is shifting. The rooms people linger in now are built around texture: raw linen, hand-planed oak, unpolished stone. We spoke to three studios about why the material matters more than the finish.',
  cta: { label: 'Read the full story', href: '/journal/tactile-materials' },
  caption: 'Left: The Maret Sofa in undyed Merino bouclé. Right: Studio process, linen upholstery samples.',
  images: {
    tall: 'fs-img-tall.png',
    square: ['fs-img-sq-1.png', 'fs-img-sq-2.png'],
  },
};

export const FLASH_SALE = {
  headline: 'Up to 40% Off',
  panelHeading: 'Grab the last pieces',
  /**
   * Deadline for the countdown.
   *
   * The source hard-coded 2026-06-30 into its script and, once that passed,
   * displayed 00:00:00:00 under a live "Up to 40% Off" headline. It is one
   * value in one place now, and countdown.ts hides the timer rather than
   * showing zeros when it elapses — so a stale date degrades quietly.
   */
  endsAt: '2026-12-31T23:59:59',
  /** Backdrops for the slider; one per slide. */
  images: ['flash-sale-hero-1.png', 'flash-sale-hero-2.png', 'flash-sale-hero-3.png'],
  imageAlt: 'Warm editorial interior with natural light and curated furniture',
};

export const QUOTE = {
  before:
    'A room should feel like it was assembled over time, not delivered in one afternoon. The best interiors carry the',
  accent: 'evidence of a life',
  after: 'being lived thoughtfully.',
  attribution: 'Else Brandt — Interior Architect, Studio Rind',
};

export const NEWSLETTER = {
  heading: 'Subscribe and get 10% off',
  sub: 'Subscribe to our newsletter and receive an exclusive discount on your first order, plus monthly curated edits and early access to new collections.',
  note: 'No curation fatigue. Unsubscribe whenever.',
  image: 'newsletter-media.png',
  imageAlt: 'A warm interior with natural light and considered furniture',
};
