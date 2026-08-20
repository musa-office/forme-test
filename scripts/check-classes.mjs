/**
 * Reports class names used in markup that no stylesheet defines.
 *
 * Written after the cart page shipped with nine invented class names — the
 * elements rendered unstyled, and nothing failed: no build error, no console
 * warning, no broken link. The layout simply looked wrong, and only in the
 * browser.
 *
 * Matching is on WHOLE class names. An earlier version of this check used a
 * substring test and passed `cart-recommend__head` because the stylesheet
 * contained `cart-recommend__header` — a false pass that hid a real bug, which
 * is a good argument for never using `includes()` on identifiers.
 *
 *   node scripts/check-classes.mjs
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const files = walk('src');
const styleFiles = files.filter((f) => extname(f) === '.css');
const markupFiles = files.filter((f) => extname(f) === '.astro');

/** Every class name any stylesheet defines. */
const defined = new Set();
for (const file of styleFiles) {
  const css = readFileSync(file, 'utf8');
  for (const match of css.matchAll(/\.(-?[_a-zA-Z][\w-]*)/g)) defined.add(match[1]);
}

const scriptFiles = files.filter((f) => extname(f) === '.ts');

const problems = [];

/**
 * Classes written into template literals by the behaviour scripts.
 *
 * These matter as much as the ones in .astro files and are easier to get
 * wrong, because nothing renders them until the page is running. The cart's
 * line renderer emitted `cart-item__img`, `__main` and `__right` while the
 * stylesheet defined `__img-wrap`, `__info`, `__qty-wrap` and `__price-wrap` —
 * so the four-column grid received three children, and the price rendered in
 * the quantity column. An earlier version of this script treated .ts files as
 * a source of DEFINITIONS rather than usages, which is precisely backwards and
 * hid the bug.
 */
for (const file of scriptFiles) {
  const src = readFileSync(file, 'utf8');
  for (const match of src.matchAll(/class="([^"$]*)"/g)) {
    for (const name of match[1].split(/\s+/)) {
      if (!name || !/^-?[_a-zA-Z][\w-]*$/.test(name)) continue;
      if (!defined.has(name)) {
        const line = (src.slice(0, match.index).match(/\n/g)?.length ?? 0) + 1;
        problems.push({ file, line, name });
      }
    }
  }
}

for (const file of markupFiles) {
  const src = readFileSync(file, 'utf8');
  const used = new Map();

  const record = (name, index) => {
    if (!/^-?[_a-zA-Z][\w-]*$/.test(name)) return;
    if (!used.has(name)) used.set(name, (src.slice(0, index).match(/\n/g)?.length ?? 0) + 1);
  };

  // class="a b c" — every token is a literal class name.
  for (const match of src.matchAll(/\bclass\s*=\s*"([^"]*)"/g)) {
    for (const token of match[1].split(/\s+/)) if (token) record(token, match.index);
  }

  // class:list={[ 'a', cond && 'b', someVar ]} — ONLY the quoted strings are
  // class names. Bare identifiers are JavaScript (a variable holding a class,
  // a loop index, a prop) and reporting them produced a page of noise that
  // buried the real findings.
  for (const match of src.matchAll(/\bclass:list\s*=\s*\{([\s\S]*?)\}/g)) {
    for (const literal of match[1].matchAll(/['"`]([^'"`]+)['"`]/g)) {
      for (const token of literal[1].split(/\s+/)) if (token) record(token, match.index);
    }
  }

  for (const [name, line] of used) {
    if (!defined.has(name)) problems.push({ file, line, name });
  }
}

console.log(`Stylesheets scanned: ${styleFiles.length}`);
console.log(`Markup files scanned: ${markupFiles.length}`);
console.log(`Script files scanned: ${scriptFiles.length}`);
console.log(`Class names defined:  ${defined.size}\n`);

if (problems.length === 0) {
  console.log('Every class used in markup is defined in a stylesheet.');
  process.exit(0);
}

console.log(`UNDEFINED CLASSES (${problems.length}):`);
for (const { file, line, name } of problems) {
  console.log(`  ${name.padEnd(30)} ${file}:${line}`);
}
process.exit(1);
