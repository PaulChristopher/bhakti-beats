// Keyboard control, made for a 2-key macro pad on the bellows of the harmonium.
// See CONCEPT.md, section 5b ("Keyboard").
//
//   Page Down / A – nothing playing: starts at once (on key down)
//                   playing, short press: pause (on release)
//                   playing, held: queues the next rhythm for the end of the cycle
//   Page Up / B   – tap tempo (on key down)
//
// Page Down / Page Up are the main keys. A / B are only supported because some
// pads send them by default; other pads may send other keys.
// The arrow keys keep their normal function (combobox, slider, scrolling).

/** Holding the key this long is a long press; it acts without waiting for the release. */
const LONG_PRESS_MS = 500;

/** @type {Record<string, 'play' | 'tempo'>} */
const ACTION_OF_KEY = { pagedown: 'play', a: 'play', pageup: 'tempo', b: 'tempo' };

/**
 * @param {{
 *   getControls: () => ReturnType<typeof import('./controls.js').setupControls> | null,
 *   tempo: { tap: (time: number) => void },
 * }} options – getControls returns null until the sounds and rhythms are loaded
 */
export function setupKeyboard({ getControls, tempo }) {
  /** Handled keys that are down, to ignore the key repeat. @type {Set<string>} */
  const held = new Set();
  /** Press of the play key that can still become short or long. @type {{ key: string, timer: number } | null} */
  let press = null;

  function cancelPress() {
    if (press) clearTimeout(press.timer);
    press = null;
  }

  function releaseAll() {
    cancelPress();
    held.clear();
  }

  function onPlayKey(key) {
    const controls = getControls();
    if (!controls || press) return;
    if (!controls.isPlaying) {
      controls.startOrPause();
      return;
    }
    press = {
      key,
      timer: setTimeout(() => {
        press = null;
        controls.queueNext();
      }, LONG_PRESS_MS),
    };
  }

  // Capture phase: otherwise Page Up / Page Down would also move the focused
  // tempo slider or scroll the pads.
  window.addEventListener('keydown', (event) => {
    const key = event.key?.toLowerCase();
    if (!Object.hasOwn(ACTION_OF_KEY, key ?? '')) return;
    if (event.ctrlKey || event.altKey || event.metaKey || isOverlayOpen()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.repeat || held.has(key)) return;
    held.add(key);
    if (ACTION_OF_KEY[key] === 'tempo') tempo.tap(event.timeStamp);
    else onPlayKey(key);
  }, { capture: true });

  window.addEventListener('keyup', (event) => {
    const key = event.key?.toLowerCase();
    if (!held.delete(key)) return;
    if (press?.key !== key) return;
    cancelPress();
    // The rhythm may have ended by itself in the meantime: do not start it again.
    const controls = getControls();
    if (controls?.isPlaying) controls.startOrPause();
  }, { capture: true });

  // The release of a key is not reported while the app is in the background.
  window.addEventListener('blur', releaseAll);
  document.addEventListener('visibilitychange', releaseAll);
}

/** A dialog or a drop-down menu is open: the keys belong to it. */
function isOverlayOpen() {
  return document.querySelector('dialog[open], [aria-expanded="true"]') !== null;
}
