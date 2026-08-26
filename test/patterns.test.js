import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGame } from '../src/core/state.js';
import { nWay, ring, spiral, aimed } from '../src/core/patterns.js';

const TAU = Math.PI * 2;

/** Capture spawned bullets through a custom spawn callback (opts.spawn contract). */
function capture() {
  const bullets = [];
  const spawn = (b) => {
    bullets.push(b);
    return true;
  };
  return { bullets, spawn };
}

const approx = (actual, expected, tol = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < tol, `expected ${actual} to be within ${tol} of ${expected}`);

test('nWay fires N bullets at symmetric angles', () => {
  const state = createGame(1);
  const { bullets, spawn } = capture();

  const spawned = nWay(state, { x: 100, y: 100, count: 5, speed: 120, angle: 0, spread: TAU, color: '#f00', r: 5, spawn });

  assert.equal(spawned, 5);
  assert.equal(bullets.length, 5);

  // Contract: evenly spread across [angle - spread/2, angle + spread/2],
  // so with spread = 2π the five angles are -π, -π/2, 0, π/2, π (symmetric).
  const expected = [-Math.PI, -Math.PI / 2, 0, Math.PI / 2, Math.PI];
  bullets.forEach((b, i) => {
    approx(Math.atan2(b.vy, b.vx), expected[i], 1e-9, `bullet ${i}`);
  });
  // Symmetry about the aim axis: pairs mirror each other.
  for (let i = 0; i < 2; i++) {
    approx(Math.atan2(bullets[i].vy, bullets[i].vx), -Math.atan2(bullets[4 - i].vy, bullets[4 - i].vx), 1e-9);
  }
  // Speed preserved: |v| == speed for every bullet.
  for (const b of bullets) {
    approx(Math.hypot(b.vx, b.vy), 120, 1e-9);
  }
});

test('nWay centers on given angle', () => {
  const state = createGame(2);
  const { bullets, spawn } = capture();

  nWay(state, { x: 0, y: 0, count: 3, speed: 100, angle: Math.PI, spread: 1.0, color: '#f00', r: 5, spawn });

  assert.equal(bullets.length, 3);
  const expected = [Math.PI - 0.5, Math.PI, Math.PI + 0.5];
  bullets.forEach((b, i) => {
    // Compare velocity components directly (atan2 wraps angles past ±π).
    approx(b.vx, Math.cos(expected[i]) * 100, 1e-9, `bullet ${i} vx`);
    approx(b.vy, Math.sin(expected[i]) * 100, 1e-9, `bullet ${i} vy`);
  });
});

test('ring is evenly spaced', () => {
  const state = createGame(3);
  const { bullets, spawn } = capture();

  ring(state, { x: 0, y: 0, count: 12, speed: 80, color: '#f00', r: 5, spawn });

  assert.equal(bullets.length, 12);
  const angles = bullets.map((b) => Math.atan2(b.vy, b.vx));
  for (let i = 1; i < angles.length; i++) {
    let delta = angles[i] - angles[i - 1];
    if (delta < 0) delta += TAU; // unwrap across the ±π seam
    approx(delta, TAU / 12, 1e-9, `delta ${i}`);
  }
});

test('spiral advances angle with time', () => {
  const s1 = createGame(4);
  const s2 = createGame(4);
  const a = capture();
  const b = capture();

  spiral(s1, { x: 0, y: 0, speed: 100, color: '#f00', r: 5, arms: 3, step: 0.3, time: 1, spawn: a.spawn });
  spiral(s2, { x: 0, y: 0, speed: 100, color: '#f00', r: 5, arms: 3, step: 0.3, time: 2, spawn: b.spawn });

  assert.equal(a.bullets.length, 3, 'one bullet per arm per call');
  assert.equal(b.bullets.length, 3);
  for (let i = 0; i < 3; i++) {
    const angle1 = Math.atan2(a.bullets[i].vy, a.bullets[i].vx);
    const angle2 = Math.atan2(b.bullets[i].vy, b.bullets[i].vx);
    let delta = angle2 - angle1;
    if (delta < 0) delta += TAU;
    approx(delta, 0.3, 1e-9, `arm ${i} offset`);
  }
});

test('aimed points at target', () => {
  const state = createGame(5);
  const { bullets, spawn } = capture();

  aimed(state, { x: 100, y: 100, speed: 150, color: '#f00', r: 5, tx: 300, ty: 500, jitter: 0, spawn });

  assert.equal(bullets.length, 1);
  const expected = Math.atan2(500 - 100, 300 - 100);
  approx(Math.atan2(bullets[0].vy, bullets[0].vx), expected, 1e-9);
});

test('patterns deterministic with same seed', () => {
  const base = { x: 50, y: 60, speed: 90, color: '#f00', r: 5 };
  const run = (seed) => {
    const state = createGame(seed);
    const { bullets, spawn } = capture();
    nWay(state, { ...base, count: 5, spread: 1.5, angle: 0.4, spawn });
    ring(state, { ...base, count: 7, spawn });
    spiral(state, { ...base, arms: 4, step: 0.2, time: 3, spawn });
    aimed(state, { ...base, tx: 200, ty: 300, jitter: 0.5, spawn });
    return bullets;
  };

  assert.deepStrictEqual(run('seed-a'), run('seed-a'));
});

test('jitter uses patternRng not global state', () => {
  const fire = (seed) => {
    const state = createGame(seed);
    const { bullets, spawn } = capture();
    for (let i = 0; i < 8; i++) {
      aimed(state, { x: 0, y: 0, speed: 100, color: '#f00', r: 5, tx: 100, ty: 0, jitter: 1.0, spawn });
    }
    return bullets.map((b) => Math.atan2(b.vy, b.vx));
  };

  const a = fire(10);
  const b = fire(10);
  const c = fire(11);
  assert.deepStrictEqual(a, b, 'same seed -> identical jittered angles');
  assert.notDeepStrictEqual(a, c, 'different seed -> different jittered angles');
});

test('pool capacity respected', () => {
  const state = createGame(8);
  const poolSize = state.bullets.pool.length;

  // No opts.spawn: falls back to the internal pool-writer helper.
  const spawned = nWay(state, { x: 0, y: 0, count: poolSize + 500, speed: 100, angle: 0, spread: TAU, color: '#f00', r: 5 });

  assert.equal(spawned, poolSize, 'returns number actually spawned');
  assert.equal(state.bullets.count, poolSize, 'count capped at pool size');
  assert.equal(state.bullets.pool.length, poolSize, 'no growth beyond capacity');
  assert.equal(state.bullets.pool[0].active, true, 'first slot written');
  assert.equal(state.bullets.pool[poolSize - 1].active, true, 'last slot written');
});
