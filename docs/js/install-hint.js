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
// - Firefox for Android: no install event either; the banner explains the
//   browser menu. Firefox on the desktop cannot install apps: no banner.
// - "Not now" hides the banner for this visit only (version 1 stores no data).
// - Only one banner at a time: update banner > speaker tip > install hint.
//   The speaker tip blocks this hint for a while (setBlocked), the update
//   banner ends it for this visit (suppress).

import { isFirefoxAndroid, isIOS, isStandalone } from './compat.js';

const IOS_TEXT = 'Install Bhakti Beats for offline use: tap the Share button, then “Add to Home Screen”.';
const FIREFOX_ANDROID_TEXT = 'Install Bhakti Beats for offline use: open the browser menu ⋮, then “Add to Home screen”.';

/**
 * Must be called early (before sounds are loaded), so that the
 * "beforeinstallprompt" event is not missed.
 *
 * @param {object} elements
 * @param {HTMLElement} elements.banner
 * @param {HTMLElement} elements.text
 * @param {HTMLButtonElement} elements.later
 * @param {HTMLButtonElement} elements.install
 * @returns {{ suppress: () => void, setBlocked: (blocked: boolean) => void }}
 *   suppress – hide the hint for this visit
 *   setBlocked – hide it while another banner is shown, then show it again
 */
export function setupInstallHint({ banner, text, later, install }) {
  let dismissed = isStandalone();
  let deferredPrompt = null;
  let wanted = false;
  let blocked = false;

  const hide = () => {
    banner.hidden = true;
  };
  const suppress = () => {
    dismissed = true;
    hide();
  };
  const show = () => {
    wanted = true;
    if (!dismissed && !blocked) banner.hidden = false;
  };
  const setBlocked = (value) => {
    blocked = value;
    if (blocked) hide();
    else if (wanted) show();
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

  const manualText = isIOS() ? IOS_TEXT : isFirefoxAndroid() ? FIREFOX_ANDROID_TEXT : null;
  if (manualText) {
    text.textContent = manualText;
    install.hidden = true;
    show();
  }

  return { suppress, setBlocked };
}
