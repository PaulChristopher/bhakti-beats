// Loads and decodes the samples and plays them at exact times on the
// AudioContext clock. See CONCEPT.md, sections 6 and 10.

export class AudioEngine {
  constructor() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.context = new AudioContextClass();
    /** @type {Map<string, AudioBuffer>} */
    this.buffers = new Map();
  }

  /**
   * Loads all samples completely via fetch() and decodes them.
   * (No <audio> element, so no range requests the offline cache could not serve.)
   * @param {string[]} names – sound names, i.e. file names without ".wav"
   * @param {string} baseUrl – folder that contains the WAV files
   */
  async loadSounds(names, baseUrl) {
    await Promise.all(names.map(async (name) => {
      const response = await fetch(new URL(`${name}.wav`, baseUrl));
      if (!response.ok) throw new Error(`Could not load sound "${name}" (${response.status})`);
      const data = await response.arrayBuffer();
      this.buffers.set(name, await this.context.decodeAudioData(data));
    }));
  }

  hasSound(name) {
    return this.buffers.has(name);
  }

  /**
   * Must be called from a user interaction (iOS requires a touch before audio can play).
   */
  unlock() {
    // iOS: play even when the silent switch is on.
    if ('audioSession' in navigator) {
      try {
        navigator.audioSession.type = 'playback';
      } catch (error) {
        console.info('Audio session type not set:', error.message);
      }
    }
    if (this.context.state !== 'running') {
      return this.context.resume();
    }
    return Promise.resolve();
  }

  get currentTime() {
    return this.context.currentTime;
  }

  /** Creates a gain node as output for one playback session (used for a soft stop). */
  createOutput() {
    const gain = this.context.createGain();
    gain.connect(this.context.destination);
    return gain;
  }

  /**
   * Plays a sample at an exact time.
   * @param {string} name
   * @param {number} when – time on the AudioContext clock (seconds)
   * @param {AudioNode} output
   */
  play(name, when, output) {
    const buffer = this.buffers.get(name);
    if (!buffer) return;
    const source = this.context.createBufferSource();
    source.buffer = buffer;
    source.connect(output);
    source.start(when);
  }
}
