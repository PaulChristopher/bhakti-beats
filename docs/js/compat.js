// Checks whether the browser meets the minimum requirements (feature detection,
// not version sniffing). See CONCEPT.md, section 9. Browsers that are too old to
// load this module at all are caught by the small script in index.html.

export function isIOS() {
  return /iPad|iPhone|iPod/.test(navigator.userAgent)
    // iPadOS reports itself as macOS, but has touch points.
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

// Firefox for Android: no "beforeinstallprompt", installing works only via
// the browser menu. Chrome-based browsers never contain "Firefox/".
export function isFirefoxAndroid() {
  return /Android/.test(navigator.userAgent) && /Firefox\//.test(navigator.userAgent);
}

export function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches
    || navigator.standalone === true;
}

const OFFLINE_SUPPORT = 'Offline support (Service Worker, Cache Storage)';

/**
 * Only the offline support is missing: typical for the browser built into a
 * messenger (a link tapped in Telegram on an iPhone) and for private tabs. The
 * device itself is fine, so the link should be opened in the real browser.
 * @param {string[]} missing – from checkCompatibility()
 */
export function isEmbeddedBrowser(missing) {
  return missing.length === 1 && missing[0] === OFFLINE_SUPPORT;
}

/**
 * @returns {{ missing: string[], warnings: string[] }}
 *   missing  – required features that are not available (app cannot run)
 *   warnings – recommended features that are not available (app runs)
 */
export function checkCompatibility() {
  const missing = [];
  const warnings = [];

  // Required
  if (!window.isSecureContext) {
    missing.push('Secure connection (HTTPS)');
  }
  if (!('serviceWorker' in navigator) || !('caches' in window)) {
    missing.push(OFFLINE_SUPPORT);
  }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    missing.push('Web Audio API');
  }

  // Recommended
  if (!('wakeLock' in navigator)) {
    warnings.push('Your device may turn off the screen while Bhakti Beats is open.');
  }
  if (isIOS() && !('audioSession' in navigator)) {
    warnings.push('Please turn off silent mode to hear the sounds.');
  }
  // Install hint for the browser: see install-hint.js.

  return { missing, warnings };
}
