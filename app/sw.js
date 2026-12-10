/* Bhakti Beats – service worker (source).
 *
 * Strategy: precache everything, always answer from the cache.
 * See CONCEPT.md, sections 6 and 7.
 *
 * `npm run build` copies this file to docs/sw.js and replaces the
 * manifest placeholder below with the list of all files and their revisions.
 * In development (Live Server) this file is not registered.
 */
/* global workbox */

importScripts('./workbox/workbox-sw.js');
workbox.setConfig({ modulePathPrefix: './workbox/', debug: false });

// Load all modules during the first evaluation (importScripts is not allowed later).
workbox.loadModule('workbox-core');
workbox.loadModule('workbox-routing');
workbox.loadModule('workbox-strategies');
workbox.loadModule('workbox-precaching');

// Own prefix: all projects on paulchristopher.github.io share one origin.
workbox.core.setCacheNameDetails({ prefix: 'bhakti-beats' });

// Removes precaches of older Workbox versions (only for this scope).
workbox.precaching.cleanupOutdatedCaches();

// Precache all files; on updates only files with a changed revision are downloaded.
// URL parameters (e.g. "?sw") are ignored, so every URL of the app is answered offline.
workbox.precaching.precacheAndRoute(self.__WB_MANIFEST, {
  ignoreURLParametersMatching: [/.*/],
});

// A new version is only activated when the user agrees ("Update now").
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
