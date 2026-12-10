// Bhakti Beats – entry point.
//
// Bootstrap is imported first: its click handler for data-bs-toggle="button"
// is registered on the document before ours, so our handlers see the new state.
import '../vendor/bootstrap/js/bootstrap.bundle.min.js';

import { checkCompatibility } from './compat.js';
import { setupInstallHint } from './install-hint.js';
import { registerServiceWorker } from './sw-register.js';
import { keepScreenAwake } from './wake-lock.js';
import { AudioEngine } from './audio-engine.js';
import { loadRhythm } from './rhythm.js';
import { RhythmPlayer } from './rhythm-player.js';

const SOUND_NAMES = [
  'mridanga-dha', 'mridanga-dhin', 'mridanga-ga', 'mridanga-gha', 'mridanga-gin',
  'mridanga-jha', 'mridanga-ka', 'mridanga-kat', 'mridanga-na', 'mridanga-ra',
  'mridanga-ta', 'mridanga-te', 'mridanga-ti',
  'kartal-open', 'kartal-closed',
];
const SOUNDS_URL = new URL('../assets/sounds/', import.meta.url);
const RHYTHM_URL = new URL('../assets/rhythms/0.json', import.meta.url);
const BPM = 80;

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
  updateBanner: document.getElementById('update-banner'),
  updateNow: document.getElementById('update-now'),
  updateLater: document.getElementById('update-later'),
};

// Registered right away, so that "beforeinstallprompt" is not missed.
const installHint = setupInstallHint({
  banner: elements.installBanner,
  text: elements.installText,
  later: elements.installLater,
  install: elements.installNow,
});

function showUnsupported(missing) {
  installHint.suppress();
  elements.app.hidden = true;
  elements.unsupported.hidden = false;
  elements.unsupportedDetails.textContent = `Missing: ${missing.join(', ')}.`;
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

  const engine = new AudioEngine();
  const player = new RhythmPlayer(engine);
  player.bpm = BPM;

  // Service worker and updates
  let offlineReady = false;
  const usesServiceWorker = await registerServiceWorker({
    onOfflineReady: () => {
      offlineReady = true;
      elements.offlineStatus.textContent = 'Ready for offline use.';
    },
    onUpdateReady: (applyUpdate) => {
      // The update banner takes precedence over the install hint.
      installHint.suppress();
      elements.updateBanner.hidden = false;
      elements.updateNow.onclick = () => {
        player.stop();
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

  // Load sounds and rhythm
  try {
    await engine.loadSounds(SOUND_NAMES, SOUNDS_URL);
    player.setRhythm(await loadRhythm(RHYTHM_URL, (name) => engine.hasSound(name)));
  } catch (error) {
    console.error(error);
    showWarnings(['Could not load the sounds. Please reload the app.']);
    return;
  }

  // The controls (pads, Play/Stop, tempo) are connected to the player in the next step.
}

main();
