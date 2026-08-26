// Canvas 2D renderer: a pure function of game state.
// Draws to any CanvasRenderingContext2D-like object; no DOM access.
// Shape-only coupling: reads state.enemies / state.boss / pools, never
// imports enemies.js, waves.js, or boss.js.

import { ARENA, CANVAS, COLORS, PLAYER, PICKUP, STARS } from '../core/constants.js';

const BOSS_BAR = { w: 400, h: 8, yOffset: 30 };
const PARTICLE_R = 2;
const FLOAT_FONT = '14px monospace';
const CHARGE_RING_R = PLAYER.r + 4;
const PICKUP_R = PICKUP.r;

function hash2(a, b) {
  let h = ((a * 374761393 + b * 668265263) >>> 0) ^ (a >>> 0);
  h = ((h ^ (h >>> 13)) * 1274126177) >>> 0;
  return h / 4294967296;
}

/** Deterministic starfield: positions and drift derive from seed + time. */
function drawStars(state, ctx) {
  const seed = state.seed ?? 0;
  const t = state.time ?? 0;
  ctx.fillStyle = COLORS.star;
  for (let i = 0; i < STARS.count; i++) {
    const x = hash2(i, seed) * CANVAS.w;
    const speed = 10 + hash2(i + 2000, seed) * 30;
    const y = (hash2(i + 1000, seed) * CANVAS.h + t * speed) % CANVAS.h;
    const r = 0.5 + hash2(i + 3000, seed) * 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Deterministic shake offset from amplitude + tick (no rng in render). */
function shakeOffset(state) {
  const amp = state.player?.shake ?? 0;
  if (amp <= 0) return null;
  const t = state.tick ?? 0;
  const h1 = ((t * 1103515245 + 12345) % 1000) / 1000;
  const h2 = ((t * 2654435761 + 54321) % 1000) / 1000;
  return { x: (h1 * 2 - 1) * amp, y: (h2 * 2 - 1) * amp };
}

function drawPlayer(state, ctx) {
  const p = state.player;
  const invuln = p.invulnT ?? 0;
  if (invuln > 0 && Math.floor(invuln * 10) % 2 === 1) return;
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.arc(p.x, p.y, PLAYER.r, 0, Math.PI * 2);
  ctx.fill();
  const charge = p.charge ?? 0;
  if (charge > 0) {
    ctx.strokeStyle = COLORS.charge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, CHARGE_RING_R, -Math.PI / 2, -Math.PI / 2 + (charge / PLAYER.chargeMax) * Math.PI * 2);
    ctx.stroke();
  }
}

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

  // 2. Starfield (unshaken backdrop).
  drawStars(state, ctx);

  // 3. Scene (shaken as one unit).
  const shake = shakeOffset(state);
  if (shake !== null) ctx.save();
  if (shake !== null) ctx.translate(shake.x, shake.y);

  // 4. Arena ring.
  ctx.beginPath();
  ctx.arc(ARENA.x, ARENA.y, ARENA.r, 0, Math.PI * 2);
  ctx.strokeStyle = COLORS.ring;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 5. Player (hidden outside playing/paused; blinks during i-frames).
  if (state.phase === 'playing' || state.phase === 'paused') {
    drawPlayer(state, ctx);
  }

  // 6. Player bullets (each uses its own color).
  for (let i = 0; i < state.playerBullets.count; i += 1) {
    const b = state.playerBullets.pool[i];
    if (!b.active) continue;
    ctx.fillStyle = b.color || COLORS.playerBullet;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. Enemy bullets (each uses its own color).
  for (let i = 0; i < state.bullets.count; i += 1) {
    const b = state.bullets.pool[i];
    if (!b.active) continue;
    ctx.fillStyle = b.color;
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 8. Enemies.
  for (let i = 0; i < state.enemies.length; i += 1) {
    const e = state.enemies[i];
    ctx.fillStyle = e.color;
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
    ctx.fill();
    if (e.type === 'sniper' && e.chargeT > 0) {
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + 4, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 9. Boss + HP bar.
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

  // 10. Pickups.
  const pickups = state.pickups ?? { pool: [], count: 0 };
  for (let i = 0; i < pickups.count; i += 1) {
    const p = pickups.pool[i];
    if (!p.active) continue;
    ctx.fillStyle = COLORS['pickup' + p.type[0].toUpperCase() + p.type.slice(1)] ?? COLORS.pickupGem;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PICKUP_R, 0, Math.PI * 2);
    ctx.fill();
  }

  // 11. Particles.
  for (let i = 0; i < state.particles.count; i += 1) {
    const p = state.particles.pool[i];
    if (!p.active) continue;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PARTICLE_R, 0, Math.PI * 2);
    ctx.fill();
  }

  // 12. Floating text.
  ctx.font = FLOAT_FONT;
  ctx.textAlign = 'center';
  for (let i = 0; i < state.floats.count; i += 1) {
    const f = state.floats.pool[i];
    if (!f.active) continue;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }

  if (shake !== null) ctx.restore();
}
