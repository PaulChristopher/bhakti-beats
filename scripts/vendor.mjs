// Copies third-party browser files from node_modules into app/vendor/.
// Run after changing the Bootstrap version in package.json: npm install && npm run vendor
import { cpSync, mkdirSync, rmSync } from 'node:fs';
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

console.log(`Bootstrap copied to ${target}`);
