// Speaker tip: phone speakers play little of the deep mridanga bass.
// See CONCEPT.md, section 9.
//
// - Shown once per visit, at the first tap on a rhythm pad, only in the
//   browser (the installed app never shows it; nothing is stored).
// - Only one banner at a time: update banner > speaker tip > install hint.
//   While the tip is shown, the install hint waits and comes back after
//   "Got it" (unless it was closed with "Not now" before).

import { isStandalone } from './compat.js';

/**
 * @param {object} elements
 * @param {HTMLElement} elements.banner
 * @param {HTMLButtonElement} elements.ok
 * @param {HTMLElement} elements.pads – container of the rhythm pads
 * @param {{ setBlocked: (blocked: boolean) => void }} elements.installHint
 * @returns {{ suppress: () => void }} suppress – never show the tip in this visit
 */
export function setupSpeakerHint({ banner, ok, pads, installHint }) {
  let done = isStandalone();

  const close = () => {
    if (banner.hidden) return;
    banner.hidden = true;
    installHint.setBlocked(false);
  };

  pads.addEventListener('click', (event) => {
    if (done || !event.target.closest('.bb-pad')) return;
    done = true;
    installHint.setBlocked(true);
    banner.hidden = false;
  });

  ok.addEventListener('click', close);

  return {
    suppress() {
      done = true;
      banner.hidden = true;
    },
  };
}
