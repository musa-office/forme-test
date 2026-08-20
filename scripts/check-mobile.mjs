/**
 * Mobile layout audit.
 *
 * Loads every route at phone width and reports the things that actually break
 * a small screen, measured rather than eyeballed:
 *
 *   - horizontal page overflow, and which element causes it
 *   - text smaller than 12px
 *   - tap targets under 40px
 *   - elements wider than the viewport
 *
 * Horizontal overflow is the one that matters most: it makes the whole page
 * slide sideways, and it is invisible on a desktop browser at any width
 * because the culprit is usually a fixed pixel size that only exceeds the
 * viewport below ~420px.
 *
 *   node scripts/check-mobile.mjs http://127.0.0.1:4430 [width]
 */

import { chromium } from 'playwright';
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const base = (process.argv[2] ?? 'http://127.0.0.1:4321').replace(/\/$/, '');
const width = Number(process.argv[3] ?? 390);
const height = 844;

/** Every prerendered route, from the build output. */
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
      const path = '/' + relative(ROOT, dir).split('\\').join('/');
      found.push(path === '/.' ? '/' : path.replace(/\/$/, '') + '/');
    }
  }
  return [...new Set(found)].sort();
}

const paths = routes();
console.log(`Auditing ${paths.length} routes at ${width}×${height}\n`);

const browser = await chromium.launch();

// Touch emulation only where a touch device actually exists. Forcing
// `isMobile` at a desktop width produces a layout viewport that includes the
// scrollbar gutter, so a `position: fixed; left: 0; right: 0` element measures
// ~12px wider than the viewport and reports an overflow that no real browser
// shows. Verified: the same page is clean at 1440 with `isMobile: false`.
const touch = width <= 900;

const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: 2,
  isMobile: touch,
  hasTouch: touch,
  ...(touch
    ? {
        userAgent:
          'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
      }
    : {}),
});

const findings = [];

for (const path of paths) {
  const page = await context.newPage();
  const consoleErrors = [];
  page.on('console', (msg) => msg.type() === 'error' && consoleErrors.push(msg.text()));

  try {
    await page.goto(base + path, { waitUntil: 'networkidle', timeout: 30000 });

    // Seed the "used the site" state before measuring.
    //
    // An empty browser is the ONE state a real shopper is almost never in, and
    // it hides layout that only exists once storage has something in it — the
    // header's wishlist button appears only when something is saved, so with
    // empty storage the icon row is four wide instead of five and fits. That
    // bug shipped precisely because this audit was measuring the empty case.
    await page.evaluate(() => {
      localStorage.setItem('forme:wishlist', JSON.stringify(['arca-armchair', 'maret-sofa', 'calla-vase', 'nori-chair']));
      localStorage.setItem('forme:compare', JSON.stringify(['arca-armchair', 'maret-sofa']));
      localStorage.setItem(
        'forme:cart',
        JSON.stringify({ version: 1, lines: [{ slug: 'maret-sofa', variantId: 'maret-sofa:linen', quantity: 9, options: { Upholstery: 'Linen' } }] }),
      );
    });
    await page.reload({ waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForTimeout(400);
  } catch {
    findings.push({ path, kind: 'load', detail: 'timed out' });
    await page.close();
    continue;
  }

  const result = await page.evaluate((vw) => {
    const out = { overflow: null, culprits: [], tinyText: [], smallTaps: [] };

    const doc = document.documentElement;
    if (doc.scrollWidth > vw + 1) {
      out.overflow = { scrollWidth: doc.scrollWidth, viewport: vw };

      // Find the elements that actually stick out, ignoring anything a parent
      // is already clipping — those are contained and not the cause.
      const clipped = (el) => {
        let node = el.parentElement;
        while (node && node !== document.body) {
          const overflowX = getComputedStyle(node).overflowX;
          if (overflowX === 'hidden' || overflowX === 'auto' || overflowX === 'scroll') return true;
          node = node.parentElement;
        }
        return false;
      };

      for (const el of document.body.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.right <= vw + 1 && r.left >= -1) continue;
        if (clipped(el)) continue;
        out.culprits.push({
          tag: el.tagName.toLowerCase(),
          cls: (el.className || '').toString().slice(0, 46),
          left: Math.round(r.left),
          right: Math.round(r.right),
          width: Math.round(r.width),
        });
      }
      // Outermost offenders only — a wide child inside a wide parent is one bug.
      out.culprits = out.culprits.slice(0, 6);
    }

    const seen = new Set();
    for (const el of document.body.querySelectorAll('p, span, a, li, td, th, label, button, div')) {
      if (!el.textContent?.trim() || el.children.length > 0) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      const size = parseFloat(cs.fontSize);
      if (size > 0 && size < 12) {
        const key = `${el.tagName}.${el.className}:${size}`;
        if (!seen.has(key)) {
          seen.add(key);
          out.tinyText.push({ cls: (el.className || el.tagName).toString().slice(0, 40), px: size });
        }
      }
    }

    const tapSeen = new Set();
    for (const el of document.body.querySelectorAll('a, button, [role="switch"], [role="checkbox"], input')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      if (getComputedStyle(el).display === 'none') continue;
      const min = Math.min(r.width, r.height);
      if (min < 40) {
        const key = `${el.tagName}.${el.className}`;
        if (!tapSeen.has(key)) {
          tapSeen.add(key);
          out.smallTaps.push({
            cls: (el.className || el.tagName).toString().slice(0, 40),
            size: `${Math.round(r.width)}×${Math.round(r.height)}`,
          });
        }
      }
    }

    return out;
  }, width);

  if (result.overflow) findings.push({ path, kind: 'overflow', detail: result.overflow, culprits: result.culprits });
  if (result.tinyText.length) findings.push({ path, kind: 'tiny-text', detail: result.tinyText.slice(0, 5) });
  if (result.smallTaps.length) findings.push({ path, kind: 'small-tap', detail: result.smallTaps.slice(0, 6) });
  if (consoleErrors.length) findings.push({ path, kind: 'console', detail: consoleErrors.slice(0, 3) });

  await page.close();
}

await browser.close();

/* ── report ──────────────────────────────────────────────────────────── */

const byKind = (kind) => findings.filter((f) => f.kind === kind);

const overflow = byKind('overflow');
console.log(`HORIZONTAL OVERFLOW: ${overflow.length} route(s)`);
for (const f of overflow) {
  console.log(`\n  ${f.path}  (${f.detail.scrollWidth}px in a ${f.detail.viewport}px viewport)`);
  for (const c of f.culprits) {
    console.log(`      <${c.tag} class="${c.cls}">  ${c.width}px wide, spans ${c.left}…${c.right}`);
  }
}

const tiny = byKind('tiny-text');
console.log(`\nTEXT UNDER 12px: ${tiny.length} route(s)`);
for (const f of tiny.slice(0, 6)) {
  console.log(`  ${f.path}`);
  for (const t of f.detail) console.log(`      ${t.px}px  .${t.cls}`);
}

const taps = byKind('small-tap');
console.log(`\nTAP TARGETS UNDER 40px: ${taps.length} route(s)`);
const tapCounts = new Map();
for (const f of taps) for (const t of f.detail) tapCounts.set(`${t.cls} (${t.size})`, (tapCounts.get(`${t.cls} (${t.size})`) ?? 0) + 1);
for (const [what, count] of [...tapCounts].sort((a, b) => b[1] - a[1]).slice(0, 12)) {
  console.log(`  ${String(count).padStart(3)}×  ${what}`);
}

const errors = byKind('console');
console.log(`\nCONSOLE ERRORS: ${errors.length} route(s)`);
for (const f of errors) console.log(`  ${f.path}: ${f.detail[0]?.slice(0, 90)}`);

process.exit(overflow.length > 0 ? 1 : 0);
