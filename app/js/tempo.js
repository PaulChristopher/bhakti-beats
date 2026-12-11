// Tempo controls: slider, − / + and tap tempo. See CONCEPT.md, section 5b.
//
// The slider and − / + always set a value of BPM_AVAILABLE (the slider value is
// the index). Tap tempo sets the exact tapped value, which is played as it is;
// the slider then shows the nearest index.

export const BPM_AVAILABLE = [
  40, 42, 44, 46, 48, 50, 52, 54, 56, 58,
  60, 63, 66, 69,
  72, 76, 80, 84, 88, 92, 96, 100, 104, 108, 112, 116, 120,
  126, 132, 138,
  144, 152, 160, 168, 176, 184, 192, 200, 208,
];
export const DEFAULT_BPM = 56; // kirtans always start slowly
export const MIN_BPM = BPM_AVAILABLE[0];
export const MAX_BPM = BPM_AVAILABLE[BPM_AVAILABLE.length - 1];

/** A pause between two taps longer than this starts a new series. */
const TAP_RESET_MS = 2000;
/** Tap tempo uses the average of the last intervals. */
const TAP_INTERVALS = 4;

/** Index of the available value nearest to `bpm`. */
export function nearestIndex(bpm) {
  let best = 0;
  for (let i = 1; i < BPM_AVAILABLE.length; i += 1) {
    if (Math.abs(BPM_AVAILABLE[i] - bpm) < Math.abs(BPM_AVAILABLE[best] - bpm)) best = i;
  }
  return best;
}

/** Next available value below `bpm` (or the lowest one). */
export function stepDown(bpm) {
  return BPM_AVAILABLE.findLast((value) => value < bpm) ?? MIN_BPM;
}

/** Next available value above `bpm` (or the highest one). */
export function stepUp(bpm) {
  return BPM_AVAILABLE.find((value) => value > bpm) ?? MAX_BPM;
}

/** "108", or "122.3" for a tapped value ("120.0" is shown as "120"). */
export function formatBpm(bpm) {
  const text = bpm.toFixed(1);
  return text.endsWith('.0') ? text.slice(0, -2) : text;
}

/**
 * @param {{
 *   player: import('./rhythm-player.js').RhythmPlayer,
 *   field: HTMLElement,
 *   value: HTMLElement,
 *   range: HTMLInputElement,
 *   down: HTMLButtonElement,
 *   up: HTMLButtonElement,
 *   onChange?: (bpm: number) => void,
 * }} options
 */
export function setupTempo({ player, field, value, range, down, up, onChange }) {
  let bpm = DEFAULT_BPM;
  /** Times (ms) of the current series of taps. @type {number[]} */
  let taps = [];

  function setBpm(newBpm) {
    bpm = Math.min(MAX_BPM, Math.max(MIN_BPM, newBpm));
    player.setBpm(bpm);
    render();
    onChange?.(bpm);
  }

  function render() {
    const text = formatBpm(bpm);
    // The whole number stays centred; a decimal hangs small at its right (it would
    // not fit inside the ring at full size).
    const [whole, decimal] = text.split('.');
    value.textContent = whole;
    if (decimal) {
      const small = document.createElement('span');
      small.className = 'bb-tempo-decimal';
      small.textContent = `.${decimal}`;
      value.append(small);
    }
    field.style.setProperty('--beat', `${60 / bpm}s`);
    field.setAttribute('aria-label', `Set tempo: tap the field in time, currently ${text} BPM`);

    const index = String(nearestIndex(bpm));
    if (range.value !== index) {
      range.value = index;
      // Lets Bootstrap update the fill of the track (it listens to "input" and "change").
      range.dispatchEvent(new Event('change'));
    }
    range.setAttribute('aria-valuetext', `${text} BPM`);
    down.disabled = bpm <= MIN_BPM;
    up.disabled = bpm >= MAX_BPM;
  }

  range.addEventListener('input', () => {
    taps = [];
    setBpm(BPM_AVAILABLE[Number(range.value)]);
  });
  down.addEventListener('click', () => {
    taps = [];
    setBpm(stepDown(bpm));
  });
  up.addEventListener('click', () => {
    taps = [];
    setBpm(stepUp(bpm));
  });

  // Tap tempo: measured on touch-down (more exact than "click", which fires on release).
  field.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    tap(event.timeStamp);
  });
  // Keyboard: Enter / Space on the focused field count as taps.
  field.addEventListener('keydown', (event) => {
    if (event.repeat || (event.key !== 'Enter' && event.key !== ' ')) return;
    event.preventDefault();
    tap(event.timeStamp);
  });

  function tap(time) {
    const last = taps[taps.length - 1];
    if (last === undefined || time - last > TAP_RESET_MS) {
      taps = [time];
      return;
    }
    taps.push(time);
    if (taps.length > TAP_INTERVALS + 1) taps.shift();
    const average = (taps[taps.length - 1] - taps[0]) / (taps.length - 1);
    setBpm(60000 / average);
  }

  setBpm(bpm);

  return {
    get bpm() {
      return bpm;
    },
  };
}
