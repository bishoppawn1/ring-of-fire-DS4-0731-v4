import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createGame } from '../src/core/state.js';
import { updateGame } from '../src/core/update.js';

const DT = 1 / 60;

// Recursive clone of plain data: copies objects/arrays, skips function-valued
// properties (the rng streams are function objects and cannot be cloned).
function cloneData(value) {
  if (Array.isArray(value)) return value.map(cloneData);
  if (value !== null && typeof value === 'object') {
    const out = {};
    for (const key of Object.keys(value)) {
      if (typeof value[key] === 'function') continue;
      out[key] = cloneData(value[key]);
    }
    return out;
  }
  return value;
}

/** Run `ticks` fixed steps from a fresh seeded state; returns the plain snapshot. */
function run(seed, input, ticks) {
  const s = createGame(seed);
  s.phase = 'playing';
  for (let i = 0; i < ticks; i++) updateGame(s, typeof input === 'function' ? input(i) : input, DT);
  return cloneData(s);
}

// Orbit input: cycle right/up/left/down every 2s, firing only during the
// horizontal phases. Focus keeps the guns auto-aimed while the player
// circles; half-DPS keeps the run alive for the full 60s without winning.
const orbit = (i) => {
  const phase = Math.floor(i / 120) % 4;
  return { fire: phase === 0 || phase === 2, focus: true, right: phase === 0, up: phase === 1, left: phase === 2, down: phase === 3 };
};

test('determinism: same seed, 900 ticks, no input -> byte-identical full state', () => {
  const a = run(42, {}, 900);
  const b = run(42, {}, 900);
  assert.deepStrictEqual(a, b);
});

test('determinism: same seed, 3600 ticks, holding fire -> byte-identical full state', () => {
  const a = run(15, { fire: true }, 3600);
  const b = run(15, { fire: true }, 3600);
  assert.deepStrictEqual(a, b);
});

test('determinism: different seeds diverge after 900 ticks', () => {
  const a = run(42, {}, 900);
  const b = run(43, {}, 900);
  assert.notDeepStrictEqual(a, b);
});

test('invariants after a 3600-tick run hold (tick, time, phase, pools, arena)', () => {
  const s = run(28, orbit, 3600);
  assert.equal(s.tick, 3600);
  assert.ok(Math.abs(s.time - 60) < 1e-6, `time=${s.time}`);
  assert.ok(['playing', 'gameover', 'victory'].includes(s.phase), `phase=${s.phase}`);
  // Pool invariant: count equals the number of active slots.
  assert.equal(s.bullets.count, s.bullets.pool.filter((b) => b.active).length);
  assert.equal(s.playerBullets.count, s.playerBullets.pool.filter((b) => b.active).length);
  // Player stays inside the arena circle.
  const dist = Math.hypot(s.player.x - s.arena.x, s.player.y - s.arena.y);
  assert.ok(dist + s.player.r <= s.arena.r + 1e-9, `dist=${dist}`);
});

test('static guard: no Math.random() call anywhere in src/', () => {
  const SRC_DIR = fileURLToPath(new URL('../src', import.meta.url));
  const listJsFiles = (dir) => {
    const out = [];
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name);
      if (entry.isDirectory()) out.push(...listJsFiles(p));
      else if (entry.name.endsWith('.js')) out.push(p);
    }
    return out;
  };
  const files = listJsFiles(SRC_DIR);
  assert.ok(files.length > 0, 'found source files to scan');
  const offenders = files.filter((f) => /Math\.random\s*\(/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(offenders, [], 'Math.random() must not appear in src/');
});
