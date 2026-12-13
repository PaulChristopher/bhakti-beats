// Registers the service worker and handles updates. See CONCEPT.md, sections 7 and 8.
//
// - On localhost / 127.0.0.1 the service worker is NOT registered (development
//   with Live Server), unless the URL contains "?sw" (e.g. to test docs/).
// - A new version waits until the user agrees ("Update now"). If the user
//   chooses "Later" or forgets, the banner appears again on the next start,
//   because the new service worker is still waiting.

import { APP_VERSION } from './version.js';
import { addUpdatedFrom } from './release-notes.js';
import { isStandalone } from './compat.js';

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]'];
const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

/**
 * @param {object} callbacks
 * @param {() => void} callbacks.onOfflineReady – app is completely cached
 * @param {(applyUpdate: () => void) => void} callbacks.onUpdateReady – a new version is waiting
 * @returns {Promise<boolean>} whether a service worker is used
 */
export async function registerServiceWorker({ onOfflineReady, onUpdateReady }) {
  if (!('serviceWorker' in navigator)) return false;

  const forced = new URLSearchParams(location.search).has('sw');
  if (LOCAL_HOSTS.includes(location.hostname) && !forced) {
    console.info('Development mode: service worker is not registered (add "?sw" to the URL to enable it).');
    return false;
  }

  const registration = await navigator.serviceWorker.register('./sw.js', { scope: './' });

  const applyUpdate = (worker) => () => {
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (reloading) return;
      reloading = true;
      // Tells the new version which version was running, for "What's new"
      // (release-notes.js). Other parameters such as "?sw" stay.
      location.replace(addUpdatedFrom(location.href, APP_VERSION));
    });
    worker.postMessage({ type: 'SKIP_WAITING' });
  };

  // An update that was postponed earlier ("Later") is still waiting.
  if (registration.waiting && navigator.serviceWorker.controller) {
    onUpdateReady(applyUpdate(registration.waiting));
  }

  registration.addEventListener('updatefound', () => {
    const worker = registration.installing;
    if (!worker) return;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed' && navigator.serviceWorker.controller) {
        onUpdateReady(applyUpdate(worker));
      }
    });
  });

  // First installation: offline ready as soon as the service worker is active.
  // Later starts: the app is already controlled and therefore cached.
  navigator.serviceWorker.ready.then(() => onOfflineReady());

  // Check for updates when the app comes back to the foreground and every hour.
  const checkForUpdate = () => {
    registration.update().catch(() => { /* offline – try again later */ });
  };
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') checkForUpdate();
  });
  setInterval(checkForUpdate, UPDATE_CHECK_INTERVAL_MS);

  // Ask the browser not to delete the cache when storage gets low.
  // Only in the installed app: there Chrome and Safari decide silently, while
  // Firefox would show a permission prompt in a normal tab.
  if (isStandalone() && navigator.storage?.persist) {
    navigator.storage.persist().catch(() => {});
  }

  return true;
}
