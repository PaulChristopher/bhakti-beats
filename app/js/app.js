// Bhakti Beats – entry point.
//
// Bootstrap is imported first: its click handler for data-bs-toggle="button"
// is registered on the document before ours, so our handler sees the new state.
import '../vendor/bootstrap/js/bootstrap.bundle.min.js';

import { checkCompatibility } from './compat.js';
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
  playToggle: document.getElementById('play-toggle'),
  offlineStatus: document.getElementById('offline-status'),
  updateBanner: document.getElementById('update-banner'),
  updateNow: document.getElementById('update-now'),
  updateLater: document.getElementById('update-later'),
};

function showUnsupported(missing) {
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

function setButtonLabel(playing) {
  elements.playToggle.textContent = playing ? 'Stop' : 'Play';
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
    elements.playToggle.textContent = 'Could not load sounds';
    return;
  }

  setButtonLabel(false);
  elements.playToggle.disabled = false;

  // Bootstrap toggles .active and aria-pressed before this handler runs (see import above).
  document.addEventListener('click', async (event) => {
    if (!event.target.closest('#play-toggle')) return;
    const pressed = elements.playToggle.getAttribute('aria-pressed') === 'true';
    if (pressed) {
      await engine.unlock();
      player.start();
    } else {
      player.stop();
    }
    setButtonLabel(pressed);
  });
}

main();
