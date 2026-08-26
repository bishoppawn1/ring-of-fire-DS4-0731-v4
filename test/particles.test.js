import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGame } from '../src/core/state.js';
import { spawnParticles, spawnFloat, updateParticles } from '../src/core/particles.js';

test('spawnParticles respects pool size', () => {
  const s = createGame(1);
  assert.doesNotThrow(() => spawnParticles(s, { x: 0, y: 0, count: 300, color: '#fff' }));
  assert.equal(s.particles.count, 256);
  assert.equal(s.particles.pool.every((slot) => slot.active), true);
});

test('spawnParticles activates slots', () => {
  const s = createGame(1);
  spawnParticles(s, { x: 0, y: 0, count: 10, color: '#fff' });
  assert.equal(s.particles.count, 10);
  assert.equal(s.particles.pool.filter((slot) => slot.active).length, 10);
  // First free slots are taken in pool order.
  for (let i = 0; i < 10; i++) {
    assert.equal(s.particles.pool[i].active, true, `slot ${i}`);
  }
  for (let i = 10; i < s.particles.pool.length; i++) {
    assert.equal(s.particles.pool[i].active, false, `slot ${i}`);
  }
});

test('updateParticles integrates and expires', () => {
  const s = createGame(1);
  spawnParticles(s, { x: 100, y: 200, count: 1, color: '#fff', speed: 50 });
  assert.equal(s.particles.count, 1);
  const slot = s.particles.pool[0];
  // Deterministic: overwrite the random spawn values with known ones.
  slot.x = 100; slot.y = 200; slot.vx = 10; slot.vy = -5; slot.age = 0; slot.life = 0.5;

  updateParticles(s, 0.1);
  assert.equal(slot.x, 101);
  assert.equal(slot.y, 199.5);
  assert.equal(slot.age, 0.1);
  assert.equal(slot.active, true);
  assert.equal(s.particles.count, 1);

  updateParticles(s, 0.5); // age 0.6 >= life 0.5 -> expire
  assert.equal(slot.active, false);
  assert.equal(s.particles.count, 0);
});

test('floats expire', () => {
  const s = createGame(1);
  spawnFloat(s, { x: 0, y: 0, text: '+100' });
  assert.equal(s.floats.count, 1);
  updateParticles(s, 0.8); // age 0.8 >= life 0.8
  assert.equal(s.floats.count, 0);
  assert.equal(s.floats.pool[0].active, false);
});

test('spawnFloat creates text slot', () => {
  const s = createGame(1);
  spawnFloat(s, { x: 50, y: 60, text: '+100' });
  const slot = s.floats.pool[0];
  assert.equal(slot.active, true);
  assert.equal(slot.text, '+100');
  assert.equal(slot.color, '#ffffff');
  assert.equal(slot.vx, 0);
  assert.equal(slot.vy, -30);
  assert.equal(slot.life, 0.8);
  assert.equal(slot.x, 50);
  assert.equal(slot.y, 60);
  assert.equal(s.floats.count, 1);
});

test('particles never touch gameplay state', () => {
  const s = createGame('seed');
  const strip = (state) => {
    const { rng, particles, floats, ...rest } = state;
    return rest;
  };
  const before = structuredClone(strip(s));

  spawnParticles(s, { x: 100, y: 100, count: 5, color: '#fff' });
  spawnFloat(s, { x: 100, y: 100, text: '+100' });
  updateParticles(s, 0.016);
  updateParticles(s, 0.5);

  assert.deepStrictEqual(strip(s), before);
});
