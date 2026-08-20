/**
 * Editorial content for /shop — everything on the page that is not a product.
 *
 * Ported from frome-shop_page.html, which hard-coded all of it in markup. Kept
 * as data so a buyer edits one file rather than hunting through a template.
 *
 * Product counts are NOT here: the source printed "147 Pieces" beside a grid of
 * twelve. Those come from the catalog.
 */

export const SHOP_HERO = {
  image: 'shop-hero__img.png',
  imageAlt: 'A considered interior — warm afternoon light on curated Forme pieces',
  titleBefore: 'The ',
  titleAccent: 'Collection',
  /** Shown beside the live piece count. */
  season: 'Spring — Summer 2026',
};

export const SALE_STRIP = {
  label: 'Flash Sale',
  headline: 'Up to 30% off selected seating — ends soon',
  cta: { label: 'Shop Sale', href: '/collections/flash-sale' },
  /**
   * The countdown target. The source hard-coded digits into the markup
   * ("27 : 14 : 38 : 42") that never moved and never expired — a sale that has
   * been ending soon since the theme was written.
   *
   * The behaviour hides the whole strip once this passes, so a buyer who never
   * updates it gets no sale strip rather than a dishonest one.
   */
  endsAt: '2026-12-31T23:59:59',
};

export interface PromoBanner {
  image: string;
  imageAlt: string;
  /** Small kicker over the title, e.g. "Up to 30% Off". */
  kicker: string;
  title: string;
  subtitle: string;
  href: string;
}

export const PROMO_BANNERS: PromoBanner[] = [
  {
    image: 'promo-banner__img_3.png',
    imageAlt: 'Seating sale — up to 30% off',
    kicker: 'Up to 30% Off',
    title: 'Seating Sale',
    subtitle: 'Armchairs, sofas & ottomans',
    href: '/categories/seating',
  },
  {
    image: 'promo-banner__img_2.png',
    imageAlt: 'New tables collection',
    kicker: 'New Arrivals',
    title: 'Tables & Surfaces',
    subtitle: 'Marble, oak & handcrafted stone',
    href: '/categories/tables',
  },
  {
    image: 'promo-banner__img_1.png',
    imageAlt: 'Bedroom collection',
    kicker: '15% Off',
    title: 'Bedroom & Rest',
    subtitle: 'Beds, nightstands & wardrobes',
    href: '/categories/bedroom',
  },
];

export interface TrustItem {
  icon: 'truck' | 'returns' | 'guarantee';
  title: string;
  text: string;
}

/**
 * Shown on /shop and on every product page.
 *
 * The delivery threshold is interpolated from `COMMERCE` rather than written
 * out, so it cannot drift from what the cart actually charges — the source had
 * three different thresholds across its seven files.
 */
export const TRUST_ITEMS: TrustItem[] = [
  {
    icon: 'truck',
    title: 'Free Delivery',
    text: 'White-glove delivery on orders over {threshold}. Scheduled to suit you.',
  },
  {
    icon: 'returns',
    title: '30-Day Returns',
    text: 'Return any item within 30 days — no questions, no hassle.',
  },
  {
    icon: 'guarantee',
    title: '{years}-Year Guarantee',
    text: 'Every piece backed by a {years}-year structural guarantee.',
  },
];
