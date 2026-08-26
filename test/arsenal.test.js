// arsenal.test.js — the player's shooting arsenal: directional fire, idle
// auto-aim, weapon levels, graze-charged NOVA, dash burst, focus mode, bomb,
// and seeker homing. All pure state transforms, deterministic.
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGame } from '../src/core/state.js';
import { PLAYER, COLORS } from '../src/core/constants.js';
import { updatePlayer, tryFire, tryDash, tryBomb } from '../src/core/player.js';
import { checkGraze, updateBullets } from '../src/core/bullets.js';

const DT = 1 / 60;

function tick(s, input, n = 1) {
  for (let i = 0; i < n; i++) updatePlayer(s, input, DT);
}

function bullets(s) {
  return s.playerBullets.pool.slice(0, s.playerBullets.count);
}

// --- Directional fire -------------------------------------------------------

test('fire follows movement direction (right)', () => {
  const s = createGame(1);
  tick(s, { right: true, fire: true }, 1);
  const bs = bullets(s);
  assert.equal(bs.length, 1);
  assert.ok(bs[0].vx > 0, `vx=${bs[0].vx}`);
  assert.ok(Math.abs(bs[0].vy) < 1e-9, `vy=${bs[0].vy}`);
});

test('fire follows movement direction (down-left diagonal, normalized)', () => {
  const s = createGame(1);
  tick(s, { down: true, left: true, fire: true }, 1);
  const b = bullets(s)[0];
  assert.ok(b.vx < 0 && b.vy > 0, `vx=${b.vx} vy=${b.vy}`);
  assert.ok(Math.abs(Math.hypot(b.vx, b.vy) - PLAYER.bulletSpeed) < 1e-9);
});

test('idle fire auto-aims the nearest enemy', () => {
  const s = createGame(1);
  s.enemies.push({ x: 500, y: 400, r: 14 });
  tick(s, { fire: true }, 1);
  const b = bullets(s)[0];
  assert.ok(b.vx > 0, `vx=${b.vx}`);
  assert.ok(Math.abs(b.vy) < 1e-9, `vy=${b.vy}`);
});

test('idle fire aims at the boss when no enemies are alive', () => {
  const s = createGame(1);
  s.boss = { x: 400, y: 300, r: 40 };
  tick(s, { fire: true }, 1);
  const b = bullets(s)[0];
  assert.ok(b.vy < 0, `vy=${b.vy}`);
  assert.ok(Math.abs(b.vx) < 1e-9, `vx=${b.vx}`);
});

test('idle fire with no targets keeps the last facing direction', () => {
  const s = createGame(1);
  tick(s, { left: true }, 10);
  tick(s, {}, 1);
  tick(s, { fire: true }, 1);
  const b = bullets(s)[0];
  assert.ok(b.vx < 0, `vx=${b.vx}`);
  assert.ok(Math.abs(b.vy) < 1e-9, `vy=${b.vy}`);
});

test('default facing is up (fresh game, no input, no targets)', () => {
  const s = createGame(1);
  tick(s, { fire: true }, 1);
  const b = bullets(s)[0];
  assert.equal(b.vx, 0);
  assert.equal(b.vy, -PLAYER.bulletSpeed);
});

// --- Weapon levels ----------------------------------------------------------

test('weapon level 1: single shot (floor 1)', () => {
  const s = createGame(1);
  tick(s, { fire: true }, 1);
  assert.equal(bullets(s).length, 1);
});

test('weapon level 2: twin parallel shots (floor 2)', () => {
  const s = createGame(1);
  s.wave.floor = 2;
  tick(s, { fire: true }, 1);
  const bs = bullets(s);
  assert.equal(bs.length, 2);
  assert.equal(bs[0].vx, bs[1].vx);
  assert.equal(bs[0].vy, bs[1].vy);
  assert.ok(bs[0].x !== bs[1].x || bs[0].y !== bs[1].y, 'twin shots are offset');
});

test('weapon level 3: three-way spread (floor 3)', () => {
  const s = createGame(1);
  s.wave.floor = 3;
  tick(s, { fire: true }, 1);
  const bs = bullets(s);
  assert.equal(bs.length, 3);
  const angles = bs.map((b) => Math.atan2(b.vy, b.vx)).sort((a, b) => a - b);
  assert.ok(Math.abs(angles[1] + Math.PI / 2) < 1e-9, 'center bullet straight up');
  assert.ok(Math.abs(angles[2] - angles[1] - PLAYER.spreadL3) < 1e-9, 'right spread');
  assert.ok(Math.abs(angles[1] - angles[0] - PLAYER.spreadL3) < 1e-9, 'left spread');
});

test('weapon level 4: five-way spread (floor 4)', () => {
  const s = createGame(1);
  s.wave.floor = 4;
  tick(s, { fire: true }, 1);
  const bs = bullets(s);
  assert.equal(bs.length, 5);
  const angles = bs.map((b) => Math.atan2(b.vy, b.vx)).sort((a, b) => a - b);
  assert.ok(Math.abs(angles[2] + Math.PI / 2) < 1e-9, 'center bullet straight up');
  assert.ok(Math.abs(angles[3] - angles[2] - PLAYER.spreadL4[1]) < 1e-9);
  assert.ok(Math.abs(angles[4] - angles[2] - PLAYER.spreadL4[0]) < 1e-9);
  assert.ok(Math.abs(angles[2] - angles[1] - PLAYER.spreadL4[1]) < 1e-9);
  assert.ok(Math.abs(angles[2] - angles[0] - PLAYER.spreadL4[0]) < 1e-9);
});

test('weapon level caps at 4 on deep floors', () => {
  const s = createGame(1);
  s.wave.floor = 9;
  tick(s, { fire: true }, 1);
  assert.equal(bullets(s).length, 5);
});

// --- Graze-charged NOVA -----------------------------------------------------

test('grazes charge the meter; full meter fires a 12-bullet nova ring', () => {
  const s = createGame(1);
  for (let i = 0; i < 9; i++) {
    s.bullets.pool[i] = {
      x: s.player.x + 12, y: s.player.y, vx: 0, vy: 0,
      r: 5, hitR: 3.5, life: 5, color: '#ff5566', grazed: false, active: true,
    };
    s.bullets.count = i + 1;
    checkGraze(s);
  }
  assert.equal(s.player.charge, PLAYER.chargeMax);
  tick(s, { fire: true }, 1);
  const bs = bullets(s);
  assert.equal(bs.length, PLAYER.novaCount);
  assert.equal(s.player.charge, 0, 'nova consumes the charge');
  for (const b of bs) {
    assert.ok(Math.abs(Math.hypot(b.vx, b.vy) - PLAYER.novaSpeed) < 1e-9);
    assert.equal(b.color, COLORS.nova);
  }
});

test('charge caps at the maximum', () => {
  const s = createGame(1);
  for (let i = 0; i < 20; i++) {
    s.bullets.pool[i] = {
      x: s.player.x + 12, y: s.player.y, vx: 0, vy: 0,
      r: 5, hitR: 3.5, life: 5, color: '#ff5566', grazed: false, active: true,
    };
    s.bullets.count = i + 1;
    checkGraze(s);
  }
  assert.equal(s.player.charge, PLAYER.chargeMax);
});

// --- Dash burst -------------------------------------------------------------

test('dash spawns a ring burst of 8 bullets', () => {
  const s = createGame(1);
  tryDash(s, { dash: true });
  const bs = bullets(s);
  assert.equal(bs.length, PLAYER.dashBurstCount);
  for (const b of bs) {
    assert.ok(Math.abs(Math.hypot(b.vx, b.vy) - PLAYER.dashBurstSpeed) < 1e-9);
  }
});

// --- Focus mode -------------------------------------------------------------

test('focus mode slows movement to focusSpeed', () => {
  const s = createGame(1);
  tick(s, { right: true, focus: true }, 60);
  assert.ok(Math.abs(s.player.x - (400 + PLAYER.focusSpeed)) < 0.5, `x=${s.player.x}`);
});

test('focus mode auto-aims even while moving', () => {
  const s = createGame(1);
  s.enemies.push({ x: 400, y: 300, r: 14 });
  tick(s, { right: true, focus: true, fire: true }, 1);
  const b = bullets(s)[0];
  assert.ok(b.vy < 0, `vy=${b.vy} (should aim at the enemy above)`);
});

// --- Bomb -------------------------------------------------------------------

test('bomb consumes a charge and grants i-frames', () => {
  const s = createGame(1);
  assert.equal(tryBomb(s, { bomb: true }), true);
  assert.equal(s.player.bombs, PLAYER.bombMax - 1);
  assert.equal(bullets(s).length, PLAYER.bombCount);
  assert.ok(s.player.invulnT >= PLAYER.bombInvuln, `invulnT=${s.player.invulnT}`);
  assert.equal(tryBomb(s, { bomb: true }), true, 'second press consumes the second charge');
  assert.equal(s.player.bombs, PLAYER.bombMax - 2);
  assert.equal(tryBomb(s, { bomb: true }), false, 'no charges left');
});

test('bomb with no charges is a no-op', () => {
  const s = createGame(1);
  s.player.bombs = 0;
  assert.equal(tryBomb(s, { bomb: true }), false);
  assert.equal(bullets(s).length, 0);
});

test('bomb clears enemy bullets from the field', () => {
  const s = createGame(1);
  s.bullets.pool[0] = {
    x: 300, y: 300, vx: 0, vy: 0, r: 5, hitR: 3.5, life: 5,
    color: '#ff5566', grazed: false, active: true,
  };
  s.bullets.count = 1;
  tryBomb(s, { bomb: true });
  assert.equal(s.bullets.count, 0);
  assert.equal(s.bullets.pool[0].active, false);
});

// --- Seeker homing ----------------------------------------------------------

test('bullets spawned during seekerT home toward the nearest enemy', () => {
  const s = createGame(1);
  s.player.seekerT = 1;
  s.enemies.push({ x: 500, y: 400, r: 14 });
  tick(s, { fire: true }, 1);
  const b = bullets(s)[0];
  assert.equal(b.homing, true);
  // Move the enemy above the bullet; steering must curve it upward.
  s.enemies[0].x = 400;
  s.enemies[0].y = 300;
  updateBullets(s, 0.5);
  assert.ok(b.vy < 0, `vy=${b.vy} after steering`);
  assert.ok(Math.abs(Math.hypot(b.vx, b.vy) - PLAYER.bulletSpeed) < 1e-9, 'speed preserved');
});

test('bullets spawned without seekerT do not home', () => {
  const s = createGame(1);
  tick(s, { fire: true }, 1);
  assert.equal(bullets(s)[0].homing, false);
});

test('seekerT decays over time', () => {
  const s = createGame(1);
  s.player.seekerT = 1;
  tick(s, {}, 60);
  assert.ok(s.player.seekerT <= 0, `seekerT=${s.player.seekerT}`);
});

// --- VFX hooks --------------------------------------------------------------

test('firing spawns muzzle flash particles', () => {
  const s = createGame(1);
  tick(s, { fire: true }, 1);
  assert.ok(s.particles.count > 0, `particles=${s.particles.count}`);
});

test('dash leaves a particle trail while dashing', () => {
  const s = createGame(1);
  tryDash(s, { dash: true });
  updatePlayer(s, {}, DT);
  assert.ok(s.particles.count > 0, `particles=${s.particles.count}`);
});
