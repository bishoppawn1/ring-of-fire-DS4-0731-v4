import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createInput } from '../src/shell/input.js';

// Fake event target: a plain object that records listeners and lets tests
// dispatch synthetic keyboard events ({ code, preventDefault }).
function makeTarget() {
  return {
    handlers: {},
    addEventListener(type, fn) {
      this.handlers[type] = fn;
    },
    removeEventListener(type, fn) {
      if (this.handlers[type] === fn) delete this.handlers[type];
    },
    dispatch(type, event) {
      this.handlers[type]?.(event);
    },
  };
}

function key(code) {
  return {
    code,
    preventDefault() {
      this.called = true;
    },
  };
}

test('ArrowRight keydown holds right until keyup', () => {
  const target = makeTarget();
  const input = createInput(target);
  target.dispatch('keydown', key('ArrowRight'));
  assert.equal(input.get().right, true);
  target.dispatch('keyup', key('ArrowRight'));
  assert.equal(input.get().right, false);
});

test('WASD maps to movement keys', () => {
  const target = makeTarget();
  const input = createInput(target);
  for (const [code, keyName] of [['KeyW', 'up'], ['KeyA', 'left'], ['KeyS', 'down'], ['KeyD', 'right']]) {
    target.dispatch('keydown', key(code));
    assert.equal(input.get()[keyName], true, `${code} -> ${keyName}`);
  }
});

test('Space held keeps fire true; keyup releases', () => {
  const target = makeTarget();
  const input = createInput(target);
  target.dispatch('keydown', key('Space'));
  assert.equal(input.get().fire, true);
  assert.equal(input.get().fire, true); // still held across get() calls
  target.dispatch('keyup', key('Space'));
  assert.equal(input.get().fire, false);
});

test('ShiftLeft dash edge fires once then clears on next get', () => {
  const target = makeTarget();
  const input = createInput(target);
  target.dispatch('keydown', key('ShiftLeft'));
  assert.equal(input.get().dash, true);
  assert.equal(input.get().dash, false);
});

test('Enter start/restart and KeyP pause are single-shot edges', () => {
  const target = makeTarget();
  const input = createInput(target);
  target.dispatch('keydown', key('Enter'));
  const once = input.get();
  assert.equal(once.start, true);
  assert.equal(once.restart, true);
  assert.equal(input.get().start, false);
  assert.equal(input.get().restart, false);
  target.dispatch('keydown', key('KeyP'));
  assert.equal(input.get().pause, true);
  assert.equal(input.get().pause, false);
});

test('arrows and Space call preventDefault on keydown', () => {
  const target = makeTarget();
  const input = createInput(target);
  for (const code of ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']) {
    const ev = key(code);
    target.dispatch('keydown', ev);
    assert.equal(ev.called, true, `${code} preventDefault`);
  }
});

test('KeyF holds focus until keyup', () => {
  const target = makeTarget();
  const input = createInput(target);
  target.dispatch('keydown', key('KeyF'));
  assert.equal(input.get().focus, true);
  assert.equal(input.get().focus, true); // held across get() calls
  target.dispatch('keyup', key('KeyF'));
  assert.equal(input.get().focus, false);
});

test('KeyX bomb edge fires once then clears', () => {
  const target = makeTarget();
  const input = createInput(target);
  target.dispatch('keydown', key('KeyX'));
  assert.equal(input.get().bomb, true);
  assert.equal(input.get().bomb, false);
});

test('KeyM mute edge fires once then clears', () => {
  const target = makeTarget();
  const input = createInput(target);
  target.dispatch('keydown', key('KeyM'));
  assert.equal(input.get().mute, true);
  assert.equal(input.get().mute, false);
});

test('dispose removes all listeners', () => {
  const target = makeTarget();
  const input = createInput(target);
  input.dispose();
  assert.equal(target.handlers.keydown, undefined);
  assert.equal(target.handlers.keyup, undefined);
});
