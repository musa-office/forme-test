/**
 * Loads pages in a real browser and reports console errors, failed requests,
 * and structural accessibility problems.
 *
 * `check-links.mjs` proves every URL resolves; this proves the pages actually
 * work once loaded. The two find different things — this one caught a tablist
 * of four unlabelled gallery thumbnails and a cart thumbnail that 404'd from a
 * relative path, neither of which `astro check`, `astro build` or the link
 * crawler can see.
 *
 *   node scripts/audit-pages.mjs http://127.0.0.1:4321
 *   node scripts/audit-pages.mjs http://127.0.0.1:4321 / /shop /cart
 *
 * With no paths given it audits a representative set. Exits non-zero on any
 * finding, so it can gate a release.
 *
 * Requires `npm i -D playwright && npx playwright install chromium`.
 */
import { chromium } from 'playwright';

const base = (process.argv[2] ?? 'http://127.0.0.1:4321').replace(/\/$/, '');

const DEFAULT_PATHS = [
  '/',
  '/shop',
  '/products/noma-lounge-chair',
  '/cart',
  '/checkout',
  '/wishlist',
  '/about',
  '/contact',
  '/journal',
  '/journal/quiet-contrast',
  '/categories/seating',
  '/collections/materials',
  '/delivery',
  '/privacy',
  '/order-confirmation',
];

const paths = process.argv.length > 3 ? process.argv.slice(3) : DEFAULT_PATHS;

/** Paths whose non-200 status is the correct answer. */
const EXPECTED_404 = new Set(['/404']);

const browser = await chromium.launch();
const page = await browser.newPage();
const report = [];

for (const path of paths) {
  const errors = [];
  const failed = [];

  const onConsole = (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 140));
  };
  const onFailed = (req) => failed.push(`${req.url().replace(base, '')} (${req.failure()?.errorText})`);
  const onResponse = (res) => {
    if (res.status() >= 400 && !EXPECTED_404.has(path)) {
      failed.push(`${res.url().replace(base, '')} → ${res.status()}`);
    }
  };

  page.on('console', onConsole);
  page.on('requestfailed', onFailed);
  page.on('response', onResponse);

  await page.goto(base + path, { waitUntil: 'networkidle' }).catch((e) => errors.push(`nav: ${e.message}`));
  // Client-hydrated surfaces (cart, wishlist) fill in after load.
  await page.waitForTimeout(400);

  const checks = await page.evaluate(() => {
    const visible = (el) => el.offsetParent !== null || getComputedStyle(el).position === 'fixed';
    // An element inside an aria-hidden subtree is not in the accessibility
    // tree, so it cannot need a name. Product cards deliberately wrap their
    // image in an aria-hidden link for pointer users, with the real named link
    // on the title.
    const exposed = (el) => !el.closest('[aria-hidden="true"]');
    const named = (el) =>
      el.textContent.trim() ||
      el.getAttribute('aria-label') ||
      el.getAttribute('aria-labelledby') ||
      el.getAttribute('title');

    return {
      title: document.title,
      h1: document.querySelectorAll('h1').length,
      // A missing alt is a failure; alt="" is a valid decorative marker.
      imgsNoAlt: [...document.querySelectorAll('img')].filter((i) => !i.hasAttribute('alt')).length,
      // Hidden controls are exempt: they are not in the a11y tree.
      btnsUnnamed: [...document.querySelectorAll('button')].filter((b) => visible(b) && exposed(b) && !named(b)).length,
      linksUnnamed: [...document.querySelectorAll('a[href]')].filter((a) => visible(a) && exposed(a) && !named(a)).length,
      // Every input needs a label. Three forms count: an explicit
      // `label[for]`, an ancestor <label> wrapping the control (implicit —
      // which is how the delivery radios are marked up), or an aria-* name.
      inputsUnlabelled: [...document.querySelectorAll('input, select, textarea')].filter((el) => {
        if (el.type === 'hidden' || !visible(el) || !exposed(el)) return false;
        if (el.getAttribute('aria-label') || el.getAttribute('aria-labelledby')) return false;
        if (el.closest('label')) return false;
        return !(el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`));
      }).length,
      hasMain: Boolean(document.querySelector('main')),
      langSet: Boolean(document.documentElement.lang),
    };
  });

  page.off('console', onConsole);
  page.off('requestfailed', onFailed);
  page.off('response', onResponse);

  report.push({ path, errors, failed, ...checks });
}

await browser.close();

const header = 'PATH                            H1  IMG  BTN  LNK  INP  ERR  REQ';
console.log(header);
console.log('-'.repeat(header.length));

let findings = 0;
for (const r of report) {
  const bad =
    r.errors.length ||
    r.failed.length ||
    r.h1 !== 1 ||
    r.imgsNoAlt ||
    r.btnsUnnamed ||
    r.linksUnnamed ||
    r.inputsUnlabelled ||
    !r.hasMain ||
    !r.langSet;
  if (bad) findings += 1;

  const n = (v) => String(v).padEnd(4);
  console.log(
    `${r.path.padEnd(31)} ${n(r.h1)} ${n(r.imgsNoAlt)} ${n(r.btnsUnnamed)} ${n(r.linksUnnamed)} ${n(r.inputsUnlabelled)} ${n(r.errors.length)} ${r.failed.length}`,
  );
  if (!r.hasMain) console.log('     no <main> landmark');
  if (!r.langSet) console.log('     <html> has no lang attribute');
  for (const e of r.errors) console.log(`     console: ${e}`);
  for (const f of r.failed) console.log(`     request: ${f}`);
}

console.log(`\n${report.length} pages audited, ${findings} with findings.`);
process.exit(findings === 0 ? 0 : 1);
