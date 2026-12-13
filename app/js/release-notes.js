// "What's new" dialog: shown once after an update, never after the first
// installation. See CONCEPT.md, section 7a.
//
// Nothing is stored. Only the old version knows that an update happens: after
// "Update now" it reloads the page with "?updated-from=<old version>"
// (sw-register.js). The new version reads this parameter, removes it from the
// address at once (so a reload shows nothing) and shows the notes of all
// versions after the old one, newest first, from release-notes.html.
import { Dialog } from '../vendor/bootstrap/js/bootstrap.bundle.min.js';
import { APP_VERSION } from './version.js';
import { watchOverflow } from './menu.js';

const UPDATED_FROM_PARAM = 'updated-from';
const NOTES_URL = new URL('../release-notes.html', import.meta.url);

/** Compares "x.y.z" versions numerically: < 0, 0 or > 0. */
function compareVersions(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * Address with "updated-from=<version>" added; the rest stays as it is
 * (URLSearchParams would turn "?sw" into "?sw=").
 */
export function addUpdatedFrom(href, version) {
  const url = new URL(href);
  const param = `${UPDATED_FROM_PARAM}=${encodeURIComponent(version)}`;
  url.search = url.search ? `${url.search}&${param}` : `?${param}`;
  return url.href;
}

/** Reads the parameter and removes it from the address without reloading. */
function takeUpdatedFrom() {
  const from = new URLSearchParams(location.search).get(UPDATED_FROM_PARAM);
  if (from === null) return null;
  const rest = location.search.slice(1).split('&')
    .filter((part) => part.split('=')[0] !== UPDATED_FROM_PARAM);
  const url = new URL(location.href);
  url.search = rest.length > 0 ? `?${rest.join('&')}` : '';
  history.replaceState(history.state, '', url);
  return /^\d+(\.\d+)*$/.test(from) ? from : null;
}

/**
 * @param {HTMLDialogElement} dialog – #release-notes-dialog
 */
export async function showReleaseNotes(dialog) {
  const from = takeUpdatedFrom();
  if (!from || compareVersions(from, APP_VERSION) >= 0) return;

  let sections;
  try {
    const response = await fetch(NOTES_URL);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const doc = new DOMParser().parseFromString(await response.text(), 'text/html');
    sections = [...doc.querySelectorAll('section[data-version]')]
      .filter((section) => {
        const version = section.dataset.version;
        return compareVersions(version, from) > 0 && compareVersions(version, APP_VERSION) <= 0;
      })
      .sort((a, b) => compareVersions(b.dataset.version, a.dataset.version));
  } catch (error) {
    console.warn('Release notes could not be loaded:', error);
    return;
  }
  if (sections.length === 0) return;

  const body = dialog.querySelector('.dialog-body');
  body.replaceChildren(...sections.map((section) => {
    const block = document.createElement('div');
    block.className = 'bb-release';
    const label = document.createElement('p');
    label.className = 'bb-release-version';
    label.textContent = `Version ${section.dataset.version}`;
    block.append(label, ...[...section.childNodes].map((node) => document.importNode(node, true)));
    return block;
  }));
  watchOverflow(body);
  Dialog.getOrCreateInstance(dialog).show();
  body.scrollTop = 0;
}
