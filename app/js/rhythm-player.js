// Plays a rhythm in a loop with exact timing ("lookahead scheduler"):
// a timer runs every 25 ms and schedules every hit of the next 100 ms on the
// AudioContext clock. Short delays of the main thread do not affect the timing.
// See CONCEPT.md, section 10.
//
// At the end of each cycle the player looks at `next`:
//   undefined – repeat the rhythm
//   a rhythm  – continue seamlessly with that rhythm
//   null      – end (no new hits; samples that are playing ring out)

const TIMER_INTERVAL_MS = 25;
const LOOKAHEAD_S = 0.1;
const START_DELAY_S = 0.05;
const STOP_FADE_S = 0.03;

export class RhythmPlayer {
  /**
   * @param {import('./audio-engine.js').AudioEngine} engine
   */
  constructor(engine) {
    this.engine = engine;
    this.bpm = 80;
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
  }

  get isPlaying() {
    return this.timer !== null;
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
    this.secondsPerBeat = 60 / this.bpm;
    this.cycleStart = this.engine.currentTime + START_DELAY_S;
    this.eventIndex = 0;

    this.tick();
    this.timer = setInterval(() => this.tick(), TIMER_INTERVAL_MS);
  }

  /** Stops at once with a short fade-out. */
  stop() {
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

  tick() {
    const horizon = this.engine.currentTime + LOOKAHEAD_S;
    for (;;) {
      const { events, length } = this.rhythm;
      const event = events[this.eventIndex];
      if (event) {
        const time = this.cycleStart + (event.position - 1) * this.secondsPerBeat;
        if (time >= horizon) return;
        for (const sound of event.sounds) {
          this.engine.play(sound, time, this.output);
          this.onHit?.(sound, time);
        }
        this.eventIndex += 1;
        continue;
      }

      // End of the cycle
      const cycleEnd = this.cycleStart + length * this.secondsPerBeat;
      if (cycleEnd >= horizon) return;
      this.cycleStart = cycleEnd;
      this.eventIndex = 0;
      if (this.next === undefined) continue;

      const next = this.next;
      this.next = undefined;
      if (next === null) {
        // Ring out: the output stays connected; a new play() creates a new one.
        this.halt();
        this.output = null;
        this.onCycleEnd(null);
        return;
      }
      this.rhythm = next;
      this.onCycleEnd(next);
    }
  }
}
