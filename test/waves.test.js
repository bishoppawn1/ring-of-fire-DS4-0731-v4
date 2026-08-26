import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGame } from '../src/core/state.js';
import { WAVE, TIMING } from '../src/core/constants.js';
import { updateWaves } from '../src/core/waves.js';

test('fresh floor builds a queue of WAVE.enemyCount(1) shooter/radial only', () => {
  const s = createGame(1);
  s.phase = 'playing';
  updateWaves(s, 0);
  assert.equal(s.wave.queue.length, WAVE.enemyCount(1));
  assert.equal(s.wave.queue.length, 5);
  for (const type of s.wave.queue) {
    assert.ok(type === 'shooter' || type === 'radial', `unexpected type ${type}`);
  }
  assert.equal(s.wave.state, 'spawning');
  assert.equal(s.wave.spawned, 0);
});

test('queue sequence is deterministic per seed and differs across seeds', () => {
  const a = createGame(0);
  const b = createGame(0);
  updateWaves(a, 0);
  updateWaves(b, 0);
  assert.deepEqual(a.wave.queue, b.wave.queue);

  const c = createGame(1);
  updateWaves(c, 0);
  assert.notDeepEqual(a.wave.queue, c.wave.queue);
});

test('spawning cadence: one enemy per spawnInterval, fighting after 5 spawns', () => {
  const s = createGame(1);
  s.phase = 'playing';
  updateWaves(s, 0); // build the queue
  assert.equal(s.wave.spawnT, 0);
  assert.equal(s.wave.spawned, 0);
  const dt = WAVE.spawnInterval(1);
  assert.equal(dt, 0.85);
  updateWaves(s, dt); // first tick: first spawn (spawnT starts at 0)
  assert.equal(s.wave.spawned, 1);
  for (let i = 0; i < 4; i++) {
    updateWaves(s, dt);
  }
  assert.equal(s.wave.spawned, 5);
  assert.equal(s.wave.alive, 5);
  assert.equal(s.enemies.length, 5);
  assert.equal(s.wave.state, 'fighting');
});

test('fighting with no enemies and no boss -> intermission with TIMING.intermission', () => {
  const s = createGame(1);
  s.phase = 'playing';
  s.wave.state = 'fighting';
  s.wave.alive = 0;
  s.boss = null;
  updateWaves(s, 0);
  assert.equal(s.wave.state, 'intermission');
  assert.equal(s.wave.intermissionT, TIMING.intermission);
  assert.equal(s.wave.intermissionT, 1.5);
});

test('intermission countdown advances to floor 2 and rebuilds the queue', () => {
  const s = createGame(1);
  s.phase = 'playing';
  s.wave.state = 'intermission';
  s.wave.intermissionT = TIMING.intermission;
  updateWaves(s, TIMING.intermission);
  assert.equal(s.wave.floor, 2);
  assert.equal(s.wave.state, 'spawning');
  assert.equal(s.wave.spawned, 0);
  assert.equal(s.wave.queue.length, WAVE.enemyCount(2));
  assert.equal(s.wave.queue.length, 7);
});

test('boss floor spawns the boss instead of a queue', () => {
  const s = createGame(1);
  s.phase = 'playing';
  s.wave.floor = 5;
  updateWaves(s, 0);
  assert.notEqual(s.boss, null);
  assert.equal(s.wave.state, 'fighting');
  assert.equal(s.wave.queue.length, 0);
  assert.equal(s.wave.spawned, 0);
});

test('fighting stays fighting while the boss is alive', () => {
  const s = createGame(1);
  s.phase = 'playing';
  s.wave.floor = 5;
  updateWaves(s, 0); // spawn the boss
  s.wave.alive = 0;
  updateWaves(s, 0.1);
  assert.equal(s.wave.state, 'fighting');
  assert.notEqual(s.boss, null);
});

test('floor 3 queue can contain spiral (locked seed 0)', () => {
  const s = createGame(0);
  s.phase = 'playing';
  s.wave.floor = 3;
  updateWaves(s, 0);
  assert.ok(s.wave.queue.includes('spiral'), `queue=${JSON.stringify(s.wave.queue)}`);
});
