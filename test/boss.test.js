import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGame } from '../src/core/state.js';
import { ARENA, BOSS, BULLET, WAVE } from '../src/core/constants.js';
import { spawnPlayerBullet } from '../src/core/bullets.js';
import { spawnBoss, updateBoss, checkBossHits, bossPhase } from '../src/core/boss.js';

const ORBIT_R = 160;
const ORBIT_SPEED = 0.6;
const JITTER = 0.05;

const approx = (actual, expected, tol = 1e-9) =>
  assert.ok(Math.abs(actual - expected) < tol, `expected ${actual} to be within ${tol} of ${expected}`);

test('spawnBoss creates boss at orbit origin with pinned stats', () => {
  const s = createGame(1);
  const boss = spawnBoss(s);

  assert.equal(s.boss, boss);
  // time 0: x = 400 + 160*cos(0) = 560, y = 400 + 160*sin(0) = 400
  assert.equal(boss.x, ARENA.x + ORBIT_R * Math.cos(0));
  assert.equal(boss.y, ARENA.y + ORBIT_R * Math.sin(0));
  assert.equal(boss.r, BOSS.r);
  assert.equal(boss.hp, BOSS.hp);
  assert.equal(boss.maxHp, BOSS.hp);
  assert.equal(boss.fireT, 0);
  assert.equal(boss.color, BOSS.color);
  assert.equal(boss.value, BOSS.value);
  assert.equal(boss.alive, true);
  assert.equal('vx' in boss, false, 'no velocity fields: orbit is a pure function of time');
  assert.equal('vy' in boss, false);
});

test('updateBoss orbits around arena center as a pure function of time', () => {
  const s = createGame(1);
  spawnBoss(s);
  s.time = 0.3;

  updateBoss(s, 0.5);

  approx(s.boss.x, ARENA.x + ORBIT_R * Math.cos(s.time * ORBIT_SPEED));
  approx(s.boss.y, ARENA.y + ORBIT_R * Math.sin(s.time * ORBIT_SPEED));
});

test('bossPhase maps hp fractions to phases', () => {
  const s = createGame(1);
  const boss = spawnBoss(s);

  boss.hp = 400;
  assert.equal(bossPhase(boss), 0, 'full hp -> phase 0');
  boss.hp = 264; // exactly 0.66: not > 0.66 -> phase 1
  assert.equal(bossPhase(boss), 1);
  boss.hp = 240;
  assert.equal(bossPhase(boss), 1);
  boss.hp = 133; // 0.3325: still above 0.33 -> phase 1
  assert.equal(bossPhase(boss), 1);
  boss.hp = 132; // exactly 0.33: not > 0.33 -> phase 2
  assert.equal(bossPhase(boss), 2);
  boss.hp = 100;
  assert.equal(bossPhase(boss), 2);
});

test('phase 0 fires a 3-way aimed burst and resets fireT to 1.4', () => {
  const s = createGame(7);
  const pred = createGame(7); // same seed: predict the jitter draw
  const jitter = (pred.rng.boss.next() * 2 - 1) * JITTER;
  const boss = spawnBoss(s);
  boss.fireT = 0;

  updateBoss(s, 0.5);

  assert.equal(s.bullets.count, 3, 'exactly 3 bullets');
  assert.equal(boss.fireT, 1.4, 'fireT reset to phase-0 interval');
  const bs = WAVE.bulletSpeed(s.wave.floor);
  const angles = [];
  for (let i = 0; i < s.bullets.count; i++) {
    const b = s.bullets.pool[i];
    assert.equal(b.r, BULLET.visualR.medium);
    approx(Math.hypot(b.vx, b.vy), bs * 0.8, 1e-9, `bullet ${i} speed`);
    let a = Math.atan2(b.vy, b.vx);
    if (a < 0) a += Math.PI * 2; // unwrap across the ±π seam
    angles.push(a);
  }
  angles.sort((a, b) => a - b);
  approx(angles[2] - angles[0], 0.6, 1e-9, 'spread 0.6');
  // Aimed at the player (boss at 560,400, player at 400,400 -> angle π) + jitter.
  approx((angles[0] + angles[2]) / 2, Math.PI + jitter, 1e-6, 'aim + jitter');
});

test('phase 1 fires a ring plus the aimed burst', () => {
  const s = createGame(7);
  const boss = spawnBoss(s);
  boss.hp = 240; // 0.6 -> phase 1
  boss.fireT = 0;

  updateBoss(s, 0.5);

  const total = s.bullets.count;
  assert.ok(total >= 15 && total <= 20, `total=${total} (ring 12-17 + 3 aimed)`);
  const ringCount = total - 3;
  assert.ok(ringCount >= 12 && ringCount <= 17, `ring=${ringCount}`);
  assert.equal(boss.fireT, 1.1, 'fireT reset to phase-1 interval');
  for (let i = 0; i < ringCount; i++) {
    const b = s.bullets.pool[i];
    assert.equal(b.r, BULLET.visualR.small);
    approx(Math.hypot(b.vx, b.vy), 130, 1e-9, `ring bullet ${i}`);
  }
  for (let i = ringCount; i < total; i++) {
    const b = s.bullets.pool[i];
    assert.equal(b.r, BULLET.visualR.medium);
    approx(Math.hypot(b.vx, b.vy), WAVE.bulletSpeed(s.wave.floor) * 0.8, 1e-9, `aimed bullet ${i}`);
  }
});

test('phase 2 fires ring, spiral, and aimed burst', () => {
  const s = createGame(7);
  const boss = spawnBoss(s);
  boss.hp = 100; // 0.25 -> phase 2
  boss.fireT = 0;

  updateBoss(s, 0.5);

  const total = s.bullets.count;
  assert.ok(total >= 22 && total <= 31, `total=${total} (ring 16-25 + 3 spiral + 3 aimed)`);
  const ringCount = total - 6;
  assert.ok(ringCount >= 16 && ringCount <= 25, `ring=${ringCount}`);
  assert.equal(boss.fireT, 0.8, 'fireT reset to phase-2 interval');
  for (let i = 0; i < ringCount; i++) {
    const b = s.bullets.pool[i];
    assert.equal(b.r, BULLET.visualR.small);
    approx(Math.hypot(b.vx, b.vy), 150, 1e-9, `ring bullet ${i}`);
  }
  for (let i = ringCount; i < ringCount + 3; i++) {
    const b = s.bullets.pool[i];
    assert.equal(b.r, BULLET.visualR.small);
    approx(Math.hypot(b.vx, b.vy), 140, 1e-9, `spiral bullet ${i}`);
  }
  for (let i = ringCount + 3; i < total; i++) {
    const b = s.bullets.pool[i];
    assert.equal(b.r, BULLET.visualR.medium);
    approx(Math.hypot(b.vx, b.vy), WAVE.bulletSpeed(s.wave.floor) * 0.8, 1e-9, `aimed bullet ${i}`);
  }
});

test('ring counts are deterministic for the same seed', () => {
  const run = (seed, hp) => {
    const s = createGame(seed);
    const boss = spawnBoss(s);
    boss.hp = hp;
    boss.fireT = 0;
    updateBoss(s, 0.5);
    return s.bullets.count;
  };

  assert.equal(run(42, 240), run(42, 240), 'phase-1 ring count from rng.boss');
  assert.equal(run(42, 100), run(42, 100), 'phase-2 ring count from rng.boss');
  assert.equal(run(7, 240), run(7, 240));
  assert.equal(run(7, 100), run(7, 100));
});

test('player bullets damage the boss and are consumed', () => {
  const s = createGame(1);
  const boss = spawnBoss(s);
  spawnPlayerBullet(s, { x: boss.x, y: boss.y, vx: 0, vy: 0, r: 4 });
  spawnPlayerBullet(s, { x: boss.x + 50, y: boss.y, vx: 0, vy: 0, r: 4 }); // outside hit radius

  checkBossHits(s);

  assert.equal(boss.hp, BOSS.hp - 1);
  assert.equal(s.playerBullets.count, 1, 'overlapping bullet consumed, far bullet kept');
  assert.equal(s.boss, boss, 'boss still alive');
  assert.equal(s.phase, 'menu');
  assert.equal(s.score, 0);
});

test('boss death awards score, VFX, and victory phase', () => {
  const s = createGame(1);
  const boss = spawnBoss(s);
  boss.hp = 1;
  spawnPlayerBullet(s, { x: boss.x, y: boss.y, vx: 0, vy: 0, r: 4 });

  checkBossHits(s);

  assert.equal(s.score, BOSS.value);
  assert.equal(s.boss, null);
  assert.equal(s.phase, 'victory');
  assert.equal(s.playerBullets.count, 0);
  assert.equal(s.particles.count, 40);
  assert.equal(s.floats.count, 1);
  assert.equal(s.floats.pool[0].text, '+5000');
});

test('checkBossHits is a no-op without a boss', () => {
  const s = createGame(1);
  checkBossHits(s);
  assert.equal(s.boss, null);
  assert.equal(s.score, 0);
  assert.equal(s.playerBullets.count, 0);
});
