// Browser keyboard input: maps KeyboardEvent.code to game input keys.
// Held keys (movement + fire) stay true between keydown and keyup.
// Edge keys (dash/start/restart/pause) fire once and auto-clear on the
// next get() call. Arrows and Space are preventDefault-ed so the page
// never scrolls while playing.

// code -> held input key.
const HELD = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  Space: 'fire',
  KeyF: 'focus',
};

// Enter doubles as start and restart.
const EDGE = {
  ShiftLeft: ['dash'],
  ShiftRight: ['dash'],
  Enter: ['start', 'restart'],
  KeyP: ['pause'],
  KeyX: ['bomb'],
  KeyM: ['mute'],
};

/**
 * Create a keyboard input controller bound to a target.
 * @param {object} [target=window] EventTarget-like object with
 *   addEventListener/removeEventListener (defaults to window).
 * @returns {{ get: () => object, dispose: () => void }}
 *   get() -> { left, right, up, down, fire, dash, start, restart, pause };
 *   edge keys are true once and cleared by the next get() call.
 */
export function createInput(target = window) {
  const held = { left: false, right: false, up: false, down: false, fire: false, focus: false };
  const edge = { dash: false, start: false, restart: false, pause: false, bomb: false, mute: false };

  function onKeyDown(e) {
    const heldKey = HELD[e.code];
    if (heldKey !== undefined) {
      e.preventDefault();
      held[heldKey] = true;
      return;
    }
    const edgeKeys = EDGE[e.code];
    if (edgeKeys !== undefined && !e.repeat) {
      for (const k of edgeKeys) edge[k] = true;
    }
  }

  function onKeyUp(e) {
    const heldKey = HELD[e.code];
    if (heldKey !== undefined) {
      e.preventDefault();
      held[heldKey] = false;
    }
  }

  function get() {
    const out = {
      left: held.left,
      right: held.right,
      up: held.up,
      down: held.down,
      fire: held.fire,
      focus: held.focus,
      dash: edge.dash,
      start: edge.start,
      restart: edge.restart,
      pause: edge.pause,
      bomb: edge.bomb,
      mute: edge.mute,
    };
    edge.dash = false;
    edge.start = false;
    edge.restart = false;
    edge.pause = false;
    edge.bomb = false;
    edge.mute = false;
    return out;
  }

  function dispose() {
    target.removeEventListener('keydown', onKeyDown);
    target.removeEventListener('keyup', onKeyUp);
  }

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);

  return { get, dispose };
}
