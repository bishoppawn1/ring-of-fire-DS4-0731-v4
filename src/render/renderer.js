// Canvas 2D renderer: a pure function of game state.
// Draws to any CanvasRenderingContext2D-like object; no DOM access.
// Shape-only coupling: reads state.enemies / state.boss / pools, never
// imports enemies.js, waves.js, or boss.js.

import { ARENA, CANVAS, COLORS, PLAYER } from '../core/constants.js';

const BOSS_BAR = { w: 400, h: 8, yOffset: 30 };
const PARTICLE_R = 2;
const FLOAT_FONT = '14px monospace';

/**
 * Draw the full frame for the given state onto ctx.
 * @param {object} state Game state (see state.js createGame).
 * @param {object} ctx Any CanvasRenderingContext2D-like object.
 * @returns {void}
 */
export function draw(state, ctx) {
  // 1. Background.
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, CANVAS.w, CANVAS.h);

  // 2. Arena ring.
  ctx.beginPath();
  ctx.arc(ARENA.x, ARENA.y, ARENA.r, 0, Math.PI * 2);
  ctx.strokeStyle = COLORS.ring;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 3. Player (hidden outside playing/paused).
  if (state.phase === 'playing' || state.phase === 'paused') {
    ctx.fillStyle = COLORS.player;
    ctx.beginPath();
    ctx.arc(state.player.x, state.player.y, PLAYER.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Player bullets.
  for (let i = 0; i < state.playerBullets.count; i += 1) {
    const b = state.playerBullets.pool[i];
    if (!b.active) continue;
    ctx.fillStyle = COLORS.playerBullet;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 5. Enemy bullets (each uses its own color).
  for (let i = 0; i < state.bullets.count; i += 1) {
    const b = state.bullets.pool[i];
    if (!b.active) continue;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 6. Enemies.
  for (let i = 0; i < state.enemies.length; i += 1) {
    const e = state.enemies[i];
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Boss + HP bar.
  if (state.boss !== null) {
    const boss = state.boss;
    ctx.fillStyle = boss.color;
    ctx.beginPath();
    ctx.arc(boss.x, boss.y, boss.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff3355';
    ctx.fillRect(
      ARENA.x - BOSS_BAR.w / 2,
      ARENA.y - ARENA.r - BOSS_BAR.yOffset,
      BOSS_BAR.w * (boss.hp / boss.maxHp),
      BOSS_BAR.h,
    );
  }

  // 8. Particles.
  for (let i = 0; i < state.particles.count; i += 1) {
    const p = state.particles.pool[i];
    if (!p.active) continue;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PARTICLE_R, 0, Math.PI * 2);
    ctx.fill();
  }

  // 9. Floating text.
  ctx.font = FLOAT_FONT;
  ctx.textAlign = 'center';
  for (let i = 0; i < state.floats.count; i += 1) {
    const f = state.floats.pool[i];
    if (!f.active) continue;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
}
