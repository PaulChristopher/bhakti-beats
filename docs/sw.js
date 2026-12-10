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
workbox.precaching.precacheAndRoute([{"revision":"625c030923304fbc29b3356cba6f1574","url":"manifest.webmanifest"},{"revision":"3500d3bd5cd177c1d0a792aa99834cbb","url":"index.html"},{"revision":"65c119fb0d9f946982a9ea5b3e3b5dbe","url":"vendor/bootstrap/js/bootstrap.bundle.min.js"},{"revision":"b5b3204909e0ff2221e8c66933102f2b","url":"vendor/bootstrap/css/bootstrap.min.css"},{"revision":"7d6604240fd9388b71f05e536b355a08","url":"js/wake-lock.js"},{"revision":"74d8cbd783162fe394b46edda87710c1","url":"js/sw-register.js"},{"revision":"545f95c2561691edf508c072be9480ad","url":"js/rhythm.js"},{"revision":"a18a21cc5486271784991b0d4f0e8d54","url":"js/rhythm-player.js"},{"revision":"80f0092e7159b507c39696e4ca210c3b","url":"js/compat.js"},{"revision":"ba36eee30d04f16b40650668ff70ddd5","url":"js/audio-engine.js"},{"revision":"2071a7d25ab291658525a0e30e15a3b0","url":"js/app.js"},{"revision":"e6f732723c03a0016e9a65d9de952525","url":"icons/icon-maskable-512.png"},{"revision":"1985fe51a7b2e4e0f17e0f5f8c6c86e1","url":"icons/icon-512.png"},{"revision":"ac2a18ff960036d07f1f1a2ab67a04cb","url":"icons/icon-192.png"},{"revision":"eff88946235fdf8381086d07a87f3dff","url":"icons/apple-touch-icon.png"},{"revision":"745e6caf9bcde1ba9355eac022012412","url":"css/app.css"},{"revision":"4c3379fc9462c12d58c351e0103ccef8","url":"assets/sounds/mridanga-ti.wav"},{"revision":"b57f3b38442af6eaebac7f28f3c72165","url":"assets/sounds/mridanga-te.wav"},{"revision":"8ca9b1d489550d39f9ded46c3cc8df5f","url":"assets/sounds/mridanga-ta.wav"},{"revision":"7198e34afaa351d1ee5b9f02936a7c24","url":"assets/sounds/mridanga-ra.wav"},{"revision":"5d545a7624b6bb8f556d500e2a270972","url":"assets/sounds/mridanga-na.wav"},{"revision":"1047c0682871d6b7be90f8a2e670b5b3","url":"assets/sounds/mridanga-kat.wav"},{"revision":"aa629ad76629c1ac759e96a616024a58","url":"assets/sounds/mridanga-ka.wav"},{"revision":"5413f96e7ad3bb13727fdd13cbecec23","url":"assets/sounds/mridanga-jha.wav"},{"revision":"8b446ea0c60d00270c1b66abb12a1bf9","url":"assets/sounds/mridanga-gin.wav"},{"revision":"d3371f0f683e585b69420458be58a9af","url":"assets/sounds/mridanga-gha.wav"},{"revision":"b826b040c994a1b7ad8b4e19badfb3af","url":"assets/sounds/mridanga-ga.wav"},{"revision":"49157c5aa68e2a347aa1b42987fa4087","url":"assets/sounds/mridanga-dhin.wav"},{"revision":"d035b69e563ef1485b2b14c418f0d15c","url":"assets/sounds/mridanga-dha.wav"},{"revision":"dec57dec927cd8802cc791b5dbd4d65c","url":"assets/sounds/kartal-open.wav"},{"revision":"a944f803bda677192e2cb3ab580406b0","url":"assets/sounds/kartal-closed.wav"},{"revision":"60843502171b2fe6c45132e4ba8ac194","url":"assets/rhythms/0.json"}], {
  ignoreURLParametersMatching: [/.*/],
});

// A new version is only activated when the user agrees ("Update now").
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
