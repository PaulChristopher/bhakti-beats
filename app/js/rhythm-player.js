// Plays a rhythm in a loop with exact timing ("lookahead scheduler"):
// a timer runs every 25 ms and schedules every hit of the next 100 ms on the
// AudioContext clock. Short delays of the main thread do not affect the timing.
// See CONCEPT.md, section 10.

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
    this.timer = null;
    this.output = null;
  }

  get isPlaying() {
    return this.timer !== null;
  }

  /** @param {import('./rhythm.js').Rhythm} rhythm */
  setRhythm(rhythm) {
    this.rhythm = rhythm;
  }

  start() {
    if (this.isPlaying || !this.rhythm) return;

    this.output = this.engine.createOutput();
    this.secondsPerBeat = 60 / this.bpm;
    this.cycleStart = this.engine.currentTime + START_DELAY_S;
    this.eventIndex = 0;

    this.tick();
    this.timer = setInterval(() => this.tick(), TIMER_INTERVAL_MS);
  }

  stop() {
    if (!this.isPlaying) return;
    clearInterval(this.timer);
    this.timer = null;

    // Short fade-out instead of a hard cut (avoids clicks); samples that are
    // already scheduled are silenced as well.
    const output = this.output;
    const now = this.engine.currentTime;
    output.gain.setValueAtTime(output.gain.value, now);
    output.gain.linearRampToValueAtTime(0, now + STOP_FADE_S);
    setTimeout(() => output.disconnect(), (STOP_FADE_S + 0.1) * 1000);
    this.output = null;
  }

  tick() {
    const { events, length } = this.rhythm;
    if (events.length === 0) return; // only pauses

    const horizon = this.engine.currentTime + LOOKAHEAD_S;
    for (;;) {
      const event = events[this.eventIndex];
      const time = this.cycleStart + (event.position - 1) * this.secondsPerBeat;
      if (time >= horizon) break;

      for (const sound of event.sounds) {
        this.engine.play(sound, time, this.output);
      }

      this.eventIndex += 1;
      if (this.eventIndex >= events.length) {
        // Next cycle
        this.eventIndex = 0;
        this.cycleStart += length * this.secondsPerBeat;
      }
    }
  }
}
