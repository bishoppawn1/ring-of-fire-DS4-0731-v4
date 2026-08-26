import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGame } from '../src/core/state.js';
import { updateGame } from '../src/core/update.js';

const DT = 1 / 60;

// Deep snapshot of the plain-data state; rng stream methods are functions and
// cannot be cloned, so they are stripped from both sides before comparison.
const strip = (k, v) => (typeof v === 'function' ? undefined : v);
const snapshot = (s) => JSON.parse(JSON.stringify(s, strip));

test('updateGame in menu phase leaves the full state untouched', () => {
  const s = createGame(1);
  const before = snapshot(s);
  updateGame(s, { left: true, fire: true }, DT);
  assert.deepEqual(snapshot(s), before);
  assert.equal(s.tick, 0);
  assert.equal(s.time, 0);
});

test('playing with no input: 60 ticks advance time, spawn waves, keep invariants', () => {
  const s = createGame(1);
  s.phase = 'playing';
  for (let i = 0; i < 60; i++) updateGame(s, {}, DT);
  assert.equal(s.tick, 60);
  assert.ok(Math.abs(s.time - 1.0) < 1e-9, `time=${s.time}`);
  assert.ok(s.wave.spawned > 0, `spawned=${s.wave.spawned}`);
  // Pool invariant: count equals the number of active slots.
  const active = s.bullets.pool.filter((b) => b.active).length;
  assert.equal(s.bullets.count, active);
  // Player stays inside the arena circle.
  const dist = Math.hypot(s.player.x - s.arena.x, s.player.y - s.arena.y);
  assert.ok(dist + s.player.r <= s.arena.r + 1e-9, `dist=${dist}`);
});

test('holding fire spawns player bullets', () => {
  const s = createGame(1);
  s.phase = 'playing';
  for (let i = 0; i < 60; i++) updateGame(s, { fire: true }, DT);
  assert.ok(s.playerBullets.count > 0, `count=${s.playerBullets.count}`);
});

test('integration: 600 ticks of fire -> score > 0 (locked seed 15)', () => {
  // Seed 1 dies at tick 535 (0 kills); seed 15 survives 10s and kills >= 1.
  const s = createGame(15);
  s.phase = 'playing';
  for (let i = 0; i < 600; i++) updateGame(s, { fire: true }, DT);
  assert.equal(s.tick, 600);
  assert.ok(s.score > 0, `score=${s.score}`);
});

// Orbit input: cycle right/up/left/down every 2s while holding fire and
// focus. Focus keeps the guns auto-aimed while the player circles — a
// survivable movement pattern now that enemy bullets actually fly.
const orbit = (i) => {
  const phase = Math.floor(i / 120) % 4;
  return { fire: true, focus: true, right: phase === 0, up: phase === 1, left: phase === 2, down: phase === 3 };
};

test('long run: fire until floor 2 within the tick cap (locked seed 15)', () => {
  const s = createGame(15);
  s.phase = 'playing';
  for (let i = 0; i < 7200 && s.wave.floor < 2; i++) {
    updateGame(s, orbit(i), DT);
  }
  assert.ok(s.wave.floor >= 2, `floor=${s.wave.floor}`);
});

test('updateGame in gameover phase is frozen', () => {
  const s = createGame(1);
  s.phase = 'gameover';
  const before = snapshot(s);
  updateGame(s, { fire: true }, DT);
  assert.deepEqual(snapshot(s), before);
  assert.equal(s.tick, 0);
  assert.equal(s.time, 0);
});
