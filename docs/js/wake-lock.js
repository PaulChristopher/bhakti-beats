// Keeps the screen on while the app is in the foreground – also when nothing
// is playing. See CONCEPT.md, section 10.
//
// The system releases the lock when the app goes to the background; it is
// requested again when the app becomes visible. Some browsers only grant it
// after a user interaction, so it is also requested on the first touch
// or key press.
//
// TODO: Fallback for iOS versions where Wake Lock does not work in installed
// PWAs (hidden, muted, looping video). Test on real devices first.

let sentinel = null;
let requesting = false;

async function acquire() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible') return;
  if (sentinel || requesting) return;

  requesting = true;
  try {
    sentinel = await navigator.wakeLock.request('screen');
    sentinel.addEventListener('release', () => {
      sentinel = null;
    });
  } catch (error) {
    // Not allowed yet (e.g. no user interaction) or not supported in this context.
    console.info('Wake Lock not granted:', error.message);
  } finally {
    requesting = false;
  }
}

export function keepScreenAwake() {
  acquire();
  document.addEventListener('visibilitychange', acquire);
  document.addEventListener('pointerdown', acquire, { once: true, capture: true });
  document.addEventListener('keyup', acquire, { once: true, capture: true });
}
