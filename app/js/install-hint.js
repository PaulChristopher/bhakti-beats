// Install hint for visitors who use Bhakti Beats in the browser.
// See CONCEPT.md, section 9.
//
// - Installed app (standalone): never shown.
// - Android / Chrome: the browser fires "beforeinstallprompt" when the page can
//   be installed. The banner then offers an "Install" button that opens the
//   browser's own install dialog. If the app is already installed, the event
//   does not fire and the banner stays hidden.
// - iOS / iPadOS in Safari: there is no install event; the banner explains
//   "Add to Home Screen".
// - "Not now" hides the banner for this visit only (version 1 stores no data).

import { isIOS, isStandalone } from './compat.js';

const IOS_TEXT = 'Install Bhakti Beats for offline use: tap the Share button, then “Add to Home Screen”.';

/**
 * Must be called early (before sounds are loaded), so that the
 * "beforeinstallprompt" event is not missed.
 *
 * @param {object} elements
 * @param {HTMLElement} elements.banner
 * @param {HTMLElement} elements.text
 * @param {HTMLButtonElement} elements.later
 * @param {HTMLButtonElement} elements.install
 * @returns {{ suppress: () => void }} suppress – hide the hint for this visit
 */
export function setupInstallHint({ banner, text, later, install }) {
  let dismissed = isStandalone();
  let deferredPrompt = null;

  const hide = () => {
    banner.hidden = true;
  };
  const suppress = () => {
    dismissed = true;
    hide();
  };
  const show = () => {
    if (!dismissed) banner.hidden = false;
  };

  later.addEventListener('click', suppress);

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    install.hidden = false;
    show();
  });

  install.addEventListener('click', async () => {
    if (!deferredPrompt) return;
    const promptEvent = deferredPrompt;
    deferredPrompt = null;
    suppress();
    await promptEvent.prompt();
  });

  window.addEventListener('appinstalled', suppress);

  if (isIOS()) {
    text.textContent = IOS_TEXT;
    install.hidden = true;
    show();
  }

  return { suppress };
}
