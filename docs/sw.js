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
workbox.precaching.precacheAndRoute([{"revision":"49425c3fa9882eb1bc7711e5c55cd1dc","url":"release-notes.html"},{"revision":"24a24e366a5687e618f61de776411dc5","url":"manifest.webmanifest"},{"revision":"396606fcfd92fba225b010e8bb1dbb01","url":"index.html"},{"revision":"65c119fb0d9f946982a9ea5b3e3b5dbe","url":"vendor/bootstrap/js/bootstrap.bundle.min.js"},{"revision":"139ff81b76ff9c2bc1ebadcfdffe3035","url":"vendor/bootstrap/css/bootstrap.min.css"},{"revision":"750fdc1686c994ba08bfc79996db366a","url":"js/wake-lock.js"},{"revision":"b92ab8a98f269d3a61be79d689ed754c","url":"js/version.js"},{"revision":"aa425c6ac158dd463b2ea900f2ffc67a","url":"js/tempo.js"},{"revision":"ccd36db6429ef180bad38fdbd35ed897","url":"js/sw-register.js"},{"revision":"61ee3ccaa980176e807ae67ef9b620eb","url":"js/speaker-hint.js"},{"revision":"551ee72600a64d3110c9e00bec6d3262","url":"js/rhythm.js"},{"revision":"a742b01694119cc82e49cae2caefee14","url":"js/rhythm-player.js"},{"revision":"89fefd2f4d10c1ec55cb2d08483c8b9b","url":"js/release-notes.js"},{"revision":"13ccdcfb6312f68524a398b3a0dfb1ab","url":"js/menu.js"},{"revision":"b1d3b7c5bddede8eca160cd98d03ecd9","url":"js/keyboard.js"},{"revision":"49b4d9d47b96bc46525d30af8b9b6372","url":"js/install-hint.js"},{"revision":"a9e525aa679895ae1e56f7f35f3cb18e","url":"js/controls.js"},{"revision":"635e5bbbe23825223adde6ee6c3e6154","url":"js/compat.js"},{"revision":"8ab4e31146a8e56de53dbbe43595029d","url":"js/beat-display.js"},{"revision":"0909abc7fe27d1eadfd43e9841653dec","url":"js/audio-engine.js"},{"revision":"1e22c4bd3dba23aedbcebb578ad57050","url":"js/app.js"},{"revision":"39cd1f7c4165a799e38ee3499c4246b5","url":"icons/icon.svg"},{"revision":"f1280b53f377026dac551436124bd70a","url":"icons/icon-maskable-512.png"},{"revision":"c319759516eb69bbf92c1a78c265af4d","url":"icons/icon-maskable-192.png"},{"revision":"91dd71fd9f67453e139dc8aa784c704e","url":"icons/icon-512.png"},{"revision":"6658820dc40895c94df82632c953b34b","url":"icons/icon-192.png"},{"revision":"b9c6901a7fc9d1fc7e1e8cb290ebe5f4","url":"icons/favicon.ico"},{"revision":"dd87c7e457b0ed5b78e03aa3525b9e24","url":"icons/favicon-32.png"},{"revision":"819e44846f4b6bef849b72819ee3eef4","url":"icons/favicon-16.png"},{"revision":"36e7eb153751aff861c5c1dfdb6ef1ef","url":"icons/apple-touch-icon.png"},{"revision":"7ddd97c3e930ac35f8d4f74e1f1ac68e","url":"css/app.css"},{"revision":"4c3379fc9462c12d58c351e0103ccef8","url":"assets/sounds/mridanga-ti.wav"},{"revision":"b57f3b38442af6eaebac7f28f3c72165","url":"assets/sounds/mridanga-te.wav"},{"revision":"8ca9b1d489550d39f9ded46c3cc8df5f","url":"assets/sounds/mridanga-ta.wav"},{"revision":"7198e34afaa351d1ee5b9f02936a7c24","url":"assets/sounds/mridanga-ra.wav"},{"revision":"5d545a7624b6bb8f556d500e2a270972","url":"assets/sounds/mridanga-na.wav"},{"revision":"1047c0682871d6b7be90f8a2e670b5b3","url":"assets/sounds/mridanga-kat.wav"},{"revision":"aa629ad76629c1ac759e96a616024a58","url":"assets/sounds/mridanga-ka.wav"},{"revision":"5413f96e7ad3bb13727fdd13cbecec23","url":"assets/sounds/mridanga-jha.wav"},{"revision":"8b446ea0c60d00270c1b66abb12a1bf9","url":"assets/sounds/mridanga-gin.wav"},{"revision":"d3371f0f683e585b69420458be58a9af","url":"assets/sounds/mridanga-gha.wav"},{"revision":"b826b040c994a1b7ad8b4e19badfb3af","url":"assets/sounds/mridanga-ga.wav"},{"revision":"49157c5aa68e2a347aa1b42987fa4087","url":"assets/sounds/mridanga-dhin.wav"},{"revision":"d035b69e563ef1485b2b14c418f0d15c","url":"assets/sounds/mridanga-dha.wav"},{"revision":"dec57dec927cd8802cc791b5dbd4d65c","url":"assets/sounds/kartal-open.wav"},{"revision":"a944f803bda677192e2cb3ab580406b0","url":"assets/sounds/kartal-closed.wav"},{"revision":"e7fdf6191dcc351411a0a9ee277013d0","url":"assets/rhythms/index.json"},{"revision":"00f835468328ca1fecb07fd389b9731d","url":"assets/rhythms/4 Kirtan Traditional/5.json"},{"revision":"74418fda7890c8e0401f7bc7ca9563c6","url":"assets/rhythms/4 Kirtan Traditional/4.json"},{"revision":"6c0e708558c3e57754c0c8dc2f865375","url":"assets/rhythms/4 Kirtan Traditional/3.json"},{"revision":"4c638e3f07c9ec34dd1b9db86dfbdacf","url":"assets/rhythms/4 Kirtan Traditional/2.json"},{"revision":"79a7d23e7c9faf7ec8fb4f0e90292dcc","url":"assets/rhythms/4 Kirtan Traditional/1.json"},{"revision":"6fbc4d54956cb046a18bd63c2be0461e","url":"assets/rhythms/4 Kirtan Traditional/0.json"},{"revision":"65dd3b22ee2720acafa7ad0eb1131a9f","url":"assets/rhythms/3 Kirtan Simple/3.json"},{"revision":"70fcfe782c3906cbdd1b5ae3e12f744a","url":"assets/rhythms/3 Kirtan Simple/2.json"},{"revision":"1d6f55c3e8a6639f00639ee5d241e074","url":"assets/rhythms/3 Kirtan Simple/1.json"},{"revision":"214e5696d5aa194c48cb2f1a1f1924af","url":"assets/rhythms/3 Kirtan Simple/0.json"},{"revision":"a14d029293ff677bfe34893f83c0d6b3","url":"assets/rhythms/2 Mridanga/3.json"},{"revision":"375f96b6e7e95582e8d9b715c8a40999","url":"assets/rhythms/2 Mridanga/2.json"},{"revision":"3ca141227fe38176328510e2ec4f6c24","url":"assets/rhythms/2 Mridanga/1.json"},{"revision":"ebe6d54100a315a3d175483b0cec8a21","url":"assets/rhythms/2 Mridanga/0.json"},{"revision":"f0cb9e4d3d9261683ce1f58824249dc0","url":"assets/rhythms/1 Kartals/4.json"},{"revision":"b1b6bae5afb3f3fc099b867a38966995","url":"assets/rhythms/1 Kartals/3.json"},{"revision":"cf2e79e1c788591aa3a82aa843d74cad","url":"assets/rhythms/1 Kartals/2.json"},{"revision":"486bd8801db7d90d027be26d2f8a3d24","url":"assets/rhythms/1 Kartals/1.json"},{"revision":"c9cb43ac8b7725a06bb9455d020a9709","url":"assets/rhythms/1 Kartals/0.json"},{"revision":"41e7a0ade6c62bf8d0103a3e7fe8823b","url":"assets/rhythms/0 Metronome/2.json"},{"revision":"81cb0e6a2ba056ded1a2a1a8f9949956","url":"assets/rhythms/0 Metronome/1.json"},{"revision":"86117d27339b21c2998fbef67f7b938d","url":"assets/rhythms/0 Metronome/0.json"},{"revision":"e010923d59d4999d2be60cae63416f8d","url":"assets/fonts/nunito-sans-latin.woff2"},{"revision":"193aa36ea0cee1d7d475fe61edd9a371","url":"assets/fonts/fraunces-latin.woff2"}], {
  ignoreURLParametersMatching: [/.*/],
});

// A new version is only activated when the user agrees ("Update now").
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
