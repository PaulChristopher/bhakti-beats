// Loads and decodes the samples and plays them at exact times on the
// AudioContext clock. See CONCEPT.md, sections 6 and 10.

// Sounds of one group come from the same instrument (or drum head) and can never
// sound at the same time: a new hit cuts the previous one of its group.
const CHOKE_GROUPS = {
  kartal: ['kartal-open', 'kartal-closed'],
  'mridanga-small': ['mridanga-na', 'mridanga-ra', 'mridanga-ta', 'mridanga-te', 'mridanga-ti'],
  'mridanga-large': [
    'mridanga-dha', 'mridanga-dhin', 'mridanga-ga', 'mridanga-gha',
    'mridanga-gin', 'mridanga-jha', 'mridanga-ka', 'mridanga-kat',
  ],
};
/** Fade-out of a cut sound: short enough to be heard as "at once", long enough to avoid a click. */
const CHOKE_FADE_S = 0.005;

/** @type {Map<string, string>} sound name -> group */
const GROUP_OF_SOUND = new Map(
  Object.entries(CHOKE_GROUPS).flatMap(([group, names]) => names.map((name) => [name, group])),
);

export class AudioEngine {
  constructor() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.context = new AudioContextClass();
    /** @type {Map<string, AudioBuffer>} */
    this.buffers = new Map();
    /** Last scheduled voice per choke group. @type {Map<string, {source: AudioBufferSourceNode, gain: GainNode, start: number}>} */
    this.lastVoice = new Map();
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
    const gain = this.context.createGain();
    source.connect(gain);
    gain.connect(output);
    source.start(when);
    source.onended = () => gain.disconnect();

    const group = GROUP_OF_SOUND.get(name);
    if (!group) return;
    // Hits are scheduled in time order, so the last voice of the group is the one to cut.
    const previous = this.lastVoice.get(group);
    if (previous && when >= previous.start) {
      previous.gain.gain.setValueAtTime(1, when);
      previous.gain.gain.linearRampToValueAtTime(0, when + CHOKE_FADE_S);
      try {
        previous.source.stop(when + CHOKE_FADE_S);
      } catch {
        // already stopped
      }
    }
    this.lastVoice.set(group, { source, gain, start: when });
  }

  /** Forgets the voices of the choke groups (after a hard stop, their output is silenced anyway). */
  resetChoke() {
    this.lastVoice.clear();
  }
}
