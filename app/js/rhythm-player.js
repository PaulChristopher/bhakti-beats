// Plays a rhythm in a loop with exact timing ("lookahead scheduler"):
// a timer runs every 25 ms and schedules every hit of the next 150 ms on the
// AudioContext clock. Delays of the main thread shorter than that do not affect
// the timing. If the timer stalls longer, hits that are already late are skipped
// (not played at once in a burst); the rhythm continues on its grid.
// See CONCEPT.md, section 10.
//
// At the end of each cycle the player looks at `next`:
//   undefined – repeat the rhythm
//   a rhythm  – continue seamlessly with that rhythm
//   null      – end (no new hits; samples that are playing ring out)
//
// Tempo: the time of a position p (1 … length + 1) in the current cycle is
//   anchorTime + (p − anchorBeat) × secondsPerBeat.
// setBpm() moves the anchor to the end of what is already scheduled, so a new
// tempo applies from the next hit that is not scheduled yet, without a jump.
// After a series of taps the beat also moves towards the taps (setBpm with
// `tapTime`): for the length of one beat it then runs a little faster or slower
// ("catch-up", until catchUpEnd), after that in the exact tempo.
// Each anchor is also kept as a "segment" for the display (beatAt()).

const TIMER_INTERVAL_MS = 25;
const LOOKAHEAD_S = 0.15;
/** A hit more than this behind the audio clock is skipped instead of played late. */
const LATE_TOLERANCE_S = 0.02;
const START_DELAY_S = 0.05;
const STOP_FADE_S = 0.03;
/** Share of the distance between beat and tap that one tap corrects. */
const FOLLOW_GAIN = 0.7;
/** Segments older than this (behind the audio clock) are dropped. */
const SEGMENT_KEEP_S = 2;

/**
 * @typedef {object} Segment
 * @property {number} time – from this time on (AudioContext clock) the segment applies
 * @property {import('./rhythm.js').Rhythm | null} rhythm – null: the rhythm has ended
 * @property {number} anchorTime
 * @property {number} anchorBeat
 * @property {number} secondsPerBeat
 * @property {number} catchUpEnd – until this time the beat runs with catchUpSecondsPerBeat
 * @property {number} catchUpSecondsPerBeat
 */

/** Time of a beat position. @param {Omit<Segment, 'time' | 'rhythm'>} grid @param {number} beat */
function timeOfBeat(grid, beat) {
  const time = grid.anchorTime + (beat - grid.anchorBeat) * grid.catchUpSecondsPerBeat;
  if (grid.catchUpEnd > grid.anchorTime && time <= grid.catchUpEnd) return time;
  const { start, startBeat } = exactPart(grid);
  return start + (beat - startBeat) * grid.secondsPerBeat;
}

/** Beat position at a time (the reverse of timeOfBeat). @param {Omit<Segment, 'time' | 'rhythm'>} grid @param {number} time */
function beatOfTime(grid, time) {
  if (grid.catchUpEnd > grid.anchorTime && time <= grid.catchUpEnd) {
    return grid.anchorBeat + (time - grid.anchorTime) / grid.catchUpSecondsPerBeat;
  }
  const { start, startBeat } = exactPart(grid);
  return startBeat + (time - start) / grid.secondsPerBeat;
}

/** Where the exact tempo begins: at the end of the catch-up, or at the anchor without one. */
function exactPart(grid) {
  if (grid.catchUpEnd <= grid.anchorTime) return { start: grid.anchorTime, startBeat: grid.anchorBeat };
  return {
    start: grid.catchUpEnd,
    startBeat: grid.anchorBeat + (grid.catchUpEnd - grid.anchorTime) / grid.catchUpSecondsPerBeat,
  };
}

export class RhythmPlayer {
  /**
   * @param {import('./audio-engine.js').AudioEngine} engine
   */
  constructor(engine) {
    this.engine = engine;
    this.bpm = 56;
    this.secondsPerBeat = 60 / this.bpm;
    /** @type {import('./rhythm.js').Rhythm | null} */
    this.rhythm = null;
    /** @type {import('./rhythm.js').Rhythm | null | undefined} */
    this.next = undefined;
    /**
     * Called when the scheduler passes the end of a cycle and `next` was set
     * (shortly before the change can be heard).
     * @type {(rhythm: import('./rhythm.js').Rhythm | null) => void}
     */
    this.onCycleEnd = () => {};
    /** Optional debug hook: (sound, time) for every scheduled hit. */
    this.onHit = null;
    this.timer = null;
    this.output = null;
    this.anchorTime = 0;
    this.anchorBeat = 1;
    this.catchUpEnd = 0;
    this.catchUpSecondsPerBeat = this.secondsPerBeat;
    /** Everything before this time is scheduled. */
    this.scheduledUntil = 0;
    /** @type {Segment[]} */
    this.segments = [];
  }

  get isPlaying() {
    return this.timer !== null;
  }

  /**
   * Sets the tempo. While playing, it applies from the next hit that is not
   * scheduled yet (at most 150 ms ahead).
   * @param {number} bpm – any value, not rounded
   * @param {number} [tapTime] – audible time of a tap: the beat moves towards it
   */
  setBpm(bpm, tapTime) {
    if (this.isPlaying) {
      const time = Math.max(this.scheduledUntil, this.anchorTime);
      this.anchorBeat = beatOfTime(this, time);
      this.anchorTime = time;
      this.bpm = bpm;
      this.secondsPerBeat = 60 / bpm;
      this.catchUpEnd = 0;
      if (tapTime !== undefined) {
        // If the tap was exactly on a beat, the position would now be a whole number
        // plus this; the nearest beat counts, so the distance is within ± half a beat.
        const distance = (time - tapTime) / this.secondsPerBeat - this.anchorBeat;
        const shift = FOLLOW_GAIN * (distance - Math.round(distance));
        this.catchUpEnd = time + this.secondsPerBeat;
        this.catchUpSecondsPerBeat = this.secondsPerBeat / (1 + shift);
      }
      this.addSegment(time, this.rhythm);
    } else {
      this.bpm = bpm;
      this.secondsPerBeat = 60 / bpm;
    }
  }

  /**
   * Starts a rhythm at once, from beat 1. A rhythm that is playing is stopped first.
   * @param {import('./rhythm.js').Rhythm} rhythm
   */
  play(rhythm) {
    this.stop();
    this.rhythm = rhythm;
    this.next = undefined;
    this.output = this.engine.createOutput();
    this.anchorTime = this.engine.currentTime + START_DELAY_S;
    this.anchorBeat = 1;
    this.catchUpEnd = 0;
    this.eventIndex = 0;
    this.segments = [];
    this.addSegment(this.anchorTime, rhythm);

    this.timer = setInterval(() => this.tick(), TIMER_INTERVAL_MS);
    this.tick();
  }

  /** Stops playing: no new hits, the ones that can be heard ring out naturally. */
  pause() {
    this.segments = [];
    if (!this.isPlaying) return;
    this.halt();
    this.engine.cancelPending();
    this.output = null; // stays connected for the ringing samples
  }

  /** Stops at once with a short fade-out (silence, e.g. before an update). */
  stop() {
    this.segments = [];
    if (!this.isPlaying) return;
    this.halt();

    // Short fade-out instead of a hard cut (avoids clicks); samples that are
    // already scheduled are silenced as well.
    const output = this.output;
    const now = this.engine.currentTime;
    output.gain.setValueAtTime(output.gain.value, now);
    output.gain.linearRampToValueAtTime(0, now + STOP_FADE_S);
    setTimeout(() => output.disconnect(), (STOP_FADE_S + 0.1) * 1000);
    this.output = null;
    this.engine.resetChoke();
  }

  /** Stops scheduling; what is already scheduled still plays. */
  halt() {
    clearInterval(this.timer);
    this.timer = null;
    this.next = undefined;
  }

  /**
   * Rhythm and beat position (1 … length + 1, fractional) that can be heard at
   * a time on the AudioContext clock, or null if nothing plays then.
   * Before the first hit the beat is below 1.
   * @param {number} time
   * @returns {{ rhythm: import('./rhythm.js').Rhythm, beat: number } | null}
   */
  beatAt(time) {
    const { segments } = this;
    if (segments.length === 0) return null;
    let segment = segments[0];
    for (const s of segments) {
      if (s.time > time) break;
      segment = s;
    }
    if (!segment.rhythm) return null;
    return { rhythm: segment.rhythm, beat: beatOfTime(segment, time) };
  }

  /** @param {number} time @param {import('./rhythm.js').Rhythm | null} rhythm */
  addSegment(time, rhythm) {
    this.segments.push({
      time,
      rhythm,
      anchorTime: this.anchorTime,
      anchorBeat: this.anchorBeat,
      secondsPerBeat: this.secondsPerBeat,
      catchUpEnd: this.catchUpEnd,
      catchUpSecondsPerBeat: this.catchUpSecondsPerBeat,
    });
  }

  /** @param {number} position */
  timeOf(position) {
    return timeOfBeat(this, position);
  }

  tick() {
    const now = this.engine.currentTime;
    const horizon = now + LOOKAHEAD_S;
    this.scheduledUntil = Math.max(this.scheduledUntil, horizon);
    while (this.segments.length > 1 && this.segments[1].time < now - SEGMENT_KEEP_S) {
      this.segments.shift();
    }

    for (;;) {
      const { events, length } = this.rhythm;
      const event = events[this.eventIndex];
      if (event) {
        const time = this.timeOf(event.position);
        if (time >= horizon) return;
        if (time >= now - LATE_TOLERANCE_S) {
          for (const sound of event.sounds) {
            this.engine.play(sound, time, this.output);
            this.onHit?.(sound, time);
          }
        }
        this.eventIndex += 1;
        continue;
      }

      // End of the cycle
      const cycleEnd = this.timeOf(length + 1);
      if (cycleEnd >= horizon) return;
      this.anchorTime = cycleEnd;
      this.anchorBeat = 1;
      this.eventIndex = 0;
      if (this.next === undefined) {
        this.addSegment(cycleEnd, this.rhythm);
        continue;
      }

      const next = this.next;
      this.next = undefined;
      if (next === null) {
        // Ring out: the output stays connected; a new play() creates a new one.
        this.addSegment(cycleEnd, null);
        this.halt();
        this.output = null;
        this.onCycleEnd(null);
        return;
      }
      this.rhythm = next;
      this.addSegment(cycleEnd, next);
      this.onCycleEnd(next);
    }
  }
}
