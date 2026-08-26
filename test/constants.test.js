import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  ARENA, WAVE, BOSS, PLAYER, BULLET, TIMING, COLORS,
} from '../src/core/constants.js';

test('constants: arena geometry', () => {
  assert.equal(ARENA.r, 340);
  assert.equal(ARENA.x, 400);
});

test('constants: wave enemy count scales and caps at 25', () => {
  assert.equal(WAVE.enemyCount(1), 5);
  assert.equal(WAVE.enemyCount(10), 23);
  assert.equal(WAVE.enemyCount(20), 25);
});

test('constants: wave bullet speed scales and caps at 260', () => {
  assert.equal(WAVE.bulletSpeed(1), 102);
  assert.equal(WAVE.bulletSpeed(20), 260);
});

test('constants: wave spawn interval scales and floors at 0.25', () => {
  assert.equal(WAVE.spawnInterval(1), 0.85);
  assert.equal(WAVE.spawnInterval(20), 0.25);
});

test('constants: core gameplay values', () => {
  assert.equal(BOSS.hp, 400);
  assert.equal(PLAYER.hp, 4);
  assert.equal(BULLET.hitboxScale, 0.7);
  assert.equal(TIMING.fixedStep, 1 / 60);
});

test('constants: player color', () => {
  assert.equal(COLORS.player, '#33dd55');
});
