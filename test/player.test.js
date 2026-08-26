import { test } from 'node:test';
import assert from 'node:assert/strict';

import { createGame } from '../src/core/state.js';
import { ARENA, PLAYER } from '../src/core/constants.js';
import { updatePlayer, damagePlayer, tryDash, tryFire, clampToArena } from '../src/core/player.js';

const DT = 1 / 60;

function tick(state, input, n = 1) {
  for (let i = 0; i < n; i++) updatePlayer(state, input, DT);
}

test('movement applies input direction', () => {
  const s = createGame(1);
  tick(s, { right: true }, 60);
  assert.ok(Math.abs(s.player.x - (400 + PLAYER.speed)) < 0.5, `x=${s.player.x}`);
  assert.equal(s.player.y, 400);
});

test('diagonal movement is normalized', () => {
  const s = createGame(1);
  tick(s, { right: true, down: true }, 60);
  const dist = Math.hypot(s.player.x - 400, s.player.y - 400);
  assert.ok(Math.abs(dist - PLAYER.speed) < 1, `dist=${dist}`);
});

test('player clamped inside arena', () => {
  const s = createGame(1);
  tick(s, { right: true }, 600);
  assert.ok(s.player.x <= ARENA.x + ARENA.r - PLAYER.r, `x=${s.player.x}`);
  assert.ok(s.player.x > 700, 'player actually moved to the boundary');
});

test('dash is edge-triggered and bursts', () => {
  const s = createGame(1);
  tryDash(s, { dash: true });
  assert.equal(s.player.dashT, PLAYER.dashTime);
  assert.equal(s.player.dashCd, PLAYER.dashCd);

  // Holding dash does not retrigger while dashT > 0: dashT strictly decreases.
  let prev = s.player.dashT;
  for (let i = 0; i < 9; i++) {
    updatePlayer(s, { dash: true }, DT);
    assert.ok(s.player.dashT < prev, `dashT reset at tick ${i}: ${s.player.dashT}`);
    prev = s.player.dashT;
  }
  assert.ok(s.player.dashT < 1e-9, `dash expired: dashT=${s.player.dashT}`);
});

test('dash speed is 770 during dashT', () => {
  const s = createGame(1);
  tryDash(s, { dash: true });
  updatePlayer(s, { right: true }, DT);
  const moved = s.player.x - 400;
  assert.ok(Math.abs(moved - PLAYER.dashSpeed * DT) < 0.5, `moved=${moved}`);
});

test('dash respects cooldown', () => {
  const s = createGame(1);
  tryDash(s, { dash: true });
  tick(s, {}, 30); // 0.5s: dashT expired, dashCd = 0.3
  assert.equal(s.player.dashT, 0);
  assert.ok(s.player.dashCd > 0);

  tryDash(s, { dash: true });
  assert.equal(s.player.dashT, 0, 'dash ignored during cooldown');

  tick(s, {}, 48); // 0.8s total elapsed
  tryDash(s, { dash: true });
  assert.equal(s.player.dashT, PLAYER.dashTime, 'dash available after cooldown');
});

test('dash grants i-frames', () => {
  const s = createGame(1);
  tryDash(s, { dash: true });
  assert.ok(s.player.invulnT >= PLAYER.dashInvuln, `invulnT=${s.player.invulnT}`);
});

test('damage applies when not invulnerable', () => {
  const s = createGame(1);
  const applied = damagePlayer(s, 1);
  assert.equal(applied, true);
  assert.equal(s.player.hp, PLAYER.hp - 1);
  assert.equal(s.player.invulnT, PLAYER.hitInvuln);
});

test('damage ignored during i-frames', () => {
  const s = createGame(1);
  damagePlayer(s, 1);
  const applied = damagePlayer(s, 1);
  assert.equal(applied, false);
  assert.equal(s.player.hp, PLAYER.hp - 1);
});

test('death sets phase gameover', () => {
  const s = createGame(1);
  s.player.hp = 1;
  const applied = damagePlayer(s, 1);
  assert.equal(applied, true);
  assert.equal(s.player.hp, 0);
  assert.equal(s.phase, 'gameover');
});

test('fire cooldown produces 8 bullets per second', () => {
  const s = createGame(1);
  tick(s, { fire: true }, 60);
  assert.equal(s.playerBullets.count, 8);
  for (let i = 0; i < s.playerBullets.count; i++) {
    const b = s.playerBullets.pool[i];
    assert.equal(b.active, true);
    assert.equal(b.vy, -PLAYER.bulletSpeed);
  }
  // Spawn offset follows facing (default 0,-1): 8px above the player.
  const first = s.playerBullets.pool[0];
  assert.equal(first.x, 400);
  assert.equal(first.y, 400 - 8);
});

test('fire respects pool capacity', () => {
  const s = createGame(1);
  s.playerBullets.count = s.playerBullets.pool.length;
  const fired = tryFire(s, { fire: true });
  assert.equal(fired, false);
  assert.equal(s.playerBullets.count, s.playerBullets.pool.length);
});

test('tryFire returns true on success', () => {
  const s = createGame(1);
  const fired = tryFire(s, { fire: true });
  assert.equal(fired, true);
  assert.equal(s.playerBullets.count, 1);
  assert.equal(s.player.fireCd, PLAYER.fireCd);
});

test('clampToArena keeps player on boundary at the same angle', () => {
  const s = createGame(1);
  s.player.x = ARENA.x + 500;
  s.player.y = ARENA.y + 0;
  clampToArena(s);
  assert.equal(s.player.x, ARENA.x + ARENA.r - PLAYER.r);
  assert.equal(s.player.y, ARENA.y);
});

test('clampToArena leaves in-bounds player untouched', () => {
  const s = createGame(1);
  s.player.x = 500;
  s.player.y = 300;
  clampToArena(s);
  assert.equal(s.player.x, 500);
  assert.equal(s.player.y, 300);
});
