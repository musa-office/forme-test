/**
 * Content for /about, lifted out of the source markup.
 *
 * The page is editorial rather than catalog-driven, so this is plain data
 * rather than a content collection — there is exactly one about page and none
 * of it is authored in Markdown.
 *
 * Image values are filenames as stored in src/assets/images; see
 * docs/ASSETS.md for what was renamed and what was pulled off Unsplash.
 */

export interface JourneyEntry {
  year: string;
  title: string;
  text: string;
  image: string;
  imageAlt: string;
  /** Two headline numbers shown beneath the copy. */
  facts: Array<{ value: string; label: string }>;
}

export const JOURNEY: JourneyEntry[] = [
  {
    year: '2019',
    title: 'A single atelier, twelve pieces',
    text: 'Forme launched from one rented atelier in Copenhagen with twelve carefully chosen pieces and a manifesto pinned to the wall. It was less a shop than a point of view — choose less, and choose better.',
    image: 'journey__media_1.png',
    imageAlt: 'The first Forme atelier in Copenhagen',
    facts: [
      { value: '12', label: 'Founding pieces' },
      { value: '1', label: 'Copenhagen atelier' },
    ],
  },
  {
    year: '2021',
    title: 'Organised around how you live',
    text: 'We reorganised the entire studio around how people actually live — by room and by ritual — and published our first seasonal Journal on the interiors, makers, and materials we love.',
    image: 'journey__media_2.png',
    imageAlt: 'A styled Forme interior room',
    facts: [
      { value: '4', label: 'Room studies' },
      { value: 'No. 1', label: 'Journal issue' },
    ],
  },
  {
    year: '2023',
    title: 'Traceable materials, guaranteed',
    text: 'Every piece in the edit moved to traceable, responsibly sourced materials and a five-year guarantee, backed by an in-house care & repair programme that keeps objects in use, not in landfill.',
    image: 'journey__media_3.png',
    imageAlt: 'Natural materials in daylight',
    facts: [
      { value: '5yr', label: 'Guarantee' },
      { value: '100%', label: 'Traceable timber' },
    ],
  },
  {
    year: '2025',
    title: 'A studio without borders',
    text: "Now shipping to 28 countries and working with more than 40 ateliers, the edit still answers to the same question it started with — would we live with this ourselves? If the answer isn't yes, it doesn't ship.",
    image: 'journey__media_4.png',
    imageAlt: 'A contemporary Forme interior',
    facts: [
      { value: '28', label: 'Countries shipped' },
      { value: '40+', label: 'Partner ateliers' },
    ],
  },
];

export interface TeamMember {
  /** Stable key linking a name to its portrait. */
  id: string;
  name: string;
  role: string;
  image: string;
}

export const TEAM: TeamMember[] = [
  { id: 'elin', name: 'Elin Halvorsen', role: 'Founder & Creative Director', image: 'people__photo_1.png' },
  { id: 'mateo', name: 'Mateo Rossi', role: 'Head of Curation', image: 'people__photo_2.png' },
  { id: 'sofia', name: 'Sofia Lindqvist', role: 'Interiors Editor', image: 'people__photo_3.png' },
  { id: 'daniel', name: 'Daniel Okonkwo', role: 'Maker Relations', image: 'people__photo_4.png' },
];

/** The three principles under the stats statement. `icon` keys into Icon.astro. */
export const PRINCIPLES = [
  {
    icon: 'ethical',
    title: 'Ethically Made',
    text: 'Built in small workshops that pay fairly and keep working hours humane.',
  },
  {
    icon: 'leaf',
    title: 'Sustainable Materials',
    text: 'Solid oak, full-grain leather and wool responsibly sourced and traceable.',
  },
  {
    icon: 'circular',
    title: 'Circular Design',
    text: 'Made to be lived with, repaired, and one day returned to nature.',
  },
] as const;

export interface OffsetRow {
  tag: string;
  /** e.g. "01 / Material" */
  number: string;
  /** Split so the italic half can be emphasised, as in the source. */
  title: string;
  titleEm: string;
  text: string;
  bullets: string[];
  link: { label: string; href: string };
  image: string;
  imageAlt: string;
  /** Media on the right instead of the left. */
  reversed?: boolean;
}

export const OFFSET_ROWS: OffsetRow[] = [
  {
    tag: 'Material Focus',
    number: '01 / Material',
    title: 'Reclaimed, &',
    titleEm: 'honest by default',
    text: 'Each piece begins with the material, not the marketing. We favour solid oak, full-grain leather, stone, and wool — and wherever we can, reclaimed timber that would otherwise go to waste. Nothing hides behind a finish; everything is meant to age in the open.',
    bullets: [
      'Solid, traceable timber — never veneer over particle board',
      'Reclaimed and FSC-certified sources on every wooden piece',
      'Natural fibres and finishes chosen to patina, not peel',
    ],
    link: { label: 'Explore our materials', href: '/collections/materials' },
    image: 'about-materials-closeup.jpg',
    imageAlt: 'Close-up of natural timber and textile materials',
  },
  {
    tag: 'The Makers',
    number: '02 / Community',
    title: 'Our community',
    titleEm: '& makers',
    text: "We don't manufacture — we collaborate. Forme works with a small circle of family-run workshops and independent designers who have spent decades perfecting a single craft. Every piece carries the signature of the people who shaped it, and a fair share of its value goes back to them.",
    bullets: [
      'Jutland joinery from a third-generation Danish workshop',
      'Upholstery tailored by a single maker, start to finish',
      'Stone & metal forged by Italian ateliers we know by name',
    ],
    link: { label: 'Meet our ateliers', href: '/journal' },
    image: 'about-maker-bench.jpg',
    imageAlt: 'A maker working at a joinery bench',
    reversed: true,
  },
];

export const COMMITMENTS = [
  'FSC-certified and traceable timber on every wooden piece',
  'Plastic-free packaging, shipped flat to lower its footprint',
  'A repair-first programme that keeps pieces out of landfill',
  'Fair, audited workshops behind every name in the edit',
];

export interface PracticeCard {
  tag: string;
  title: string;
  text: string;
  href: string;
  image: string;
  imageAlt: string;
}

export const PRACTICE_CARDS: PracticeCard[] = [
  {
    tag: 'Material',
    title: 'Our reclaimed timber',
    text: 'How we trace, rescue, and refinish solid wood so every grain has a history worth keeping.',
    href: '/collections/materials',
    image: 'pcard__overlay_1.png',
    imageAlt: 'Reclaimed timber detail',
  },
  {
    tag: 'Care',
    title: 'Repair, never replace',
    text: 'Inside the care & repair programme that keeps Forme pieces in use for decades, not seasons.',
    href: '/care',
    image: 'pcard__overlay_2.png',
    imageAlt: 'A repaired, well-loved interior',
  },
  {
    tag: 'Makers',
    title: 'A day at the atelier',
    text: 'Behind the bench with the workshops that shape the pieces in the edit, one at a time.',
    href: '/journal',
    image: 'pcard__overlay_2-1.png',
    imageAlt: "A maker's workshop",
  },
];

export const PRESS_LOGOS = ['Dwell', 'Kinfolk', 'Cereal', 'Architectural Digest', 'Monocle'];

export const FOUNDER_QUOTE = {
  text: "We're not trying to fill your home. We're trying to make sure that what's already in it is",
  textEm: 'worth keeping',
  textAfter: '— long after the season that made it new.',
  name: 'Elin Halvorsen',
  role: 'Founder, Forme',
  image: 'about-quote-avatar.jpg',
};

export const STATS_STATEMENT =
  'A considered edit of furniture and objects, made to be lived with, repaired, and quietly relied on for years to come.';
