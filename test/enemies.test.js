import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGame } from '../src/core/state.js';
import { ARENA, ENEMY_TYPES, BULLET } from '../src/core/constants.js';
import { spawnEnemy, updateEnemies, checkEnemyHits } from '../src/core/enemies.js';
import { spawnPlayerBullet } from '../src/core/bullets.js';

const DT = 1 / 60;

test('spawn creates a fully-shaped enemy', () => {
  const s = createGame(1);
  const e = spawnEnemy(s, 'shooter');
  assert.equal(e.type, 'shooter');
  assert.equal(e.r, ENEMY_TYPES.shooter.r);
  assert.equal(e.color, ENEMY_TYPES.shooter.color);
  assert.equal(e.value, ENEMY_TYPES.shooter.value);
  assert.equal(e.hp, 1); // round(1 * 1.1) on floor 1
  assert.equal(e.maxHp, 1);
  assert.equal(e.fireT, 0);
  assert.equal(e.alive, true);
  assert.ok(Number.isFinite(e.x) && Number.isFinite(e.y));
  assert.ok(Number.isFinite(e.vx) && Number.isFinite(e.vy));
});

test('spawn places enemies in the 80-260 ring around the arena', () => {
  const s = createGame(7);
  for (let i = 0; i < 20; i++) {
    const e = spawnEnemy(s, 'shooter');
    const dist = Math.hypot(e.x - ARENA.x, e.y - ARENA.y);
    assert.ok(dist >= 80 && dist <= 260, `dist=${dist}`);
  }
});

test('spawn is deterministic for the same seed', () => {
  const a = createGame(42);
  const b = createGame(42);
  const ea = spawnEnemy(a, 'radial');
  const eb = spawnEnemy(b, 'radial');
  assert.deepEqual(ea, eb);
});

test('spawn pushes to enemies and increments wave.alive', () => {
  const s = createGame(1);
  const e = spawnEnemy(s, 'shooter');
  assert.equal(s.enemies.length, 1);
  assert.equal(s.enemies[0], e);
  assert.equal(s.wave.alive, 1);
});

test('update integrates enemy position', () => {
  const s = createGame(1);
  const e = spawnEnemy(s, 'shooter');
  e.x = ARENA.x;
  e.y = ARENA.y;
  e.vx = 100;
  e.vy = 0;
  updateEnemies(s, 0.5);
  assert.equal(e.x, 450);
  assert.equal(e.y, 400);
});

test('wall bounce reflects velocity and clamps position', () => {
  const s = createGame(1);
  const e = spawnEnemy(s, 'shooter');
  e.x = 736;
  e.y = 400;
  e.vx = 50;
  e.vy = 0;
  updateEnemies(s, DT);
  assert.ok(e.vx < 0, `vx=${e.vx}`);
  assert.equal(e.vx, -50);
  assert.equal(e.x, ARENA.x + (ARENA.r - e.r));
});

test('shooter fires one aimed bullet and resets fireT to 1.6', () => {
  const s = createGame(1);
  spawnEnemy(s, 'shooter');
  updateEnemies(s, DT);
  assert.equal(s.bullets.count, 1);
  assert.equal(s.bullets.pool[0].active, true);
  assert.equal(s.bullets.pool[0].r, BULLET.visualR.small);
  assert.equal(s.enemies[0].fireT, ENEMY_TYPES.shooter.fireEvery);
  // fireT counts down while positive; no refire
  updateEnemies(s, DT);
  assert.equal(s.bullets.count, 1);
  assert.equal(s.enemies[0].fireT, ENEMY_TYPES.shooter.fireEvery - DT);
});

test('radial fires 9 bullets on floor 1', () => {
  const s = createGame(1);
  spawnEnemy(s, 'radial');
  updateEnemies(s, DT);
  assert.equal(s.bullets.count, 9);
});

test('spiral fires 2 bullets', () => {
  const s = createGame(1);
  spawnEnemy(s, 'spiral');
  updateEnemies(s, DT);
  assert.equal(s.bullets.count, 2);
});

test('tank fires 3 bullets', () => {
  const s = createGame(1);
  spawnEnemy(s, 'tank');
  updateEnemies(s, DT);
  assert.equal(s.bullets.count, 3);
});

test('every enemy type fires bullets with finite coordinates', () => {
  // Regression: radial/spiral/tank used to fire bullets with undefined x/y
  // (NaN after integration) — invisible and unable to hit the player.
  for (const type of ['shooter', 'radial', 'spiral', 'tank']) {
    const s = createGame(1);
    spawnEnemy(s, type);
    updateEnemies(s, DT);
    assert.ok(s.bullets.count > 0, `${type} fired`);
    for (let i = 0; i < s.bullets.count; i++) {
      const b = s.bullets.pool[i];
      assert.ok(
        Number.isFinite(b.x) && Number.isFinite(b.y),
        `${type} bullet ${i} has finite position (x=${b.x}, y=${b.y})`,
      );
    }
  }
});

test('hit consumes bullet and kills enemy with score, particles, float', () => {
  const s = createGame(1);
  const e = spawnEnemy(s, 'shooter');
  spawnPlayerBullet(s, { x: e.x, y: e.y, vx: 0, vy: 0, r: 4, life: 5 });
  checkEnemyHits(s);
  assert.equal(s.playerBullets.count, 0);
  assert.equal(s.playerBullets.pool[0].active, false);
  assert.equal(s.enemies.length, 0);
  assert.equal(s.wave.alive, 0);
  assert.equal(s.score, 100);
  assert.equal(s.particles.count, 10);
  assert.equal(s.floats.count, 1);
  assert.equal(s.floats.pool[0].text, '+100');
});

test('tank death spawns 24 particles', () => {
  const s = createGame(1);
  const e = spawnEnemy(s, 'tank');
  e.hp = 1; // pre-damaged
  spawnPlayerBullet(s, { x: e.x, y: e.y, vx: 0, vy: 0, r: 4, life: 5 });
  checkEnemyHits(s);
  assert.equal(s.particles.count, 24);
  assert.equal(s.enemies.length, 0);
});

test('floor 3 tank hp scales to 10', () => {
  const s = createGame(1);
  s.wave.floor = 3;
  const e = spawnEnemy(s, 'tank');
  assert.equal(e.hp, Math.round(8 * 1.3));
  assert.equal(e.hp, 10);
  assert.equal(e.maxHp, 10);
});

test('ENEMY_TYPES.spiral has fireEvery 1.8', () => {
  assert.equal(ENEMY_TYPES.spiral.fireEvery, 1.8);
});
