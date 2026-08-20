/**
 * Cross-checks state classes between the behaviour code and the stylesheets.
 *
 * Reports two mismatches, both of which ship silently:
 *
 *   TOGGLED BUT UNSTYLED — JS adds a class no rule reacts to. The control
 *   updates its ARIA and its internal state while the page does not move, so
 *   it looks broken while testing as "working".
 *
 *   STYLED BUT NEVER TOGGLED — CSS defines a state nothing reaches. Usually a
 *   name that drifted: the rule waits for `.open`, the script writes
 *   `is-open`.
 *
 * This exact mismatch shipped three times in this port — the cart's gift-wrap
 * switch, the shop's filter accordion, and the drawer's promo field. Nothing
 * else caught any of them: the classes are all defined, no link breaks, no
 * layout overflows.
 *
 *   node scripts/check-state-classes.mjs
 */
import { readFileSync } from 'node:fs';
import { globSync } from 'node:fs';

const read = (patterns) =>
  patterns.flatMap((p) => globSync(p)).map((f) => ({ file: f, text: readFileSync(f, 'utf8') }));

const scripts = read(['src/**/*.ts', 'src/**/*.astro']);
const styles = read(['src/styles/**/*.css']);

const cssText = styles.map((s) => s.text).join('\n');

/**
 * Classes the behaviour touches, with where.
 *
 * Two forms, because both are used here: the literal inside a `classList`
 * call, and a module constant (`const ACTIVE = 'is-active'`) passed to one.
 * Matching only the first reports false positives for every file that hoists
 * its class names.
 */
const toggled = new Map();
const STATE_LITERAL = /['"]((?:is-|has-)[\w-]+)['"]/g;
for (const { file, text } of scripts) {
  for (const m of text.matchAll(STATE_LITERAL)) {
    if (!toggled.has(m[1])) toggled.set(m[1], file);
  }
}

/** State-looking classes any rule mentions. */
const styled = new Set();
for (const m of cssText.matchAll(/\.((?:is-|has-)[\w-]+|open|show|active|selected|shown)\b/g)) {
  styled.add(m[1]);
}

const STATE = /^(is-|has-)|^(open|show|active|selected|shown)$/;

/**
 * States that are styled on purpose with nothing toggling them.
 *
 * Keep this list short and justified. Anything here is a promise that the CSS
 * is being kept for a named reason, not an unexplained leftover.
 */
const KEPT = new Set([
  // The grid/list layout. Its toggle was removed on request; restoring the
  // control is the two buttons and a handler. See docs/STOREFRONT.md.
  'is-list',
]);

const unstyled = [...toggled]
  .filter(([cls]) => STATE.test(cls))
  .filter(([cls]) => !styled.has(cls));

const unreached = [...styled].filter((cls) => !toggled.has(cls) && !KEPT.has(cls));

let bad = 0;

if (unstyled.length) {
  bad += unstyled.length;
  console.log(`\nTOGGLED BUT UNSTYLED (${unstyled.length}):`);
  for (const [cls, file] of unstyled) console.log(`  .${cls.padEnd(26)} toggled in ${file}`);
}

if (unreached.length) {
  bad += unreached.length;
  console.log(`\nSTYLED BUT NEVER TOGGLED (${unreached.length}):`);
  for (const cls of unreached) console.log(`  .${cls}`);
}

if (bad === 0) console.log('\nEvery state class is both toggled and styled.');
process.exit(bad === 0 ? 0 : 1);
