// Copies third-party browser files from node_modules into app/vendor/.
// Run after changing the Bootstrap version in package.json: npm install && npm run vendor
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const bootstrapDist = join(root, 'node_modules', 'bootstrap', 'dist');
const target = join(root, 'app', 'vendor', 'bootstrap');

const files = [
  ['css/bootstrap.min.css', 'css/bootstrap.min.css'],
  ['css/bootstrap.min.css.map', 'css/bootstrap.min.css.map'],
  ['js/bootstrap.bundle.min.js', 'js/bootstrap.bundle.min.js'],
  ['js/bootstrap.bundle.min.js.map', 'js/bootstrap.bundle.min.js.map'],
];

rmSync(target, { recursive: true, force: true });
for (const [from, to] of files) {
  const dest = join(target, to);
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(join(bootstrapDist, from), dest);
}
cpSync(join(root, 'node_modules', 'bootstrap', 'LICENSE'), join(target, 'LICENSE'));

// The app has a light design only (color-scheme: light in app.css). iOS 16.4–17.4
// does not know light-dark() and would drop these colours, so they are replaced
// by their light value, which is what newer browsers show anyway.
const cssFile = join(target, 'css/bootstrap.min.css');
const { css, count } = keepLightColors(readFileSync(cssFile, 'utf8'));
writeFileSync(cssFile, css);
console.log(`light-dark() replaced by the light colour: ${count}`);

/** Replaces every light-dark(a, b) by a. @param {string} css */
function keepLightColors(css) {
  const NAME = 'light-dark(';
  let count = 0;
  for (let start = css.lastIndexOf(NAME); start >= 0; start = css.lastIndexOf(NAME)) {
    let depth = 1;
    let comma = -1;
    let end = start + NAME.length;
    for (; depth > 0; end += 1) {
      if (end >= css.length) throw new Error('Unbalanced light-dark() in the Bootstrap CSS');
      if (css[end] === '(') depth += 1;
      else if (css[end] === ')') depth -= 1;
      else if (css[end] === ',' && depth === 1 && comma < 0) comma = end;
    }
    css = css.slice(0, start) + css.slice(start + NAME.length, comma) + css.slice(end);
    count += 1;
  }
  return { css, count };
}

console.log(`Bootstrap copied to ${target}`);
