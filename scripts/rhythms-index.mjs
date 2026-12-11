// Writes app/assets/rhythms/index.json: the list of all rhythm banks (folders)
// and their rhythm files. GitHub Pages cannot list folders, so the app reads
// this file instead. See CONCEPT.md, section 5a.
//
// Folder names: "<number> <Name>", e.g. "3 Kirtan Simple" (number = order in the
// list, shown without the number). File names: "<number>.json" (number = order
// of the pads). Every rhythm file is checked; on errors the script stops.
//
// Run by `npm run build` (first step) and by `npm run rhythms`.
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const rhythmsDir = join(root, 'app', 'assets', 'rhythms');
const soundsDir = join(root, 'app', 'assets', 'sounds');

const BANK_PATTERN = /^(\d+)\s+(\S.*)$/;
const FILE_PATTERN = /^(\d+)\.json$/;

const knownSounds = new Set(
  readdirSync(soundsDir).filter((f) => f.endsWith('.wav')).map((f) => f.slice(0, -'.wav'.length)),
);

const errors = [];

function checkRhythm(path, label) {
  let json;
  try {
    json = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    errors.push(`${label}: invalid JSON (${error.message})`);
    return;
  }
  const length = Number(json?.meta?.length);
  if (!json?.meta?.name) errors.push(`${label}: "meta.name" is missing`);
  if (!Number.isFinite(length) || length <= 0) errors.push(`${label}: invalid "meta.length"`);
  if (!json.beats || typeof json.beats !== 'object') {
    errors.push(`${label}: "beats" is missing`);
    return;
  }
  for (const [key, sounds] of Object.entries(json.beats)) {
    const position = Number(key);
    if (!Number.isFinite(position) || position < 1 || position >= length + 1) {
      errors.push(`${label}: position "${key}" is outside 1 … ${length}`);
    }
    if (!Array.isArray(sounds)) {
      errors.push(`${label}: position "${key}" has no list of sounds`);
      continue;
    }
    for (const sound of sounds) {
      if (!knownSounds.has(sound)) {
        errors.push(`${label}: unknown sound ${JSON.stringify(sound)} at position "${key}" (use sound names, not numbers)`);
      }
    }
  }
}

const banks = [];
for (const folder of readdirSync(rhythmsDir)) {
  if (!statSync(join(rhythmsDir, folder)).isDirectory()) continue;
  const match = BANK_PATTERN.exec(folder);
  if (!match) {
    errors.push(`Folder "${folder}": name must be "<number> <Name>"`);
    continue;
  }
  const files = [];
  for (const file of readdirSync(join(rhythmsDir, folder))) {
    const fileMatch = FILE_PATTERN.exec(file);
    if (!fileMatch) {
      errors.push(`${folder}/${file}: name must be "<number>.json"`);
      continue;
    }
    checkRhythm(join(rhythmsDir, folder, file), `${folder}/${file}`);
    files.push({ file, order: Number(fileMatch[1]) });
  }
  if (files.length === 0) {
    errors.push(`Folder "${folder}" contains no rhythms`);
    continue;
  }
  files.sort((a, b) => a.order - b.order);
  banks.push({ folder, name: match[2], order: Number(match[1]), files: files.map((f) => f.file) });
}
banks.sort((a, b) => a.order - b.order);

if (errors.length > 0) {
  console.error(`Rhythms: ${errors.length} error(s), index.json not written:`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

const index = { banks: banks.map(({ folder, name, files }) => ({ folder, name, files })) };
writeFileSync(join(rhythmsDir, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
const count = banks.reduce((sum, bank) => sum + bank.files.length, 0);
console.log(`Rhythms: ${banks.length} banks, ${count} rhythms -> app/assets/rhythms/index.json`);
