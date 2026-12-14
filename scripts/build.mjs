// Production build: app/ -> docs/ (served by GitHub Pages from main /docs).
// See CONCEPT.md, section 8.
//
// 1. Check all rhythms and write app/assets/rhythms/index.json (stops on errors)
// 2. Copy app/ to docs/
// 3. Copy the Workbox runtime and its MIT license to docs/workbox/
// 4. Insert the list of all files with revisions into docs/sw.js
import { copyFileSync, cpSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { copyWorkboxLibraries, injectManifest } from 'workbox-build';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const appDir = join(root, 'app');
const docsDir = join(root, 'docs');

await import('./rhythms-index.mjs');

rmSync(docsDir, { recursive: true, force: true });
cpSync(appDir, docsDir, { recursive: true });

const workboxFolder = await copyWorkboxLibraries(docsDir);
renameSync(join(docsDir, workboxFolder), join(docsDir, 'workbox'));
// Only the production builds are used (debug: false in sw.js). The Google
// Analytics module is never loaded; drop it so nobody suspects tracking.
for (const file of readdirSync(join(docsDir, 'workbox'))) {
  if (file.includes('.dev.') || file.endsWith('.map') || file.startsWith('workbox-offline-ga.')) {
    rmSync(join(docsDir, 'workbox', file));
  }
}
// The MIT license requires shipping the copyright notice (same file in all Workbox packages).
copyFileSync(join(root, 'node_modules', 'workbox-sw', 'LICENSE'), join(docsDir, 'workbox', 'LICENSE'));
// Not needed in the published app.
rmSync(join(docsDir, 'assets', 'sounds', 'readme.txt'), { force: true });

const { count, size, warnings } = await injectManifest({
  swSrc: join(appDir, 'sw.js'),
  swDest: join(docsDir, 'sw.js'),
  globDirectory: docsDir,
  globPatterns: ['**/*.{html,js,css,json,webmanifest,wav,png,svg,ico,woff2}'],
  // The service worker itself and the Workbox runtime are stored by the browser
  // together with the service worker; source maps are not needed offline.
  globIgnores: ['sw.js', 'workbox/**', '**/*.map'],
});

for (const warning of warnings) console.warn(`Warning: ${warning}`);
console.log(`Build finished: ${count} files (${(size / 1024).toFixed(0)} KB) precached in docs/sw.js`);
