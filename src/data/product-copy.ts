import type { IconName } from '@/components/ui/Icon.astro';

/**
 * Shop-wide copy shown on every product page.
 *
 * These blocks were hard-coded into frome-product-detail.html, which meant
 * they described the Noma Lounge Chair specifically ("Each chair is crafted
 * to your specification") while being the only version any product would ever
 * have shown. They are policy statements that apply to the whole catalogue, so
 * they live here — one edit changes every product page.
 *
 * Genuinely per-product facts (frame, upholstery, dimensions, lead time) stay
 * in each product's front matter.
 */

export interface DeliveryTerm {
  icon: IconName;
  title: string;
  subtitle: string;
  body: string;
}

export const DELIVERY_TERMS: DeliveryTerm[] = [
  {
    icon: 'cart',
    title: 'Free Delivery',
    subtitle: 'On orders over €2,000',
    body: 'White-glove delivery included. Our team will contact you to schedule a delivery window. Assembly available on request at no extra charge.',
  },
  {
    icon: 'arrow-left',
    title: '30-Day Returns',
    subtitle: 'Made-to-order exclusions apply',
    body: 'We stand behind every piece. If your order arrives damaged or differs from what was agreed, contact us within 30 days for a full resolution. Made-to-order pieces are non-returnable unless faulty.',
  },
  {
    icon: 'check',
    title: '5-Year Guarantee',
    subtitle: 'Frame and joinery',
    body: 'Every frame and joint is guaranteed for five years against manufacturing defects. Our care & repair programme handles everything after that, so a piece can be fixed rather than replaced.',
  },
];

export interface TrustItem {
  icon: IconName;
  title: string;
  text: string;
}

export const TRUST_ITEMS: TrustItem[] = [
  {
    icon: 'check',
    title: 'Made to Order',
    text: 'Each piece is crafted to your specification. Lead time 4–6 weeks from order confirmation.',
  },
  {
    icon: 'leaf',
    title: 'Sustainably Sourced',
    text: 'FSC-certified European oak, naturally tanned leather. No shortcuts in the supply chain.',
  },
  {
    icon: 'circular',
    title: '5-Year Guarantee',
    text: 'Frame and joinery guaranteed for five years, backed by our care & repair programme.',
  },
];

/**
 * Materials and Care tabs. The source wrote these for the Noma specifically;
 * they are generalised here to statements that hold for the whole edit, since
 * every product page renders them.
 */
export const MATERIAL_NOTES = [
  'FSC-certified European white oak, kiln-dried to 8% moisture content to prevent warping',
  'Full-grain saddle leather, naturally tanned over 14 weeks using traditional bark-tanning',
  'Cushion cores: 40 kg/m³ cold-cure foam, wrapped in a 400 g feather-down topper',
  'Webbing base: interlaced elastic webbing, rated for 200,000+ flexion cycles',
  'Joinery: hand-cut mortise and tenon, reinforced with brass draw-bore pins',
  'Finish: hand-rubbed Osmo Polyx hardwax oil, matte',
];

export const CARE_NOTES = [
  'Wipe leather with a lightly dampened cloth. Avoid harsh detergents or solvents',
  'Condition leather once or twice per year with a natural wax or beeswax conditioner',
  'Avoid prolonged direct sunlight — leather develops a natural patina, but UV may darken it unevenly',
  'Clean timber with a dry or very lightly dampened cloth, always wiping along the grain',
  'Re-apply Osmo Polyx oil every 3–5 years to maintain the surface protection',
  'Cushion covers are not removable. Professional cleaning only for deep stains',
];
