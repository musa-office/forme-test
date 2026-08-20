/**
 * Fails when an icon in src/components/ui/Icon.astro omits width/height.
 *
 * An <svg> that has a viewBox but no width/height has no intrinsic size — it
 * expands to fill whatever contains it. That is invisible while some parent
 * rule happens to constrain it, and catastrophic the moment that rule moves:
 * four icons shipped that way, and a checkmark rendered 1905px tall across the
 * product page when its wrapper's CSS was relocated to a shared file.
 *
 * `npm run check:icons`
 */

import { readFileSync } from 'node:fs';

const FILE = 'src/components/ui/Icon.astro';

/*
 * Line endings are normalised first. The repo checks out CRLF on Windows, and
 * a pattern written against a bare newline matches nothing there — which would
 * make this guard pass by finding zero icons, the worst way for a check to
 * fail.
 */
const source = readFileSync(FILE, 'utf8').split('\r\n').join('\n');

const BRANCH = /name === '([\w-]+)' && \(\s*(<svg[\s\S]*?)\n\s*\)\n\}/g;
const branches = [...source.matchAll(BRANCH)];

if (branches.length === 0) {
  console.error(`Could not parse any icon branches from ${FILE} — has its shape changed?`);
  process.exit(1);
}

const broken = branches
  .map(([, name, svg]) => ({ name, head: svg.slice(0, svg.indexOf('>')) }))
  .filter(({ head }) => !head.includes('width={size}') || !head.includes('height={size}'));

console.log(`Icons defined: ${branches.length}`);

if (broken.length === 0) {
  console.log('Every icon sets width and height.');
  process.exit(0);
}

console.log(`\nICONS WITHOUT AN INTRINSIC SIZE (${broken.length}):\n`);
for (const { name } of broken) console.log(`  ${name}`);
console.log('\nAdd width={size} and height={size} to the <svg>. See the header of this script.');
process.exit(1);
