// combo.test.js — kill chains build a score multiplier (x1..x5); the window
// refreshes per kill, expires, and resets on player damage.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGame } from '../src/core/state.js';
import { PLAYER } from '../src/core/constants.js';
import { spawnEnemy, checkEnemyHits } from '../src/core/enemies.js';
import { updatePlayer, damagePlayer } from '../src/core/player.js';

const DT = 1 / 60;

function killOne(s) {
  const e = spawnEnemy(s, 'shooter');
  e.x = s.player.x + 50;
  e.y = s.player.y;
  e.hp = 1;
  s.playerBullets.pool[0] = {
    x: e.x, y: e.y, vx: 0, vy: 0, r: 4, hitR: 2.8,
    life: 5, color: '#66ccff', grazed: false, active: true,
  };
  s.playerBullets.count = 1;
  checkEnemyHits(s);
}

test('kills chain a combo multiplier', () => {
  const s = createGame(1);
  killOne(s);
  killOne(s);
  killOne(s);
  assert.equal(s.player.combo, 3);
  assert.equal(s.score, 100 + 200 + 300, 'multiplier 1, 2, 3');
});

test('combo multiplier caps at 5', () => {
  const s = createGame(1);
  for (let i = 0; i < 7; i++) killOne(s);
  assert.equal(s.player.combo, 7);
  assert.equal(s.score, 100 * (1 + 2 + 3 + 4 + 5 + 5 + 5), 'capped at x5');
});

test('combo resets when the window expires', () => {
  const s = createGame(1);
  killOne(s);
  assert.equal(s.player.combo, 1);
  for (let i = 0; i < 121; i++) updatePlayer(s, {}, DT);
  assert.equal(s.player.combo, 0, 'combo expired with the window');
  killOne(s);
  assert.equal(s.score, 200, 'fresh chain starts at x1');
});

test('damage resets the combo', () => {
  const s = createGame(1);
  killOne(s);
  killOne(s);
  assert.equal(s.player.combo, 2);
  damagePlayer(s, 1);
  assert.equal(s.player.combo, 0);
  killOne(s);
  assert.equal(s.score, 300 + 100, 'chain restarts at x1 after damage');
});

test('combo window refreshes on each kill', () => {
  const s = createGame(1);
  killOne(s);
  for (let i = 0; i < 90; i++) updatePlayer(s, {}, DT); // 1.5s: 0.5s left
  assert.equal(s.player.combo, 1, 'combo survives within the window');
  killOne(s);
  assert.equal(s.player.combo, 2, 'kill refreshes the window');
  assert.equal(s.score, 100 + 200);
});
