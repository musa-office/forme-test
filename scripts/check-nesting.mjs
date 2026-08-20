/**
 * Finds elements that carry the same class as one of their own descendants.
 *
 * That is almost always a wrapper accidentally given a child's class, and it
 * is a nasty failure because the markup reads correctly: the About page's
 * journey panels were wrapped in a second `.journey__panel`, which is
 * `display: none`, so the whole section rendered as a bare row of tabs. The
 * cart had the same shape — items nested inside `.cart-cols`, the four-column
 * header row, which squeezed every line into a 104px column.
 *
 * Neither showed up in the class checker (the names are all defined), the link
 * crawler (nothing 404s) or the mobile audit (no overflow). Only the eye — or
 * this.
 *
 *   node scripts/check-nesting.mjs http://127.0.0.1:4321
 */
import { chromium } from 'playwright';
import { readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const base = (process.argv[2] ?? 'http://127.0.0.1:4321').replace(/\/$/, '');

import { existsSync } from 'node:fs';

/**
 * Both `dist/client` (Cloudflare, Node, Vercel) and `dist` (Netlify) are valid
 * build layouts, and a crash reading a missing directory is a poor way to say
 * "you built for a different adapter last".
 */
function buildRoot() {
  for (const dir of ['dist/client', 'dist']) {
    if (existsSync(`${dir}/index.html`)) return dir;
  }
  console.error('No build found. Run `npm run build` first.');
  process.exit(1);
}

const ROOT = buildRoot();

function routes(dir = ROOT) {
  const found = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) found.push(...routes(full));
    else if (entry === 'index.html') {
      const path = '/' + relative(ROOT, dir).split(sep).join('/');
      found.push(path === '/.' ? '/' : path.replace(/\/$/, '') + '/');
    }
  }
  return [...new Set(found)].sort();
}

const browser = await chromium.launch();
const page = await (await browser.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
const findings = [];

for (const path of routes()) {
  try {
    await page.goto(base + path, { waitUntil: 'domcontentloaded', timeout: 20000 });
  } catch {
    continue;
  }
  const hits = await page.evaluate(() =>
    [
      ...new Set(
        [...document.querySelectorAll('[class]')].flatMap((el) =>
          [...el.classList].filter(
            // BEM-ish names only: utility classes legitimately nest.
            (c) => (c.includes('__') || c.includes('--')) && el.querySelector(`.${CSS.escape(c)}`),
          ),
        ),
      ),
    ],
  );
  for (const cls of hits) findings.push({ path, cls });
}

await browser.close();

if (findings.length === 0) {
  console.log('\nNo element carries the same class as one of its descendants.');
  process.exit(0);
}

console.log(`\nNESTED DUPLICATE CLASSES (${findings.length}):`);
for (const f of findings) console.log(`  ${f.cls.padEnd(30)} ${f.path}`);
process.exit(1);
