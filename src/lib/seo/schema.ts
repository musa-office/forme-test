import { SITE, SOCIAL_LINKS } from '@/config/site';
import { getImageUrl } from '@/lib/assets';
import { toMajor } from '@/lib/money';
import { CURRENCY } from '@/lib/money';
import type { ThemeProduct } from '@/lib/catalog/types';
import type { Faq } from '@/data/faqs';

/**
 * JSON-LD builders.
 *
 * Search engines will not show prices, availability or review stars for a
 * product they cannot parse, and a furniture shop's whole search presence is
 * those rich results. The source theme had no structured data of any kind.
 *
 * Everything here is derived from the same catalog the page renders, so the
 * markup and the metadata cannot disagree — which is the failure Google
 * penalises hardest.
 *
 * Prices go out in MAJOR units: schema.org wants "1480.00", not the integer
 * minor units the rest of the theme carries. That conversion happens here and
 * nowhere else.
 */

interface Breadcrumb {
  label: string;
  href?: string;
}

/**
 * Structured data must carry absolute URLs — a relative one is silently
 * dropped by every consumer. `Astro.site` is the configured origin and is
 * always available at build time; callers pass it through.
 */
function absolute(path: string, site: URL | undefined): string {
  return new URL(path, site ?? 'https://forme.com').href;
}

export function organizationSchema(site?: URL): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE.name,
    url: absolute('/', site),
    logo: absolute('/favicon.png', site),
    description: SITE.description,
    sameAs: SOCIAL_LINKS.map((social) => social.href),
  };
}

export function websiteSchema(site?: URL): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: SITE.name,
    url: absolute('/', site),
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: absolute('/search?q={search_term_string}', site) },
      'query-input': 'required name=search_term_string',
    },
  };
}

export function breadcrumbSchema(trail: Breadcrumb[], site?: URL): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: trail.map((crumb, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: crumb.label,
      // The last crumb is the current page and has no href — schema.org allows
      // omitting `item` there, and inventing a self-link is worse than leaving
      // it out.
      ...(crumb.href ? { item: absolute(crumb.href, site) } : {}),
    })),
  };
}

export function productSchema(product: ThemeProduct, site?: URL): Record<string, unknown> {
  const url = absolute(`/products/${product.slug}`, site);

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.tagline ?? product.description.slice(0, 300),
    sku: product.slug,
    category: product.category,
    // Resolved through the asset map, not string-concatenated: images are
    // content-hashed at build, so `/_astro/${filename}` would 404 for every
    // one of them — and a Product with unreachable images gets no rich result.
    image: product.images
      .map((image) => getImageUrl(image.src))
      .filter(Boolean)
      .map((src) => absolute(src, site)),
    brand: { '@type': 'Brand', name: SITE.name },

    offers: {
      '@type': 'Offer',
      url,
      priceCurrency: CURRENCY,
      price: toMajor(product.price).toFixed(2),
      availability: product.available
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      // Made-to-order stock: a lead time is more honest than a delivery date
      // this theme cannot know.
      ...(product.leadTime ? { deliveryLeadTime: product.leadTime } : {}),
    },

    // No `aggregateRating` and no `review`. The theme ships no review system,
    // and inventing ratings in structured data is the exact thing that gets a
    // site's rich results turned off.
  };
}

export function faqSchema(faqs: Faq[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: { '@type': 'Answer', text: faq.answer },
    })),
  };
}

export function articleSchema(
  article: { title: string; description: string; date: Date; author?: string; image?: string; slug: string },
  site?: URL,
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: article.description,
    datePublished: article.date.toISOString(),
    author: { '@type': article.author ? 'Person' : 'Organization', name: article.author ?? SITE.name },
    publisher: { '@type': 'Organization', name: SITE.name, logo: absolute('/favicon.png', site) },
    mainEntityOfPage: absolute(`/journal/${article.slug}`, site),
  };
}

export function itemListSchema(
  products: ThemeProduct[],
  options: { name: string; site?: URL },
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: options.name,
    numberOfItems: products.length,
    itemListElement: products.map((product, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      url: absolute(`/products/${product.slug}`, options.site),
      name: product.name,
    })),
  };
}
