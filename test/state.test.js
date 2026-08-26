import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGame } from '../src/core/state.js';
import { hashString, deriveStreams } from '../src/core/rng.js';
import { ARENA, PLAYER, BULLET, POOLS } from '../src/core/constants.js';

const STREAM_LABELS = ['spawn', 'pattern', 'wave', 'boss', 'misc'];

test('createGame returns full state shape', () => {
  const s = createGame(1);

  // seed normalization
  assert.equal(s.seed, 1);

  // rng streams exist and are the five fixed-order branches
  assert.deepEqual(Object.keys(s.rng).sort(), [...STREAM_LABELS].sort());
  for (const label of STREAM_LABELS) {
    assert.equal(typeof s.rng[label].next, 'function', `rng.${label}.next`);
  }

  // top-level fields
  assert.equal(s.phase, 'menu');
  assert.equal(s.tick, 0);
  assert.equal(s.time, 0);
  assert.equal(s.score, 0);
  assert.deepEqual(s.arena, { x: 400, y: 400, r: 340 });
  assert.deepEqual(s.arena, ARENA);

  // player defaults
  assert.deepEqual(s.player, {
    x: 400, y: 400, vx: 0, vy: 0,
    r: 3, grazeR: 20, hp: 4, maxHp: 4,
    invulnT: 0, dashT: 0, dashCd: 0, fireCd: 0,
    facingX: 0, facingY: -1,
    charge: 0, bombs: PLAYER.bombMax, shield: 0, seekerT: 0,
    combo: 0, comboT: 0, shake: 0,
  });

  // pools
  assert.equal(s.playerBullets.pool.length, BULLET.playerPool);
  assert.equal(s.bullets.pool.length, BULLET.enemyPool);
  assert.equal(s.particles.pool.length, POOLS.particles);
  assert.equal(s.floats.pool.length, POOLS.floats);
  for (const pool of [s.playerBullets, s.bullets, s.particles, s.floats]) {
    assert.equal(pool.count, 0);
    assert.equal(pool.next, 0);
  }

  // wave / boss
  assert.deepEqual(s.wave, { floor: 1, state: 'spawning', intermissionT: 0, queue: [], spawnT: 0, spawned: 0, alive: 0 });
  assert.equal(s.boss, null);
  assert.deepEqual(s.enemies, []);
});

test('same seed produces identical state', () => {
  const a = createGame('x');
  const b = createGame('x');

  // RNG closures are per-game, so compare the rest of the state deeply
  // and prove the streams draw identically.
  const stripRng = ({ rng, ...rest }) => rest;
  assert.deepStrictEqual(stripRng(a), stripRng(b));
  for (const label of STREAM_LABELS) {
    assert.equal(a.rng[label].next(), b.rng[label].next(), `stream ${label}`);
  }
});

test('different seeds differ', () => {
  assert.notEqual(createGame('a').rng.spawn.next(), createGame('b').rng.spawn.next());
});

test('string seeds hashed via FNV-1a', () => {
  assert.equal(createGame('abc').seed, hashString('abc'));
});

test('zero seed guard', () => {
  const s = createGame(0);
  assert.equal(s.seed, 0);
  assert.notEqual(s.rng.spawn.next(), 0);
});

test('rng streams derived in fixed order', () => {
  const ref = deriveStreams('x');
  const s = createGame('x');
  for (const label of STREAM_LABELS) {
    assert.equal(s.rng[label].next(), ref[label].next(), `stream ${label}`);
  }
});

test('pool slots are inert', () => {
  const s = createGame(1);
  for (const slot of s.bullets.pool) {
    assert.equal(slot.active, false);
  }
  for (const slot of s.playerBullets.pool) {
    assert.equal(slot.active, false);
  }
  for (const slot of s.particles.pool) {
    assert.equal(slot.active, false);
  }
  for (const slot of s.floats.pool) {
    assert.equal(slot.active, false);
  }
});
