/**
 * Hero photography for the collection and category pages.
 *
 * `/shop` always had a full-bleed scene behind its title; the collection and
 * category pages reused the same `.shop-hero` block but rendered no image, so
 * they showed a flat charcoal panel instead.
 *
 * The treatment does the legibility work: `.shop-hero` is charcoal-green,
 * `.shop-hero__img` sits over it at `opacity: 0.45`, and a bottom gradient
 * darkens the text area further. Any reasonably exposed interior shot reads
 * correctly — there is no need to hand-pick dark images.
 *
 * One map so a buyer swapping photography edits a single file.
 */

export interface HeroImage {
  src: string;
  alt: string;
}

/** Shown when a slug has no entry — a new collection still gets a hero. */
export const HERO_FALLBACK: HeroImage = {
  src: 'room-study__media.png',
  alt: 'A styled interior with warm light and layered textures',
};

export const COLLECTION_HEROES: Record<string, HeroImage> = {
  'editors-picks': {
    src: 'room-study__sub-img_2.png',
    alt: 'A living room with a deep green sofa, mustard armchairs and a marble table',
  },
  'flash-sale': {
    src: 'flash-sale-hero-1.png',
    alt: 'A warm interior lit by afternoon light',
  },
  new: {
    src: 'room-study__sub-img_1.png',
    alt: 'A teal armchair beside a small round table and a bright window',
  },
  'the-edit': {
    src: 'room-study__main-img.png',
    alt: 'An open living space with a mustard sofa, slatted wood wall and nesting tables',
  },
  materials: {
    src: 'about-materials-closeup.jpg',
    alt: 'Close-up of natural timber and woven textile',
  },
  rooms: {
    src: 'room-study__media.png',
    alt: 'A styled living room with a linen sofa, oak table and layered rug',
  },
};

export const CATEGORY_HEROES: Record<string, HeroImage> = {
  seating: {
    src: 'banner-card__img_3.png',
    alt: 'A teal velvet armchair beside a tripod floor lamp',
  },
  tables: {
    src: 'banner-card__img_2.png',
    alt: 'A round dining table with velvet chairs under a cluster pendant',
  },
  lighting: {
    src: 'cat-photo__img_1.png',
    alt: 'A pendant light over a round oak dining table',
  },
  // No bedroom interior exists in the photography — see docs/ASSETS.md. This is
  // a calm living-room scene standing in, not a bedroom.
  bedroom: {
    src: 'banner-card__img_1.png',
    alt: 'A dark sofa and low oak table in soft evening light',
  },
};
