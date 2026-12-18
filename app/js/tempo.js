// Tempo controls: slider, − / + and tap tempo. See CONCEPT.md, section 5b.
//
// The slider and − / + always set a value of BPM_AVAILABLE (the slider value is
// the index). Tap tempo sets the exact tapped value, which is played as it is;
// the slider then shows the nearest index.
//
// Tempo ramp: while a rhythm plays, a tap on the slider track (not on the thumb)
// moves the thumb to the target at once and glides the tempo there over 15 s,
// so both hands stay on the harmonium. Dragging, a tap on the thumb, − / +, tap
// tempo and the keyboard act at once. The pointer is handled here (the input has
// pointer-events: none) because iOS does not jump on a track tap.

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

/** A tap on the slider track glides to the new tempo over this time (while playing). */
const RAMP_MS = 15000;
/** How often the tempo is updated during a ramp. */
const RAMP_STEP_MS = 100;
/** A pointer within this distance of the thumb centre grabs the thumb (48 px tap area). */
const THUMB_HIT_PX = 24;
/** A pointer that moves further than this turns a tap into a drag. */
const DRAG_THRESHOLD_PX = 8;

/** A pause between two taps longer than this starts a new series. */
const TAP_RESET_MS = 2000;
/** Tap tempo uses the average of the last intervals (steady, evens out inexact taps) … */
const TAP_INTERVALS = 4;
/** … but only of the last ones while the taps get faster or slower (follows at once). */
const TAP_INTERVALS_CHANGING = 2;
/** The taps get faster or slower if the last two intervals differ this much from the two before. */
const TAP_CHANGE = 0.04;

/** Tempo of a series of taps (times in ms, at least two). @param {number[]} taps */
export function tappedBpm(taps) {
  const average = (count) => {
    const n = Math.min(count, taps.length - 1);
    return (taps[taps.length - 1] - taps[taps.length - 1 - n]) / n;
  };
  const steady = average(TAP_INTERVALS);
  if (taps.length <= TAP_INTERVALS) return 60000 / steady;
  const recent = average(TAP_INTERVALS_CHANGING);
  const before = 2 * steady - recent; // average of the two intervals before
  return 60000 / (Math.abs(recent / before - 1) > TAP_CHANGE ? recent : steady);
}

/** Index of the available value nearest to `bpm`. */
export function nearestIndex(bpm) {
  let best = 0;
  for (let i = 1; i < BPM_AVAILABLE.length; i += 1) {
    if (Math.abs(BPM_AVAILABLE[i] - bpm) < Math.abs(BPM_AVAILABLE[best] - bpm)) best = i;
  }
  return best;
}

/** Position of `bpm` on the slider scale (index, fractional between two values). */
export function fractionalIndex(bpm) {
  if (bpm <= MIN_BPM) return 0;
  if (bpm >= MAX_BPM) return BPM_AVAILABLE.length - 1;
  const upper = BPM_AVAILABLE.findIndex((value) => value >= bpm);
  const low = BPM_AVAILABLE[upper - 1];
  const high = BPM_AVAILABLE[upper];
  return upper - 1 + (bpm - low) / (high - low);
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
 *   audibleTime: (performanceTime: number) => number,
 *   onChange?: (bpm: number) => void,
 * }} options
 */
export function setupTempo({ player, field, value, range, down, up, audibleTime, onChange }) {
  let bpm = DEFAULT_BPM;
  /** Times (ms) of the current series of taps. @type {number[]} */
  let taps = [];
  /** Running tempo ramp. @type {{ from: number, to: number, start: number, timer: number } | null} */
  let ramp = null;
  /** Pointer on the slider. @type {{ id: number, startX: number, offset: number, onThumb: boolean, dragging: boolean } | null} */
  let gesture = null;
  const slider = range.closest('.form-range') ?? range.parentElement;

  /** Plays and shows `newBpm` without touching a running ramp. `tapTime`: see RhythmPlayer.setBpm. */
  function applyBpm(newBpm, tapTime) {
    bpm = Math.min(MAX_BPM, Math.max(MIN_BPM, newBpm));
    player.setBpm(bpm, tapTime);
    render();
    onChange?.(bpm);
  }

  /** Sets the tempo at once (ends a running ramp where it is). */
  function setBpm(newBpm, tapTime) {
    cancelRamp();
    applyBpm(newBpm, tapTime);
  }

  /** Glides to `target` over RAMP_MS while a rhythm plays, otherwise sets it at once. */
  function startRamp(target) {
    cancelRamp();
    if (!player.isPlaying || target === bpm) {
      applyBpm(target);
      return;
    }
    ramp = { from: bpm, to: target, start: performance.now(), timer: setInterval(stepRamp, RAMP_STEP_MS) };
    render();
  }

  function stepRamp() {
    if (!ramp) return;
    const progress = (performance.now() - ramp.start) / RAMP_MS;
    // Pause or the end of the rhythm finishes the ramp: the thumb already shows the target.
    if (progress >= 1 || !player.isPlaying) {
      finishRamp();
      return;
    }
    applyBpm(ramp.from + (ramp.to - ramp.from) * progress);
  }

  /** Jumps to the target of the running ramp. */
  function finishRamp() {
    if (!ramp) return;
    const target = ramp.to;
    cancelRamp();
    applyBpm(target);
  }

  function cancelRamp() {
    if (!ramp) return;
    clearInterval(ramp.timer);
    ramp = null;
  }

  function render() {
    // During a ramp the number counts in whole steps; the exact value is played.
    const text = ramp ? String(Math.round(bpm)) : formatBpm(bpm);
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

    // During a ramp the thumb stays on the target.
    const index = String(ramp ? nearestIndex(ramp.to) : nearestIndex(bpm));
    if (range.value !== index) {
      range.value = index;
      // Lets Bootstrap update the fill of the track (it listens to "input" and "change").
      range.dispatchEvent(new Event('change'));
    }
    const direction = ramp && (ramp.to > ramp.from ? 'rising' : 'falling');
    range.setAttribute('aria-valuetext', ramp ? `${text} BPM, ${direction} to ${ramp.to} BPM` : `${text} BPM`);
    // During a ramp the fill (and a small dot at its end) follows the tempo that
    // is played; the thumb waits faded at the target (CONCEPT.md 5b, variant A).
    // Bootstrap sets the fill from the thumb on "change"; this overrides it.
    const fill = ramp ? fractionalIndex(bpm) : Number(index);
    slider.style.setProperty('--bs-range-fill', String(fill / Number(range.max)));
    slider.classList.toggle('is-ramping', ramp !== null);
    down.disabled = bpm <= MIN_BPM;
    up.disabled = bpm >= MAX_BPM;
  }

  // ---------- Slider: pointer ----------

  /** Left edge (thumb centre at index 0) and length of the thumb's path, in px. */
  function thumbPath() {
    const rect = range.getBoundingClientRect();
    const thumb = parseFloat(getComputedStyle(range).getPropertyValue('--bs-range-thumb-width')) || 30;
    return { left: rect.left + thumb / 2, length: Math.max(0, rect.width - thumb) };
  }

  function thumbCentre() {
    const { left, length } = thumbPath();
    return left + (length * Number(range.value)) / Number(range.max);
  }

  function indexAt(x) {
    const { left, length } = thumbPath();
    const fraction = length > 0 ? (x - left) / length : 0;
    return Math.round(Math.min(1, Math.max(0, fraction)) * Number(range.max));
  }

  slider.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || range.disabled) return;
    event.preventDefault(); // no text selection; focus is set below
    range.focus({ preventScroll: true });
    slider.setPointerCapture(event.pointerId);
    taps = [];
    const offset = thumbCentre() - event.clientX;
    const onThumb = Math.abs(offset) <= THUMB_HIT_PX;
    gesture = { id: event.pointerId, startX: event.clientX, offset: onThumb ? offset : 0, onThumb, dragging: false };
    slider.classList.add('is-active');
    if (!onThumb) startRamp(BPM_AVAILABLE[indexAt(event.clientX)]);
  });

  slider.addEventListener('pointermove', (event) => {
    if (!gesture || event.pointerId !== gesture.id) return;
    if (!gesture.dragging && Math.abs(event.clientX - gesture.startX) <= DRAG_THRESHOLD_PX) return;
    // Dragging always acts at once, also when it started on the track.
    gesture.dragging = true;
    const target = BPM_AVAILABLE[indexAt(event.clientX + gesture.offset)];
    if (ramp || target !== bpm) setBpm(target);
  });

  function endGesture(event) {
    if (!gesture || event.pointerId !== gesture.id) return;
    // A tap on the thumb during a ramp: the target applies at once.
    if (event.type === 'pointerup' && gesture.onThumb && !gesture.dragging) finishRamp();
    gesture = null;
    slider.classList.remove('is-active');
  }
  slider.addEventListener('pointerup', endGesture);
  slider.addEventListener('pointercancel', endGesture);

  // ---------- Slider: keyboard, − / + ----------

  // The input reacts to the keyboard only (pointer-events: none); this acts at once.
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

  // ---------- Tap tempo ----------

  // Measured on touch-down (more exact than "click", which fires on release).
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
    // Two taps only set the tempo. From the third one on, the beat follows the taps
    // too; otherwise it would fall behind while speeding up by tapping.
    setBpm(tappedBpm(taps), taps.length > 2 ? audibleTime(time) : undefined);
  }

  setBpm(bpm);

  return {
    get bpm() {
      return bpm;
    },
    /** Tap tempo from elsewhere (js/keyboard.js); `time` is the event's timeStamp. */
    tap,
  };
}
