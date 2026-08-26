import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGame } from '../src/core/state.js';
import {
  spawnBullet, spawnPlayerBullet, updateBullets, cullBullets,
  swapRemove, checkBulletHits, checkGraze,
} from '../src/core/bullets.js';
import { BULLET, COLORS, ARENA } from '../src/core/constants.js';

test('spawnBullet adds to pool', () => {
  const s = createGame(1);
  const opts = { x: 100, y: 200, vx: 10, vy: -5, r: 8, color: '#ff0000', life: 3 };

  const b = spawnBullet(s, opts);

  assert.equal(s.bullets.count, 1);
  assert.equal(b.x, 100);
  assert.equal(b.y, 200);
  assert.equal(b.vx, 10);
  assert.equal(b.vy, -5);
  assert.equal(b.r, 8);
  assert.equal(b.hitR, 8 * BULLET.hitboxScale);
  assert.equal(b.color, '#ff0000');
  assert.equal(b.life, 3);
  assert.equal(b.active, true);
  assert.equal(b.grazed, false);
  assert.equal(s.bullets.pool[0], b);
});

test('spawnBullet defaults life and color', () => {
  const s = createGame(1);

  const b = spawnBullet(s, { x: 0, y: 0, vx: 0, vy: 0, r: 5 });

  assert.equal(b.life, 5.0);
  assert.equal(b.color, COLORS.enemyBullet);
});

test('spawnPlayerBullet uses player pool with player color', () => {
  const s = createGame(1);

  const b = spawnPlayerBullet(s, { x: 400, y: 380, vx: 0, vy: -520, r: 4, life: 1.2 });

  assert.equal(s.playerBullets.count, 1);
  assert.equal(b.color, COLORS.playerBullet);
  assert.equal(b.color, '#66ccff');
  assert.equal(b.hitR, 4 * BULLET.hitboxScale);
  assert.equal(b.active, true);
  // player bullets integrate too
  updateBullets(s, 0.5);
  assert.equal(b.y, 380 - 520 * 0.5);
  assert.equal(b.life, 1.2 - 0.5);
});

test('pool reuses dead slots', () => {
  const s = createGame(1);
  spawnBullet(s, { x: 1, y: 1, vx: 0, vy: 0, r: 5 });
  const lengthBefore = s.bullets.pool.length;

  s.bullets.pool[0].active = false; // simulate a consumed slot
  const b = spawnBullet(s, { x: 2, y: 2, vx: 0, vy: 0, r: 5 });

  assert.equal(s.bullets.count, 1);
  assert.equal(s.bullets.pool.length, lengthBefore);
  assert.equal(s.bullets.pool[0], b);
  assert.equal(b.active, true);
});

test('pool exhaustion drops silently', () => {
  const s = createGame(1);
  for (let i = 0; i < BULLET.enemyPool; i++) {
    const b = spawnBullet(s, { x: i, y: 0, vx: 0, vy: 0, r: 5 });
    assert.ok(b, `spawn ${i} should succeed`);
  }

  const extra = spawnBullet(s, { x: 0, y: 0, vx: 0, vy: 0, r: 5 });

  assert.equal(extra, null);
  assert.equal(s.bullets.count, BULLET.enemyPool);
});

test('update integrates position', () => {
  const s = createGame(1);
  spawnBullet(s, { x: 0, y: 10, vx: 100, vy: 0, r: 5, life: 5 });

  updateBullets(s, 0.5);

  const b = s.bullets.pool[0];
  assert.equal(b.x, 50);
  assert.equal(b.y, 10);
  assert.equal(b.life, 4.5);
});

test('life expiry deactivates', () => {
  const s = createGame(1);
  spawnBullet(s, { x: 0, y: 0, vx: 0, vy: 0, r: 5, life: 0.1 });

  updateBullets(s, 0.2);

  assert.equal(s.bullets.count, 0);
  assert.equal(s.bullets.pool[0].active, false);
});

test('cull removes off-screen bullets with margin', () => {
  const s = createGame(1);
  // 401 from center: beyond arena.r (340) + cullMargin (60) = 400 -> culled
  spawnBullet(s, { x: ARENA.x + 401, y: ARENA.y, vx: 0, vy: 0, r: 5 });
  // 399 from center: inside the cull radius -> kept
  const kept = spawnBullet(s, { x: ARENA.x + 399, y: ARENA.y, vx: 0, vy: 0, r: 5 });

  cullBullets(s);

  assert.equal(s.bullets.count, 1);
  assert.equal(s.bullets.pool[0], kept);
  assert.equal(kept.active, true);
});

test('cull removes player bullets beyond margin too', () => {
  const s = createGame(1);
  spawnPlayerBullet(s, { x: ARENA.x + 401, y: ARENA.y, vx: 0, vy: 0, r: 4 });
  const kept = spawnPlayerBullet(s, { x: ARENA.x + 399, y: ARENA.y, vx: 0, vy: 0, r: 4 });

  cullBullets(s);

  assert.equal(s.playerBullets.count, 1);
  assert.equal(s.playerBullets.pool[0], kept);
});

test('swap-remove keeps count consistent', () => {
  const s = createGame(1);
  const a = spawnBullet(s, { x: 1, y: 0, vx: 0, vy: 0, r: 5 });
  const b = spawnBullet(s, { x: 2, y: 0, vx: 0, vy: 0, r: 5 });
  const c = spawnBullet(s, { x: 3, y: 0, vx: 0, vy: 0, r: 5 });

  const newCount = swapRemove(s.bullets.pool, s.bullets.count, 1);

  assert.equal(newCount, 2);
  assert.equal(s.bullets.pool[0], a);
  assert.equal(s.bullets.pool[1], c); // last active swapped into the hole
  assert.equal(s.bullets.pool[0].active, true);
  assert.equal(s.bullets.pool[1].active, true);
  assert.equal(s.bullets.pool[2].active, false);
  assert.equal(b.active, false);
});

test('hit removes bullet and damages player', () => {
  const s = createGame(1);
  // bullet r 5 -> hitR 3.5; player at (400,400) r 3; distance 5 < 6.5 -> overlap
  spawnBullet(s, { x: 400, y: 395, vx: 0, vy: 0, r: 5 });

  checkBulletHits(s);

  assert.equal(s.bullets.count, 0);
  assert.equal(s.bullets.pool[0].active, false);
  assert.equal(s.player.hp, 3);
  assert.equal(s.player.invulnT, 1.0);
});

test('bullet consumed during i-frames', () => {
  const s = createGame(1);
  s.player.invulnT = 1.0;
  spawnBullet(s, { x: 400, y: 395, vx: 0, vy: 0, r: 5 });

  checkBulletHits(s);

  assert.equal(s.bullets.count, 0);
  assert.equal(s.bullets.pool[0].active, false);
  assert.equal(s.player.hp, 4);
});

test('graze awards +10 once per bullet', () => {
  const s = createGame(1);
  // distance 10: within grazeR (20) + hitR (3.5) = 23.5, outside hitR (3.5) + player.r (3) = 6.5
  spawnBullet(s, { x: 400, y: 390, vx: 0, vy: 0, r: 5 });

  checkGraze(s);
  checkGraze(s);

  assert.equal(s.score, 10);
  assert.equal(s.bullets.pool[0].grazed, true);
  assert.equal(s.bullets.count, 1);
});

test('graze works during i-frames', () => {
  const s = createGame(1);
  s.player.invulnT = 1.0;
  spawnBullet(s, { x: 400, y: 390, vx: 0, vy: 0, r: 5 });

  checkGraze(s);

  assert.equal(s.score, 10);
  assert.equal(s.bullets.pool[0].grazed, true);
});
