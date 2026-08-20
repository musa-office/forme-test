import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
// Not `z` from 'astro:content' — that re-export is deprecated. Astro bundles
// zod, so this resolves without adding a dependency.
import { z } from 'astro/zod';

/**
 * Content collections.
 *
 * `journal` is defined here in M4; the `products` collection joins it in M5.
 * Both use the glob loader against src/content so a buyer edits Markdown
 * rather than TypeScript.
 *
 * The source theme had no journal pages at all — every page linked to
 * `journal/*.html` files that did not exist. These posts are new, written from
 * the article cards on the homepage, which carried the only journal content
 * the theme ever had (category, date, title and excerpt for three pieces).
 */
const journal = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/journal' }),
  schema: z.object({
    title: z.string(),
    /** Shown above the title, e.g. "Room Study". */
    category: z.string(),
    /** Card and index sort key. Coerced so front matter can be plain YYYY-MM-DD. */
    date: z.coerce.date(),
    excerpt: z.string(),
    /** Filename in src/assets/images — resolved via src/lib/assets.ts. */
    image: z.string(),
    imageAlt: z.string(),
    /** Rough minutes; shown on the post page. */
    readingTime: z.number().optional(),
    author: z.string().default('Forme Studio'),
    draft: z.boolean().default(false),
  }),
});

/**
 * Products.
 *
 * Prices are authored in MAJOR units (1480 means €1,480) because that is what
 * a shop owner types off an invoice. `theme-adapter.ts` converts to the
 * integer minor units everything downstream uses — the conversion happens once,
 * at the boundary, rather than being re-derived per surface as the source did.
 *
 * The 19 products are the union of every product the source theme mentioned
 * across its seven files. See docs/CATALOG.md for the collisions that had to
 * be resolved to get here.
 */
const swatch = z.object({
  value: z.string(),
  label: z.string(),
  hex: z.string().regex(/^#[0-9a-fA-F]{3,8}$/, 'must be a hex colour'),
  available: z.boolean().default(true),
});

const pill = z.object({
  value: z.string(),
  label: z.string(),
  available: z.boolean().default(true),
});

const products = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/products' }),
  schema: z
    .object({
      name: z.string(),
      tagline: z.string().optional(),
      category: z.enum(['seating', 'tables', 'bedroom', 'lighting', 'outdoor']),
      collections: z.array(z.string()).default([]),

      /** Major units, e.g. 1480 for €1,480. */
      price: z.number().positive(),
      /** Was-price for a sale. Must exceed `price`; checked below. */
      compareAtPrice: z.number().positive().optional(),

      images: z
        .array(z.object({ src: z.string(), alt: z.string() }))
        .min(1, 'a product needs at least one image'),

      options: z
        .array(
          z.object({
            name: z.string(),
            kind: z.enum(['swatch', 'pill']),
            values: z.array(z.union([swatch, pill])).min(1),
          }),
        )
        .default([]),

      specs: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
      dimensions: z
        .array(z.object({ label: z.string(), value: z.number(), unit: z.string().default('cm') }))
        .default([]),

      available: z.boolean().default(true),
      leadTime: z.string().optional(),
      badge: z.enum(['Sale', 'New', "Editor's Pick"]).optional(),
      /** Lower sorts first on the shop grid; ties fall back to name. */
      order: z.number().default(100),
      draft: z.boolean().default(false),
    })
    // A compare-at price below the sale price would render a negative discount.
    // Catching it here fails the build instead of shipping "-12% off".
    .refine((p) => p.compareAtPrice === undefined || p.compareAtPrice > p.price, {
      message: 'compareAtPrice must be greater than price',
      path: ['compareAtPrice'],
    }),
});

/**
 * Flat content pages — delivery, care, trade, privacy, terms, cookies.
 *
 * The source theme linked to all of these from the footer of every page and
 * shipped none of them. They are real routes now, written as Markdown a buyer
 * edits rather than templates they have to build.
 *
 * `placeholder: true` marks copy the buyer is expected to replace before
 * selling anything. The page renders a visible notice while it is set, so a
 * draft privacy policy cannot quietly go live pretending to be a real one.
 */
const pages = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/pages' }),
  schema: z.object({
    title: z.string(),
    /** Small label above the title. */
    eyebrow: z.string().optional(),
    lead: z.string().optional(),
    placeholder: z.boolean().default(false),
    order: z.number().default(100),
    draft: z.boolean().default(false),
  }),
});

export const collections = { journal, products, pages };
