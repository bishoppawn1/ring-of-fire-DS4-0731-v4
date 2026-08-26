// pickups.test.js — enemy drops: heal, shield, bomb charge, seeker, gems;
// magnet attraction; collection effects; plus the new enemy roster (diver,
// splitter, sniper), elites, contact damage, and boss enrage/drops.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGame } from '../src/core/state.js';
import { PLAYER, PICKUP, ENEMY_TYPES, BOSS } from '../src/core/constants.js';
import { updatePickups, spawnPickup, collectPickups, rollDrop } from '../src/core/pickups.js';
import { spawnEnemy, updateEnemies, checkEnemyHits, checkEnemyContact } from '../src/core/enemies.js';
import { spawnBoss, bossPhase, checkBossHits } from '../src/core/boss.js';
import { updateGame } from '../src/core/update.js';
import { spawnBullet, checkBulletHits } from '../src/core/bullets.js';

const DT = 1 / 60;

function pickups(s) {
  return s.pickups.pool.slice(0, s.pickups.count);
}

// --- Pickup spawning & collection ------------------------------------------

test('spawnPickup adds a typed pickup to the pool', () => {
  const s = createGame(1);
  const p = spawnPickup(s, { x: 100, y: 200, type: 'gem' });
  assert.ok(p !== null);
  assert.equal(p.type, 'gem');
  assert.equal(p.x, 100);
  assert.equal(p.y, 200);
  assert.equal(s.pickups.count, 1);
});

test('gem pickup adds score on collection', () => {
  const s = createGame(1);
  const p = spawnPickup(s, { x: s.player.x, y: s.player.y, type: 'gem' });
  collectPickups(s);
  assert.equal(s.score, PICKUP.gemValue);
  assert.equal(p.active, false);
});

test('heal pickup restores hp up to max', () => {
  const s = createGame(1);
  s.player.hp = 1;
  spawnPickup(s, { x: s.player.x, y: s.player.y, type: 'heal' });
  collectPickups(s);
  assert.equal(s.player.hp, 2);
  spawnPickup(s, { x: s.player.x, y: s.player.y, type: 'heal' });
  collectPickups(s);
  assert.equal(s.player.hp, 3);
  spawnPickup(s, { x: s.player.x, y: s.player.y, type: 'heal' });
  collectPickups(s);
  assert.equal(s.player.hp, PLAYER.hp, 'heal caps at max hp');
});

test('shield pickup grants one absorbed hit', () => {
  const s = createGame(1);
  spawnPickup(s, { x: s.player.x, y: s.player.y, type: 'shield' });
  collectPickups(s);
  assert.equal(s.player.shield, 1);
  // A hit is absorbed: hp unchanged, shield consumed.
  s.bullets.pool[0] = {
    x: s.player.x, y: s.player.y, vx: 0, vy: 0, r: 5, hitR: 3.5,
    life: 5, color: '#ff5566', grazed: false, active: true,
  };
  s.bullets.count = 1;
  checkBulletHits(s);
  assert.equal(s.player.hp, PLAYER.hp);
  assert.equal(s.player.shield, 0);
});

test('bomb pickup adds a bomb charge', () => {
  const s = createGame(1);
  s.player.bombs = 0;
  spawnPickup(s, { x: s.player.x, y: s.player.y, type: 'bomb' });
  collectPickups(s);
  assert.equal(s.player.bombs, 1);
});

test('seeker pickup grants seeker time', () => {
  const s = createGame(1);
  spawnPickup(s, { x: s.player.x, y: s.player.y, type: 'seeker' });
  collectPickups(s);
  assert.equal(s.player.seekerT, PLAYER.seekerTime);
});

test('pickups drift and expire after their life', () => {
  const s = createGame(1);
  spawnPickup(s, { x: 200, y: 200, type: 'gem' });
  updatePickups(s, 1.0);
  const p = pickups(s)[0];
  assert.ok(p.x !== 200 || p.y !== 200, 'pickup drifted');
  assert.ok(p.life < PICKUP.life, `life=${p.life}`);
  updatePickups(s, PICKUP.life + 1);
  assert.equal(s.pickups.count, 0, 'pickup expired');
});

test('pickups are magnetized toward the player within magnet radius', () => {
  const s = createGame(1);
  // Player at (400,400); pickup 60px away (inside magnetR 90).
  const p = spawnPickup(s, { x: 400, y: 340, type: 'gem' });
  const before = Math.hypot(p.x - 400, p.y - 400);
  updatePickups(s, 0.1);
  const after = Math.hypot(p.x - 400, p.y - 400);
  assert.ok(after < before, `dist ${before} -> ${after}`);
});

test('pickups outside magnet radius drift without attraction', () => {
  const s = createGame(1);
  const p = spawnPickup(s, { x: 400, y: 200, type: 'gem' });
  updatePickups(s, 0.1);
  assert.ok(Math.hypot(p.x - 400, p.y - 200) < 20, 'drifted slowly, not pulled');
  assert.ok(Math.hypot(p.x - 400, p.y - 400) > 100, 'still far from player');
});

test('enemy death rolls a drop with the configured chance', () => {
  const s = createGame(1);
  let dropped = 0;
  for (let i = 0; i < 200; i++) {
    if (rollDrop(s) !== null) dropped++;
  }
  assert.ok(dropped > 0, 'drops happen');
  assert.ok(dropped < 200, 'drops are not guaranteed');
});

// --- New enemies ------------------------------------------------------------

test('diver enemy steers toward the player', () => {
  const s = createGame(1);
  const e = spawnEnemy(s, 'diver');
  e.x = 300;
  e.y = 300;
  e.vx = 0;
  e.vy = 0;
  updateEnemies(s, 0.5);
  const dx = e.x - 300;
  const dy = e.y - 300;
  assert.ok(dx > 0 && dy > 0, `moved toward player at (400,400): dx=${dx} dy=${dy}`);
});

test('splitter enemy spawns two minis on death', () => {
  const s = createGame(1);
  const e = spawnEnemy(s, 'splitter');
  e.x = s.player.x + 50;
  e.y = s.player.y;
  e.hp = 1;
  s.playerBullets.pool[0] = {
    x: e.x, y: e.y, vx: 0, vy: 0, r: 4, hitR: 2.8,
    life: 5, color: '#66ccff', grazed: false, active: true,
  };
  s.playerBullets.count = 1;
  checkEnemyHits(s);
  assert.equal(s.enemies.length, 2, 'two minis replace the splitter');
  for (const mini of s.enemies) {
    assert.equal(mini.type, 'mini');
    assert.equal(mini.hp, 1);
  }
});

test('sniper enemy charges before firing a fast aimed shot', () => {
  const s = createGame(1);
  const e = spawnEnemy(s, 'sniper');
  e.x = s.player.x;
  e.y = s.player.y - 100;
  e.fireT = 0;
  updateEnemies(s, DT); // fireT <= 0 -> begins charging
  assert.equal(e.chargeT, ENEMY_TYPES.sniper.chargeTime, 'sniper enters charge state');
  assert.equal(s.bullets.count, 0, 'no bullet during charge');
  updateEnemies(s, ENEMY_TYPES.sniper.chargeTime + 0.1);
  assert.equal(s.bullets.count, 1, 'fast bullet fired after charge');
  const b = s.bullets.pool[0];
  assert.ok(Math.hypot(b.vx, b.vy) > 300, `fast shot speed=${Math.hypot(b.vx, b.vy)}`);
});

test('elite enemies are bigger, tankier, and worth more', () => {
  const s = createGame(1);
  const e = spawnEnemy(s, 'shooter', true);
  assert.ok(e.elite === true);
  assert.ok(e.r > ENEMY_TYPES.shooter.r, `r=${e.r}`);
  assert.ok(e.hp > ENEMY_TYPES.shooter.hp, `hp=${e.hp}`);
  assert.ok(e.value > ENEMY_TYPES.shooter.value, `value=${e.value}`);
});

test('enemy contact damages the player', () => {
  const s = createGame(1);
  s.enemies.push({ x: s.player.x, y: s.player.y, r: 14, type: 'shooter', alive: true });
  checkEnemyContact(s);
  assert.equal(s.player.hp, PLAYER.hp - 1);
});

test('diver dies on contact with the player', () => {
  const s = createGame(1);
  const e = spawnEnemy(s, 'diver');
  e.x = s.player.x;
  e.y = s.player.y;
  checkEnemyContact(s);
  assert.equal(s.enemies.length, 0, 'kamikaze diver is consumed');
  assert.equal(s.player.hp, PLAYER.hp - 1);
});

// --- Boss -------------------------------------------------------------------

test('boss enrages below the enrage threshold with a faster interval', () => {
  const s = createGame(1);
  s.phase = 'playing';
  const boss = spawnBoss(s);
  boss.hp = Math.floor(boss.maxHp * BOSS.enrageAt) - 1;
  assert.equal(bossPhase(boss), 3, 'enrage phase');
  const before = s.bullets.count;
  updateGame(s, {}, DT * 30);
  assert.ok(s.bullets.count > before, 'enraged boss fires');
});

test('boss death drops a bomb charge and a gem', () => {
  const s = createGame(1);
  const boss = spawnBoss(s);
  boss.x = s.player.x;
  boss.y = s.player.y;
  boss.hp = 1;
  s.playerBullets.pool[0] = {
    x: boss.x, y: boss.y, vx: 0, vy: 0, r: 4, hitR: 2.8,
    life: 5, color: '#66ccff', grazed: false, active: true,
  };
  s.playerBullets.count = 1;
  checkBossHits(s);
  assert.equal(s.phase, 'victory');
  const types = pickups(s).map((p) => p.type);
  assert.ok(types.includes('bomb'), `types=${types}`);
  assert.ok(types.includes('gem'), `types=${types}`);
});
