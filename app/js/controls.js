// Connects the rhythm collection (combobox), the pads and the Pause/Restart button
// to the player. See CONCEPT.md, section 5b ("Behaviour of the controls").
//
// States:
//   idle    – nothing selected; Pause disabled; collection can be changed
//   playing – `current` plays; another pad can be queued (`pending`, starts at the
//             end of the cycle) or `current` can be marked to end with the cycle
//   paused  – halted with "Pause"; `current` stays selected; "Restart" starts it
//             again from beat 1
// The pads and the Pause/Restart button are plain buttons: this module sets
// .active / aria-pressed itself (no Bootstrap toggle).
// While a rhythm is playing or paused, the collection is locked; the header and the
// collection (`top`) are then folded away to leave more room for the pads, but only
// on screens where fewer than three pad rows would fit otherwise (phones).

const DEFAULT_BANK = '3 Kirtan Simple';

const CHECK_ICON = '<svg class="menu-item-check" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';

/**
 * @param {{
 *   player: import('./rhythm-player.js').RhythmPlayer,
 *   engine: import('./audio-engine.js').AudioEngine,
 *   banks: import('./rhythm.js').RhythmBank[],
 *   top: HTMLElement,
 *   collection: HTMLButtonElement,
 *   collectionValue: HTMLElement,
 *   collectionMenu: HTMLElement,
 *   pads: HTMLElement,
 *   transport: HTMLButtonElement,
 * }} options
 */
export function setupControls({ player, engine, banks, top, collection, collectionValue, collectionMenu, pads, transport }) {
  /** @type {'idle' | 'playing' | 'paused'} */
  let state = 'idle';
  /** @type {import('./rhythm.js').Rhythm | null} */
  let current = null;
  /** @type {import('./rhythm.js').Rhythm | null} */
  let pending = null;
  let ending = false;

  let bank = banks.find((b) => b.folder === DEFAULT_BANK) ?? banks[0];

  // ---------- Rhythm collection ----------

  for (const { folder, name } of banks) {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'menu-item';
    item.dataset.bsValue = folder;
    item.innerHTML = CHECK_ICON;
    item.prepend(name);
    if (folder === bank?.folder) item.classList.add('selected');
    collectionMenu.append(item);
  }
  collectionValue.textContent = bank?.name ?? '';

  collection.addEventListener('change.bs.combobox', (event) => {
    const selected = banks.find((b) => b.folder === event.value);
    if (!selected || selected === bank) return;
    bank = selected;
    renderPads();
  });

  // ---------- Pads ----------

  function renderPads() {
    pads.replaceChildren(...(bank?.rhythms ?? []).map((rhythm) => {
      const pad = document.createElement('button');
      pad.type = 'button';
      pad.className = 'btn-solid bb-pad';
      pad.dataset.rhythm = rhythm.id;
      const name = document.createElement('span');
      name.className = 'bb-pad-name';
      name.textContent = rhythm.name;
      const info = document.createElement('span');
      info.className = 'bb-pad-info';
      pad.append(name, info);
      pad.addEventListener('click', () => onPad(rhythm));
      return pad;
    }));
    render();
  }

  // ---------- Actions ----------

  function start(rhythm) {
    engine.unlock();
    current = rhythm;
    pending = null;
    ending = false;
    state = 'playing';
    player.play(rhythm);
  }

  function reset() {
    player.stop();
    state = 'idle';
    current = null;
    pending = null;
    ending = false;
  }

  /** Tells the player what happens at the end of the cycle. */
  function updateNext() {
    if (pending) player.next = pending;
    else if (ending) player.next = null;
    else player.next = undefined;
  }

  function onPad(rhythm) {
    if (state === 'idle') {
      start(rhythm);
    } else if (state === 'paused') {
      if (rhythm === current) reset();
      else start(rhythm);
    } else if (rhythm === current) {
      if (pending) {
        // Tapping the playing pad while another one is queued: no change, but end.
        pending = null;
        ending = true;
      } else {
        ending = !ending;
      }
      updateNext();
    } else if (rhythm === pending) {
      pending = null; // keep playing the current rhythm
      updateNext();
    } else {
      pending = rhythm;
      ending = false;
      updateNext();
    }
    render();
  }

  /** Pauses the playing rhythm at once, or starts the paused one again from beat 1. */
  function togglePause() {
    if (state === 'playing') {
      player.pause();
      state = 'paused';
      pending = null;
      ending = false;
    } else if (state === 'paused') {
      start(current);
    }
    render();
  }
  transport.addEventListener('click', togglePause);

  /** Queues the rhythm after the queued (or playing) one; after the last comes the first. */
  function queueNext() {
    if (state !== 'playing') return;
    const { rhythms } = bank;
    const next = rhythms[(rhythms.indexOf(pending ?? current) + 1) % rhythms.length];
    // Back at the playing rhythm: nothing is queued, it just keeps playing.
    pending = next === current ? null : next;
    ending = false;
    updateNext();
    render();
    showPad(next);
  }

  /** Scrolls the pad of `rhythm` into view (it was not tapped, so it may be hidden). */
  function showPad(rhythm) {
    [...pads.children].find((pad) => pad.dataset.rhythm === rhythm?.id)?.scrollIntoView({ block: 'nearest' });
  }

  player.onCycleEnd = (next) => {
    if (next === null) {
      state = 'idle';
      current = null;
    } else {
      current = next;
    }
    pending = null;
    ending = false;
    render();
  };

  // ---------- Display ----------

  function render() {
    for (const pad of pads.children) {
      const id = pad.dataset.rhythm;
      const rhythm = bank.rhythms.find((r) => r.id === id);
      const isCurrent = current?.id === id;
      const isLeaving = isCurrent && state === 'playing' && (ending || pending !== null);
      const isNext = pending?.id === id;
      pad.classList.toggle('active', isCurrent && !isLeaving);
      pad.classList.toggle('is-leaving', isLeaving);
      pad.classList.toggle('is-next', isNext);
      pad.setAttribute('aria-pressed', String(isCurrent || isNext));
      let info = `${rhythm.length} beats`;
      if (isLeaving) info = 'ends after this cycle';
      else if (isNext) info = 'starts next';
      pad.querySelector('.bb-pad-info').textContent = info;
    }

    transport.disabled = state === 'idle';
    transport.classList.toggle('active', state === 'playing');
    transport.classList.toggle('is-paused', state === 'paused');
    collection.disabled = state !== 'idle';
    updateFold();
  }

  // ---------- Folding the header ----------

  /** With the header shown, at least this many pad rows must fit, or it folds away. */
  const MIN_PAD_ROWS = 3;
  const topInner = top.firstElementChild;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  /**
   * Height the pad list would get with the header shown, measured on the real
   * layout (so it includes safe areas and warnings). The pad list takes the rest
   * of the page: whatever the top block gives up (its height and its negative
   * margin, also halfway through the transition) goes to the pads.
   */
  function padRoomUnfolded() {
    const topBox = top.getBoundingClientRect().height + parseFloat(getComputedStyle(top).marginBottom);
    return pads.getBoundingClientRect().height + topBox - topInner.scrollHeight;
  }

  /** Folds while a rhythm is selected, but only if fewer than MIN_PAD_ROWS fit otherwise. */
  function updateFold() {
    if (state === 'idle') {
      fold(false);
      return;
    }
    const style = getComputedStyle(pads);
    // The pad list's box includes its negative margins (−6 px each side), which
    // add up to one row gap: n rows fit in n × (row + gap).
    const rowStep = parseFloat(style.gridAutoRows) + parseFloat(style.rowGap);
    fold(padRoomUnfolded() < MIN_PAD_ROWS * rowStep - 0.5);
  }

  /** Folds the header and the collection away (true) or shows them again (false). */
  function fold(folded) {
    if (folded === top.classList.contains('is-folded')) return;
    top.classList.add('is-clipped');
    top.classList.toggle('is-folded', folded);
    top.inert = folded;
    // Without animation there is no transitionend (see below).
    if (!folded && reducedMotion.matches) top.classList.remove('is-clipped');
  }

  // Unfolded: let the drop-down menus overflow again once the transition is over.
  top.addEventListener('transitionend', (event) => {
    if (event.target === top && event.propertyName === 'grid-template-rows'
        && !top.classList.contains('is-folded')) {
      top.classList.remove('is-clipped');
    }
  });

  // Rotating a tablet or resizing the window can change the decision while playing.
  addEventListener('resize', updateFold);

  renderPads();

  return {
    /** Stops everything at once and resets the display (e.g. before an update). */
    reset() {
      reset();
      render();
    },
    get isPlaying() {
      return state === 'playing';
    },
    /** Keyboard: like Pause/Restart; with nothing selected, starts the first rhythm. */
    startOrPause() {
      if (state !== 'idle') {
        togglePause();
      } else if (bank?.rhythms.length) {
        start(bank.rhythms[0]);
        render();
      }
      showPad(current);
    },
    queueNext,
    /** The rhythm paused with "Pause" (shown unlit in the lotus fan), otherwise null. */
    get pausedRhythm() {
      return state === 'paused' ? current : null;
    },
  };
}
