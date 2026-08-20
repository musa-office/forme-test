/**
 * Crawls a running server and reports every internal link that does not
 * resolve, plus anything a page references that 404s.
 *
 * Written because the source theme's links were almost entirely fictional —
 * every page linked to `index.html`, `product.html?id=…`, `journal/*.html` and
 * a dozen other files that did not exist. The port replaced them with real
 * routes, and this is what keeps them real.
 *
 *   node scripts/check-links.mjs http://127.0.0.1:4321
 *
 * Exits non-zero if anything is broken, so it can gate a release.
 */

const base = (process.argv[2] ?? 'http://127.0.0.1:4321').replace(/\/$/, '');

/** Routes that are expected to 404 or error when visited bare. */
const EXPECTED_NON_200 = new Set(['/api/checkout/session', '/api/webhooks/stripe']);

const seen = new Set();
const queue = ['/'];
const problems = [];
const assetProblems = [];
const externalLinks = new Set();

const isInternal = (href) =>
  href.startsWith('/') && !href.startsWith('//') && !href.startsWith('/_astro/');

function extractLinks(html) {
  const links = new Set();
  for (const match of html.matchAll(/href="([^"#?]+)/g)) links.add(match[1]);
  return [...links];
}

function extractAssets(html) {
  const assets = new Set();
  for (const match of html.matchAll(/(?:src|href)="(\/_astro\/[^"]+|\/[^"/][^"]*\.(?:png|jpg|jpeg|webp|avif|svg|ico|woff2?|json))"/g)) {
    assets.add(match[1]);
  }
  return [...assets];
}

async function head(url) {
  try {
    const response = await fetch(url, { method: 'HEAD', redirect: 'manual' });
    return response.status;
  } catch {
    return 0;
  }
}

console.log(`Crawling ${base}\n`);

while (queue.length > 0) {
  const path = queue.shift();
  if (seen.has(path)) continue;
  seen.add(path);

  let response;
  try {
    response = await fetch(base + path, { redirect: 'manual' });
  } catch (error) {
    problems.push([path, `fetch failed: ${error.message}`]);
    continue;
  }

  if (response.status !== 200 && !EXPECTED_NON_200.has(path)) {
    problems.push([path, `HTTP ${response.status}`]);
    continue;
  }

  const type = response.headers.get('content-type') ?? '';
  if (!type.includes('text/html')) continue;

  const html = await response.text();

  for (const href of extractLinks(html)) {
    if (!isInternal(href)) {
      if (/^https?:\/\//.test(href)) externalLinks.add(href);
      continue;
    }
    const normalised = href.length > 1 ? href.replace(/\/$/, '') : href;
    if (!seen.has(normalised)) queue.push(normalised);
  }

  // Assets are checked once each, not per page that references them.
  for (const asset of extractAssets(html)) {
    if (seen.has(asset)) continue;
    seen.add(asset);
    const status = await head(base + asset);
    if (status !== 200) assetProblems.push([asset, `HTTP ${status}`, path]);
  }
}

const pages = [...seen].filter((p) => !p.startsWith('/_astro/') && !/\.\w+$/.test(p));

console.log(`Pages crawled:   ${pages.length}`);
console.log(`Assets checked:  ${seen.size - pages.length}`);
console.log(`External links:  ${externalLinks.size} (not fetched)`);

if (problems.length > 0) {
  console.log(`\nBROKEN ROUTES (${problems.length}):`);
  for (const [path, reason] of problems) console.log(`  ${reason.padEnd(22)} ${path}`);
}

if (assetProblems.length > 0) {
  console.log(`\nBROKEN ASSETS (${assetProblems.length}):`);
  for (const [asset, reason, from] of assetProblems) {
    console.log(`  ${reason.padEnd(22)} ${asset}  (linked from ${from})`);
  }
}

if (problems.length === 0 && assetProblems.length === 0) {
  console.log('\nAll internal links and assets resolve.');
  process.exit(0);
}

process.exit(1);
