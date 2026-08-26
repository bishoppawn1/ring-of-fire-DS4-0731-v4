import { test } from 'node:test';
import assert from 'node:assert/strict';

import { computeSteps, createLoop } from '../src/render/loop.js';

const FIXED = 1 / 60;
const MAX_DELTA = 0.05;

test('accumulator produces 1 step per 1/60', () => {
  const { steps, remainder } = computeSteps(0, FIXED, FIXED, MAX_DELTA);
  assert.equal(steps, 1);
  assert.ok(remainder < FIXED);
});

test('accumulator carries remainder', () => {
  const first = computeSteps(0, 1 / 120, FIXED, MAX_DELTA);
  assert.equal(first.steps, 0);
  assert.ok(Math.abs(first.remainder - 1 / 120) < 1e-12);
  const second = computeSteps(first.remainder, 1 / 120, FIXED, MAX_DELTA);
  assert.equal(second.steps, 1);
});

test('dt clamped to 50ms', () => {
  const { steps, remainder } = computeSteps(0, 0.5, FIXED, MAX_DELTA);
  assert.equal(steps, 3);
  assert.ok(Math.abs(remainder) < 1e-9);
});

test('zero dt yields zero steps', () => {
  const { steps, remainder } = computeSteps(0, 0, FIXED, MAX_DELTA);
  assert.equal(steps, 0);
  assert.equal(remainder, 0);
});

function makeHarness() {
  const frames = [];
  const cancelled = [];
  let nextId = 1;
  const listeners = {};
  const requestAnimationFrame = (cb) => {
    frames.push(cb);
    return nextId++;
  };
  const cancelAnimationFrame = (id) => {
    cancelled.push(id);
  };
  const document = {
    hidden: false,
    addEventListener: (type, cb) => {
      listeners[type] = cb;
    },
    removeEventListener: (type) => {
      delete listeners[type];
    },
  };
  return { frames, cancelled, listeners, requestAnimationFrame, cancelAnimationFrame, document };
}

test('createLoop wires update/render', () => {
  const h = makeHarness();
  let updates = 0;
  let renders = 0;
  const loop = createLoop(
    { update: () => { updates += 1; }, render: () => { renders += 1; } },
    { requestAnimationFrame: h.requestAnimationFrame, cancelAnimationFrame: h.cancelAnimationFrame, document: h.document },
  );
  loop.start();
  assert.equal(h.frames.length, 1);
  h.frames.shift()(16.67);
  h.frames.shift()(33.34);
  h.frames.shift()(50.01);
  assert.equal(updates, 3);
  assert.equal(renders, 3);
  loop.stop();
  assert.deepEqual(h.cancelled, [4]);
  assert.equal(h.listeners.visibilitychange, undefined);
});

test('createLoop clamps large dt', () => {
  const h = makeHarness();
  let updates = 0;
  const loop = createLoop(
    { update: () => { updates += 1; }, render: () => {} },
    { requestAnimationFrame: h.requestAnimationFrame, cancelAnimationFrame: h.cancelAnimationFrame, document: h.document },
  );
  loop.start();
  h.frames.shift()(0); // warm-up frame: dt = 0
  h.frames.shift()(1000); // dt = 1s, clamped to 0.05 -> 3 steps
  assert.equal(updates, 3);
  loop.stop();
});

test('createLoop resets last on hidden so resume has no huge dt', () => {
  const h = makeHarness();
  let updates = 0;
  const loop = createLoop(
    { update: () => { updates += 1; }, render: () => {} },
    { requestAnimationFrame: h.requestAnimationFrame, cancelAnimationFrame: h.cancelAnimationFrame, document: h.document },
  );
  loop.start();
  h.frames.shift()(16.67); // 1 update
  h.document.hidden = true;
  h.listeners.visibilitychange();
  h.frames.shift()(2000); // dt would be ~2s; last reset -> dt = 0
  assert.equal(updates, 1);
  h.frames.shift()(2016.67); // 1 update resumes
  assert.equal(updates, 2);
  loop.stop();
});
