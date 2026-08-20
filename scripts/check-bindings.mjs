/**
 * Fails when an event listener is registered inside a render/sync function.
 *
 * This bug bit twice during the port, both times looking like something else:
 *
 *   - A colour swatch that filtered on the first click and appeared dead after.
 *   - A sale toggle bound inside `syncControls`, which runs on every render.
 *
 * The mechanism: a listener added per render means N handlers on the Nth
 * click. An even number of toggle handlers flips the value and flips it back,
 * so the control does nothing — while looking perfectly correct in review, and
 * working the first time you test it.
 *
 * `npm run check:bindings`
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = 'src';

/** Functions that run more than once per page. */
const RENDER_NAMES = /^(render|sync|apply|update|refresh|redraw|paint|draw)/i;

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else if (/\.(ts|astro)$/.test(full)) out.push(full);
  }
  return out;
}

/** Returns the body of every `const name = (…) => { … }` / `function name(…)`. */
function findFunctions(source) {
  const found = [];
  const pattern = /(?:const\s+(\w+)\s*=\s*(?:async\s*)?\([^)]*\)\s*(?::[^=]*)?=>|function\s+(\w+)\s*\()/g;

  let match;
  while ((match = pattern.exec(source)) !== null) {
    const name = match[1] ?? match[2];
    if (!RENDER_NAMES.test(name)) continue;

    // Walk braces from the opening one to find the body.
    const open = source.indexOf('{', match.index + match[0].length - 1);
    if (open === -1) continue;

    let depth = 0;
    let i = open;
    for (; i < source.length; i += 1) {
      if (source[i] === '{') depth += 1;
      else if (source[i] === '}') {
        depth -= 1;
        if (depth === 0) break;
      }
    }

    const body = source.slice(open, i + 1);
    const line = source.slice(0, match.index).split('\n').length;
    found.push({ name, body, line });
  }
  return found;
}

const problems = [];

for (const file of walk(ROOT)) {
  const source = readFileSync(file, 'utf8');
  if (!source.includes('addEventListener')) continue;

  for (const fn of findFunctions(source)) {
    const count = (fn.body.match(/\.addEventListener\(/g) ?? []).length;
    if (count === 0) continue;

    // Listeners on freshly-created elements are fine: the element and its
    // handler are discarded together, so they cannot accumulate.
    const onFreshNode = /document\.createElement[\s\S]{0,400}?\.addEventListener\(/.test(fn.body);
    if (onFreshNode && count === (fn.body.match(/document\.createElement/g) ?? []).length) continue;

    problems.push({ file: relative('.', file), fn: fn.name, line: fn.line, count });
  }
}

if (problems.length === 0) {
  console.log('\nNo event listeners registered inside render functions.');
  process.exit(0);
}

console.log(`\nLISTENERS BOUND INSIDE A RENDER FUNCTION (${problems.length}):\n`);
for (const p of problems) {
  console.log(`  ${p.file}:${p.line}  ${p.fn}()  — ${p.count} addEventListener`);
}
console.log('\nBind once, outside the function that re-runs. See the header of this script.');
process.exit(1);
