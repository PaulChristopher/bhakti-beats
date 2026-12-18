// Bhakti Beats – entry point.
//
// Bootstrap is imported first: its click handler for data-bs-toggle="button"
// is registered on the document before ours, so our handlers see the new state.
import '../vendor/bootstrap/js/bootstrap.bundle.min.js';

import { checkCompatibility, isEmbeddedBrowser, isIOS } from './compat.js';
import { setupInstallHint } from './install-hint.js';
import { setupSpeakerHint } from './speaker-hint.js';
import { registerServiceWorker } from './sw-register.js';
import { keepScreenAwake } from './wake-lock.js';
import { AudioEngine } from './audio-engine.js';
import { loadRhythmBanks } from './rhythm.js';
import { RhythmPlayer } from './rhythm-player.js';
import { setupControls } from './controls.js';
import { setupTempo } from './tempo.js';
import { setupKeyboard } from './keyboard.js';
import { setupBeatDisplay } from './beat-display.js';
import { setupMenu } from './menu.js';
import { showReleaseNotes } from './release-notes.js';

const SOUND_NAMES = [
  'mridanga-dha', 'mridanga-dhin', 'mridanga-ga', 'mridanga-gha', 'mridanga-gin',
  'mridanga-jha', 'mridanga-ka', 'mridanga-kat', 'mridanga-na', 'mridanga-ra',
  'mridanga-ta', 'mridanga-te', 'mridanga-ti',
  'kartal-open', 'kartal-closed',
];
const SOUNDS_URL = new URL('../assets/sounds/', import.meta.url);
const RHYTHMS_URL = new URL('../assets/rhythms/', import.meta.url);

const elements = {
  app: document.getElementById('app'),
  unsupported: document.getElementById('unsupported'),
  unsupportedDetails: document.getElementById('unsupported-details'),
  warnings: document.getElementById('warnings'),
  offlineStatus: document.getElementById('offline-status'),
  installBanner: document.getElementById('install-banner'),
  installText: document.getElementById('install-text'),
  installLater: document.getElementById('install-later'),
  installNow: document.getElementById('install-now'),
  speakerBanner: document.getElementById('speaker-banner'),
  speakerOk: document.getElementById('speaker-ok'),
  updateBanner: document.getElementById('update-banner'),
  updateNow: document.getElementById('update-now'),
  updateLater: document.getElementById('update-later'),
  top: document.getElementById('top'),
  collection: document.getElementById('collection'),
  collectionValue: document.getElementById('collection-value'),
  collectionMenu: document.getElementById('collection-menu'),
  pads: document.getElementById('pads'),
  transport: document.getElementById('transport'),
  tempoField: document.getElementById('tempo-field'),
  tempoFan: document.getElementById('tempo-fan'),
  tempoNumber: document.getElementById('tempo-number'),
  tempoRing: document.getElementById('tempo-ring'),
  tempoValue: document.getElementById('tempo-value'),
  tempoRange: document.getElementById('tempo-range'),
  tempoDown: document.getElementById('tempo-down'),
  tempoUp: document.getElementById('tempo-up'),
  menuButton: document.querySelector('.bb-menu-button'),
  menuList: document.querySelector('.bb-menu-list'),
};

// Registered right away, so that "beforeinstallprompt" is not missed.
const installHint = setupInstallHint({
  banner: elements.installBanner,
  text: elements.installText,
  later: elements.installLater,
  install: elements.installNow,
});

// Speaker tip at the first rhythm (browser only); waits for the pads.
const speakerHint = setupSpeakerHint({
  banner: elements.speakerBanner,
  ok: elements.speakerOk,
  pads: elements.pads,
  installHint,
});

function showUnsupported(missing) {
  installHint.suppress();
  speakerHint.suppress();
  elements.app.hidden = true;
  elements.unsupported.hidden = false;
  elements.unsupportedDetails.textContent = `Missing: ${missing.join(', ')}.`;
  if (isEmbeddedBrowser(missing)) showOpenInBrowser();
}

/** The link was opened inside another app (or in a private tab): explain the way out. */
function showOpenInBrowser() {
  const browser = isIOS() ? 'Safari' : /Android/.test(navigator.userAgent) ? 'Chrome' : 'your browser';
  const link = location.origin + location.pathname;
  const linkText = document.getElementById('open-in-browser-link');
  const copy = document.getElementById('open-in-browser-copy');
  for (const element of document.querySelectorAll('[data-browser-name]')) element.textContent = browser;
  linkText.textContent = link;
  document.getElementById('unsupported-old').hidden = true;
  document.getElementById('open-in-browser').hidden = false;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(link);
      copy.textContent = 'Link copied';
    } catch {
      // Not allowed here: select the link, so that it can be copied by hand.
      getSelection().selectAllChildren(linkText);
      copy.textContent = 'Please copy the selected link';
    }
  });
}

function showWarnings(warnings) {
  for (const text of warnings) {
    const alert = document.createElement('div');
    alert.className = 'alert theme-warning';
    alert.setAttribute('role', 'alert');
    alert.textContent = text;
    elements.warnings.append(alert);
  }
}

async function main() {
  const { missing, warnings } = checkCompatibility();
  if (missing.length > 0) {
    showUnsupported(missing);
    return;
  }
  showWarnings(warnings);

  // Menu: How to use, About, Report a problem, Donate
  setupMenu({
    menuButton: elements.menuButton,
    menuList: elements.menuList,
    dialogs: {
      help: document.getElementById('help-dialog'),
      about: document.getElementById('about-dialog'),
      report: document.getElementById('report-dialog'),
      donate: document.getElementById('donate-dialog'),
    },
  });

  // After "Update now": what's new in this version (only once, nothing stored).
  showReleaseNotes(document.getElementById('release-notes-dialog'));

  const engine = new AudioEngine();
  const player = new RhythmPlayer(engine);
  let controls = null;

  // Tempo controls and the beat display work before the sounds are loaded.
  const tempo = setupTempo({
    player,
    field: elements.tempoField,
    value: elements.tempoValue,
    range: elements.tempoRange,
    down: elements.tempoDown,
    up: elements.tempoUp,
    audibleTime: (time) => engine.audibleTime(time),
  });
  // 2-key macro pad (or any keyboard): start, pause, next rhythm, tap tempo
  setupKeyboard({ getControls: () => controls, tempo });
  setupBeatDisplay({
    player,
    engine,
    fan: elements.tempoFan,
    tempo: elements.tempoNumber,
    ring: elements.tempoRing,
    getBpm: () => tempo.bpm,
    getPausedRhythm: () => controls?.pausedRhythm ?? null,
  });

  // Service worker and updates
  let offlineReady = false;
  const usesServiceWorker = await registerServiceWorker({
    onOfflineReady: () => {
      offlineReady = true;
      elements.offlineStatus.textContent = 'Ready for offline use.';
    },
    onUpdateReady: (applyUpdate) => {
      // The update banner takes precedence over the other banners.
      installHint.suppress();
      speakerHint.suppress();
      elements.updateBanner.hidden = false;
      elements.updateNow.onclick = () => {
        if (controls) controls.reset();
        else player.stop();
        elements.updateNow.disabled = true;
        applyUpdate();
      };
      elements.updateLater.onclick = () => {
        elements.updateBanner.hidden = true;
      };
    },
  }).catch((error) => {
    console.error('Service worker registration failed:', error);
    return false;
  });
  if (usesServiceWorker && !offlineReady) {
    elements.offlineStatus.textContent = 'Preparing offline mode…';
  }

  // Screen stays on while the app is in the foreground.
  keepScreenAwake();

  // First touch anywhere: unlock audio (iOS).
  document.addEventListener('pointerdown', () => engine.unlock(), { once: true, capture: true });

  // Load sounds and rhythms
  let banks;
  try {
    await engine.loadSounds(SOUND_NAMES, SOUNDS_URL);
    banks = await loadRhythmBanks(RHYTHMS_URL, (name) => engine.hasSound(name));
  } catch (error) {
    console.error(error);
    showWarnings(['Could not load the sounds and rhythms. Please reload the app.']);
    return;
  }

  // Collection, pads and Pause/Restart
  controls = setupControls({
    player,
    engine,
    banks,
    top: elements.top,
    collection: elements.collection,
    collectionValue: elements.collectionValue,
    collectionMenu: elements.collectionMenu,
    pads: elements.pads,
    transport: elements.transport,
  });
}

main();
