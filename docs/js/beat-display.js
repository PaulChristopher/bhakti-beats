// Lotus fan and blinking tempo number, driven by the audio clock (no CSS
// animation loop, so the display cannot drift away from the sound).
// See CONCEPT.md, section 5b.
//
// - Number and ring around the sun: blink on every beat, also when nothing plays
//   (then on their own clock).
// - Petals: one per beat of the rhythm; the petal of the current beat lights up.
//   No rhythm: 8 petals. Paused: the petals of the paused rhythm, unlit.

const PETAL_PATH = 'M20 1C27 14 37 38 36 62C35 82 28 94 20 95C12 94 5 82 4 62C3 38 13 14 20 1Z';
const VEIN_PATH = 'M20 12V86';
const NO_RHYTHM_PETALS = 8;
/** Number and ring are lit for this long at the start of every beat … */
const BLINK_S = 0.12;
/** … but at most for this part of the beat: at fast tempos (above 176 BPM) the
 *  flash gets shorter, so "on" stays clearly shorter than "off". */
const BLINK_MAX_FRACTION = 0.35;
/** Height of a petal wrapper; the petals radiate from its bottom (the centre of the sun). */
const WRAP_HEIGHT = 114;
/** Distance of the petal base from the bottom of the wrapper. */
const BASE_OFFSET = 50;

/** Length of a petal: the middle ones are long, the outer ones shorter, so the outline forms a cup. */
function petalLength(angle) {
  return 64 * (0.62 + 0.38 * Math.cos((angle * Math.PI) / 180));
}

/** Evenly spread angles from −half to +half. */
function spread(count, half) {
  if (count === 1) return [0];
  return Array.from({ length: count }, (_, i) => -half + (2 * half * i) / (count - 1));
}

/**
 * Layout of the fan for a number of beats, in beat order (left to right).
 * @returns {{ angle: number, width: number, length: number, back: boolean }[]}
 */
export function fanLayout(count) {
  if (count === 16) {
    // Two rings: front (even) and back (odd), alternating.
    return spread(16, 84).map((angle, i) => {
      const back = i % 2 === 1;
      return { angle, width: 30, length: petalLength(angle) * (back ? 1.14 : 0.92), back };
    });
  }
  let half = 80;
  let width = 34;
  if (count < 8) {
    half = Math.min(80, 30 + (count - 1) * 10); // 3 beats: ±50°, 4 beats: ±60°
    width = 44;
  } else if (count > 8) {
    width = Math.max(14, (34 * 8) / count);
  }
  return spread(count, half).map((angle) => ({ angle, width, length: petalLength(angle), back: false }));
}

function createPetal({ angle, width, length, back }) {
  const wrap = document.createElement('span');
  wrap.className = 'bb-petal-wrap';
  wrap.style.setProperty('--r', `${angle}deg`);
  wrap.style.width = `${width}px`;
  wrap.style.marginLeft = `${-width / 2}px`;
  wrap.innerHTML =
    `<svg class="bb-petal${back ? ' bb-petal-back' : ''}" viewBox="0 0 40 96" preserveAspectRatio="none" aria-hidden="true">`
    + `<path d="${PETAL_PATH}"/><path class="bb-petal-tip" d="${PETAL_PATH}"/><path class="bb-petal-vein" d="${VEIN_PATH}"/></svg>`;
  const svg = wrap.firstElementChild;
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', length.toFixed(1));
  svg.style.top = `${(WRAP_HEIGHT - BASE_OFFSET - length).toFixed(1)}px`;
  return { wrap, svg };
}

/**
 * @param {{
 *   player: import('./rhythm-player.js').RhythmPlayer,
 *   engine: import('./audio-engine.js').AudioEngine,
 *   fan: HTMLElement,
 *   tempo: HTMLElement,
 *   ring: HTMLElement,
 *   getBpm: () => number,
 *   getPausedRhythm: () => import('./rhythm.js').Rhythm | null,
 * }} options
 */
export function setupBeatDisplay({ player, engine, fan, tempo, ring, getBpm, getPausedRhythm }) {
  /** @type {SVGElement[]} petals in beat order */
  let petals = [];
  let petalCount = 0;
  /** @type {SVGElement[]} */
  let litPetals = [];
  let litBeat = null;
  let numberOn = false;

  // Own clock for the number while nothing plays (the audio clock may not run yet).
  let idleAnchor = performance.now();
  let idleBpm = getBpm();

  function buildFan(count) {
    if (count === petalCount) return;
    petalCount = count;
    const layout = fanLayout(count);
    const built = layout.map(createPetal);
    // Back petals are drawn first, so the front ring covers them.
    const back = built.filter((_, i) => layout[i].back).map((p) => p.wrap);
    const front = built.filter((_, i) => !layout[i].back).map((p) => p.wrap);
    fan.replaceChildren(...back, ...front);
    petals = built.map((p) => p.svg);
    litPetals = [];
    litBeat = null;
  }

  /** Lights up the given petals for one beat (beatKey changes with every beat). */
  function light(lit, beatKey) {
    if (beatKey === litBeat) return;
    litBeat = beatKey;
    for (const petal of litPetals) petal.classList.remove('is-lit');
    litPetals = lit;
    if (lit.length === 0) return;
    // Restart the fade-out animation even if the same petals light up again.
    void fan.getBoundingClientRect();
    for (const petal of lit) petal.classList.add('is-lit');
  }

  function setNumber(on) {
    if (on === numberOn) return;
    numberOn = on;
    tempo.classList.toggle('is-beat', on);
    ring.classList.toggle('is-beat', on);
  }

  /** Time on the AudioContext clock that can be heard right now. */
  function audibleTime() {
    const { context } = engine;
    if (typeof context.getOutputTimestamp === 'function') {
      const { contextTime, performanceTime } = context.getOutputTimestamp();
      if (contextTime !== undefined && performanceTime) {
        return contextTime + (performance.now() - performanceTime) / 1000;
      }
    }
    return context.currentTime - (context.outputLatency || context.baseLatency || 0);
  }

  function frame() {
    const now = performance.now();
    const bpm = getBpm();
    const blink = Math.min(BLINK_S, BLINK_MAX_FRACTION * (60 / bpm));
    if (bpm !== idleBpm) {
      // Keep the phase of the idle clock when the tempo changes.
      const beats = ((now - idleAnchor) * idleBpm) / 60000;
      idleAnchor = now - (beats * 60000) / bpm;
      idleBpm = bpm;
    }

    const playing = player.beatAt(audibleTime());
    if (playing) {
      const { rhythm, beat } = playing;
      buildFan(rhythm.length);
      const whole = Math.floor(beat);
      const petal = whole >= 1 ? petals[whole - 1] : undefined;
      if (petal) light([petal], `${rhythm.id}:${whole}`);
      else light([], null);
      setNumber(whole >= 1 && (beat - whole) * (60 / bpm) < blink);
    } else {
      buildFan(getPausedRhythm()?.length ?? NO_RHYTHM_PETALS);
      const beats = ((now - idleAnchor) * bpm) / 60000;
      light([], null);
      setNumber((beats - Math.floor(beats)) * (60 / bpm) < blink);
    }
    requestAnimationFrame(frame);
  }

  buildFan(NO_RHYTHM_PETALS);
  requestAnimationFrame(frame);
}
