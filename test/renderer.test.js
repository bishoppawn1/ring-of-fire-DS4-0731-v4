import { test } from 'node:test';
import assert from 'node:assert/strict';

import { draw } from '../src/render/renderer.js';
import { createGame } from '../src/core/state.js';
import { ARENA, CANVAS, COLORS, PLAYER, STARS } from '../src/core/constants.js';
import { spawnPickup } from '../src/core/pickups.js';

// Recording mock: every shape call is pushed onto `calls` as a tuple.
// fillStyle/strokeStyle/lineWidth/font/textAlign are plain properties.
function mockCtx() {
  const calls = [];
  return {
    fillStyle: '', strokeStyle: '', lineWidth: 0, font: '', textAlign: '',
    calls,
    beginPath() {},
    arc(x, y, r) { calls.push(['arc', x, y, r]); },
    fill() {},
    stroke() {},
    fillRect(x, y, w, h) { calls.push(['fillRect', x, y, w, h]); },
    fillText(t, x, y) { calls.push(['fillText', t, x, y]); },
    save() {},
    restore() {},
    translate(x, y) { calls.push(['translate', x, y]); },
  };
}

const arcs = (ctx) => ctx.calls.filter((c) => c[0] === 'arc');
const rects = (ctx) => ctx.calls.filter((c) => c[0] === 'fillRect');
const texts = (ctx) => ctx.calls.filter((c) => c[0] === 'fillText');
const hasArc = (ctx, x, y, r) => arcs(ctx).some((c) => c[1] === x && c[2] === y && c[3] === r);

test('menu phase: background fill + stars + arena ring only, no player', () => {
  const state = createGame(1);
  const ctx = mockCtx();
  draw(state, ctx);
  assert.ok(rects(ctx).some((c) => c[1] === 0 && c[2] === 0 && c[3] === CANVAS.w && c[4] === CANVAS.h));
  assert.ok(hasArc(ctx, ARENA.x, ARENA.y, ARENA.r));
  assert.equal(arcs(ctx).length, 1 + STARS.count); // ring + starfield only
});

test('player drawn at its position during play and pause', () => {
  const state = createGame(1);
  state.phase = 'playing';
  state.player.x = 500;
  state.player.y = 300;
  const ctx = mockCtx();
  draw(state, ctx);
  assert.ok(hasArc(ctx, 500, 300, 3));
  assert.equal(ctx.fillStyle, COLORS.player);

  state.phase = 'paused';
  const pausedCtx = mockCtx();
  draw(state, pausedCtx);
  assert.ok(hasArc(pausedCtx, 500, 300, 3));
});

test('player bullets drawn for each active pool slot', () => {
  const state = createGame(1);
  state.phase = 'playing';
  const slots = state.playerBullets.pool;
  slots[0].x = 120; slots[0].y = 130; slots[0].r = 4; slots[0].active = true;
  slots[1].x = 220; slots[1].y = 230; slots[1].r = 4; slots[1].active = true;
  state.playerBullets.count = 2;
  const ctx = mockCtx();
  draw(state, ctx);
  assert.ok(hasArc(ctx, 120, 130, 4));
  assert.ok(hasArc(ctx, 220, 230, 4));
  assert.equal(ctx.fillStyle, COLORS.playerBullet);
});

test('enemy bullets drawn for each active pool slot with slot color', () => {
  const state = createGame(1);
  state.phase = 'playing';
  const slots = state.bullets.pool;
  slots[0].x = 100; slots[0].y = 110; slots[0].r = 5; slots[0].color = '#ff5566'; slots[0].active = true;
  slots[1].x = 200; slots[1].y = 210; slots[1].r = 6; slots[1].color = '#ffaa33'; slots[1].active = true;
  slots[2].x = 300; slots[2].y = 310; slots[2].r = 7; slots[2].color = '#66ccff'; slots[2].active = true;
  state.bullets.count = 3;
  const ctx = mockCtx();
  draw(state, ctx);
  assert.ok(hasArc(ctx, 100, 110, 5));
  assert.ok(hasArc(ctx, 200, 210, 6));
  assert.ok(hasArc(ctx, 300, 310, 7));
  assert.equal(ctx.fillStyle, '#66ccff'); // last bullet's color wins
});

test('enemies drawn from state.enemies array', () => {
  const state = createGame(1);
  state.phase = 'playing';
  state.enemies.push({ x: 400, y: 250, r: 14, color: '#ffaa33' });
  const ctx = mockCtx();
  draw(state, ctx);
  assert.ok(hasArc(ctx, 400, 250, 14));
  assert.equal(ctx.fillStyle, '#ffaa33');
});

test('boss drawn with HP bar width scaled to hp/maxHp', () => {
  const state = createGame(1);
  state.phase = 'playing';
  state.boss = { x: 400, y: 300, r: 40, hp: 400, maxHp: 400, color: '#cc33ff' };

  let ctx = mockCtx();
  draw(state, ctx);
  assert.ok(hasArc(ctx, 400, 300, 40));
  assert.equal(ctx.fillStyle, '#ff3355'); // HP bar drawn after boss circle
  assert.ok(rects(ctx).some((c) =>
    c[1] === ARENA.x - 200 && c[2] === ARENA.y - ARENA.r - 30 && c[3] === 400 && c[4] === 8,
  ));

  state.boss.hp = 200;
  ctx = mockCtx();
  draw(state, ctx);
  assert.ok(rects(ctx).some((c) => c[3] === 200 && c[4] === 8));
});

test('floating text drawn with slot text and position', () => {
  const state = createGame(1);
  state.phase = 'playing';
  const slots = state.floats.pool;
  slots[0].x = 250; slots[0].y = 260; slots[0].text = '+100'; slots[0].color = '#ffffff'; slots[0].active = true;
  state.floats.count = 1;
  const ctx = mockCtx();
  draw(state, ctx);
  assert.ok(texts(ctx).some((c) => c[1] === '+100' && c[2] === 250 && c[3] === 260));
  assert.equal(ctx.font, '14px monospace');
  assert.equal(ctx.textAlign, 'center');
});

test('particles drawn one arc per active slot, inactive slots skipped', () => {
  const state = createGame(1);
  state.phase = 'menu';
  const slots = state.particles.pool;
  slots[0].x = 10; slots[0].y = 20; slots[0].color = '#ffdd88'; slots[0].active = true;
  slots[1].x = 30; slots[1].y = 40; slots[1].color = '#ffdd88'; slots[1].active = true;
  slots[2].x = 50; slots[2].y = 60; slots[2].color = '#ffdd88'; slots[2].active = true;
  slots[3].x = 999; slots[3].y = 999; slots[3].active = false;
  state.particles.count = 4;
  const ctx = mockCtx();
  draw(state, ctx);
  assert.equal(arcs(ctx).length, 4 + STARS.count); // stars + arena ring + 3 active particles
  assert.ok(hasArc(ctx, 10, 20, 2));
  assert.ok(hasArc(ctx, 30, 40, 2));
  assert.ok(hasArc(ctx, 50, 60, 2));
  assert.ok(!hasArc(ctx, 999, 999, 2));
});

test('hand-built state renders pinned shapes (shape-only coupling)', () => {
  // No imports from enemies.js/waves.js/boss.js: plain object literals only.
  const state = {
    phase: 'playing',
    player: { x: 100, y: 200, r: 3 },
    playerBullets: { pool: [], count: 0 },
    bullets: {
      pool: [{ x: 310, y: 320, r: 6, color: '#ff5566', active: true }],
      count: 1,
    },
    enemies: [{ x: 500, y: 510, r: 14, color: '#ffaa33' }],
    boss: { x: 400, y: 350, r: 40, hp: 200, maxHp: 400, color: '#cc33ff' },
    particles: {
      pool: [{ x: 600, y: 610, color: '#ffdd88', active: true }],
      count: 1,
    },
    floats: {
      pool: [{ x: 700, y: 710, text: '+50', color: '#ffffff', active: true }],
      count: 1,
    },
  };
  const ctx = mockCtx();
  draw(state, ctx);
  assert.ok(hasArc(ctx, 100, 200, 3));
  assert.ok(hasArc(ctx, 310, 320, 6));
  assert.ok(hasArc(ctx, 500, 510, 14));
  assert.ok(hasArc(ctx, 400, 350, 40));
  assert.ok(hasArc(ctx, 600, 610, 2));
  assert.ok(texts(ctx).some((c) => c[1] === '+50' && c[2] === 700 && c[3] === 710));
  assert.ok(rects(ctx).some((c) => c[3] === 200 && c[4] === 8));
});

test('starfield is deterministic for the same seed', () => {
  const a = mockCtx();
  draw(createGame(7), a);
  const b = mockCtx();
  draw(createGame(7), b);
  const starArcs = (ctx) => arcs(ctx).filter((c) => c[3] < 2);
  assert.equal(starArcs(a).length, STARS.count);
  assert.deepEqual(starArcs(a), starArcs(b));
});

test('charge ring draws around the player proportional to charge', () => {
  const state = createGame(1);
  state.phase = 'playing';
  state.player.charge = 50;
  const ctx = mockCtx();
  draw(state, ctx);
  assert.ok(hasArc(ctx, 400, 400, PLAYER.r + 4), 'charge ring present');
  state.player.charge = 0;
  const empty = mockCtx();
  draw(state, empty);
  assert.ok(!hasArc(empty, 400, 400, PLAYER.r + 4), 'no ring at zero charge');
});

test('invuln blink skips the player draw on blink ticks', () => {
  const state = createGame(1);
  state.phase = 'playing';
  state.player.invulnT = 0.35; // floor(3.5) % 2 === 1 -> blink off
  const off = mockCtx();
  draw(state, off);
  assert.ok(!hasArc(off, 400, 400, PLAYER.r), 'player hidden during blink');
  state.player.invulnT = 0.25; // floor(2.5) % 2 === 0 -> visible
  const on = mockCtx();
  draw(state, on);
  assert.ok(hasArc(on, 400, 400, PLAYER.r), 'player visible between blinks');
});

test('screen shake translates the scene when active', () => {
  const state = createGame(1);
  state.phase = 'playing';
  state.player.shake = 4;
  state.tick = 5;
  const ctx = mockCtx();
  draw(state, ctx);
  const translates = ctx.calls.filter((c) => c[0] === 'translate');
  assert.equal(translates.length, 1);
  assert.ok(Math.abs(translates[0][1]) > 0 || Math.abs(translates[0][2]) > 0, 'non-zero offset');
  state.player.shake = 0;
  const calm = mockCtx();
  draw(state, calm);
  assert.equal(calm.calls.filter((c) => c[0] === 'translate').length, 0, 'no shake, no translate');
});

test('player bullets draw with their own color', () => {
  const state = createGame(1);
  state.phase = 'playing';
  const slots = state.playerBullets.pool;
  slots[0].x = 120; slots[0].y = 130; slots[0].r = 4; slots[0].color = '#66ccff'; slots[0].active = true;
  slots[1].x = 220; slots[1].y = 230; slots[1].r = 4; slots[1].color = '#bb99ff'; slots[1].active = true;
  state.playerBullets.count = 2;
  const ctx = mockCtx();
  draw(state, ctx);
  assert.equal(ctx.fillStyle, '#bb99ff'); // last bullet's color wins
});

test('pickups draw with their type color', () => {
  const state = createGame(1);
  state.phase = 'playing';
  spawnPickup(state, { x: 300, y: 310, type: 'gem' });
  spawnPickup(state, { x: 500, y: 510, type: 'seeker' });
  const ctx = mockCtx();
  draw(state, ctx);
  assert.ok(hasArc(ctx, 300, 310, 6));
  assert.ok(hasArc(ctx, 500, 510, 6));
  assert.equal(ctx.fillStyle, COLORS.pickupSeeker);
});
