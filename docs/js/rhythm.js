// Reads a rhythm description (JSON). See CONCEPT.md, section 5a.
//
// Keys in "beats" are positions as strings, also with decimals ("1", "1.5", "2.25").
// Valid positions: 1 <= position < length + 1.

/**
 * @typedef {{ position: number, sounds: string[] }} RhythmEvent
 * @typedef {{ id: string, name: string, description: string, length: number, events: RhythmEvent[] }} Rhythm
 * @typedef {{ folder: string, name: string, rhythms: Rhythm[] }} RhythmBank
 */

/**
 * @param {object} json – parsed rhythm file
 * @param {(name: string) => boolean} isKnownSound
 * @returns {Rhythm}
 */
export function parseRhythm(json, isKnownSound) {
  const meta = json.meta ?? {};
  const length = Number(meta.length);
  if (!Number.isFinite(length) || length <= 0) {
    throw new Error(`Rhythm "${meta.name}": invalid length "${meta.length}"`);
  }

  const events = [];
  for (const [key, sounds] of Object.entries(json.beats ?? {})) {
    const position = Number(key);
    if (!Number.isFinite(position) || position < 1 || position >= length + 1) {
      console.warn(`Rhythm "${meta.name}": position "${key}" is outside 1 … ${length} and is skipped.`);
      continue;
    }
    if (!Array.isArray(sounds)) {
      console.warn(`Rhythm "${meta.name}": position "${key}" has no list of sounds and is skipped.`);
      continue;
    }
    const known = sounds.filter((name) => {
      if (isKnownSound(name)) return true;
      console.warn(`Rhythm "${meta.name}": unknown sound "${name}" at position "${key}" is skipped.`);
      return false;
    });
    if (known.length > 0) {
      events.push({ position, sounds: known });
    }
  }
  events.sort((a, b) => a.position - b.position);

  return {
    id: '',
    name: String(meta.name ?? ''),
    description: String(meta.description ?? ''),
    length,
    events,
  };
}

/**
 * @param {string|URL} url
 * @param {(name: string) => boolean} isKnownSound
 * @returns {Promise<Rhythm>}
 */
export async function loadRhythm(url, isKnownSound) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Could not load rhythm ${url} (${response.status})`);
  return parseRhythm(await response.json(), isKnownSound);
}

/**
 * Loads all rhythm banks listed in index.json (written by scripts/rhythms-index.mjs).
 * A rhythm that cannot be loaded is skipped with a warning.
 * @param {URL} baseUrl – folder that contains index.json and the bank folders
 * @param {(name: string) => boolean} isKnownSound
 * @returns {Promise<RhythmBank[]>}
 */
export async function loadRhythmBanks(baseUrl, isKnownSound) {
  const response = await fetch(new URL('index.json', baseUrl));
  if (!response.ok) throw new Error(`Could not load the list of rhythms (${response.status})`);
  const { banks } = await response.json();

  return Promise.all(banks.map(async ({ folder, name, files }) => {
    const rhythms = await Promise.all(files.map(async (file) => {
      const url = new URL(`${encodeURIComponent(folder)}/${encodeURIComponent(file)}`, baseUrl);
      try {
        const rhythm = await loadRhythm(url, isKnownSound);
        rhythm.id = `${folder}/${file}`;
        return rhythm;
      } catch (error) {
        console.warn(`Rhythm "${folder}/${file}" is skipped:`, error);
        return null;
      }
    }));
    return { folder, name, rhythms: rhythms.filter(Boolean) };
  }));
}
