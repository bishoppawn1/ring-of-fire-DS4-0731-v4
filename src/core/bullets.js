// Pooled bullet manager: preallocated slot arrays with swap-remove compaction.
// Invariant: active bullets occupy slots 0..count-1 contiguously; count tracks
// the active prefix. Spawn scans from 0 so manually-consumed holes get reused.

import { circleOverlap, within } from './collision.js';
import { BULLET, COLORS, ARENA, PLAYER } from './constants.js';
import { damagePlayer } from './player.js';

const TAU = Math.PI * 2;
const DEFAULT_LIFE = 5.0;
const GRAZE_SCORE = 10;

/** Fill the first inactive slot of a pool; null when the pool is exhausted. */
function spawnInto(container, { x, y, vx, vy, r, color, life, homing }, defaultColor) {
  const pool = container.pool;
  let index = -1;
  for (let i = 0; i < pool.length; i++) {
    if (!pool[i].active) {
      index = i;
      break;
    }
  }
  if (index === -1) return null;
  const b = pool[index];
  b.x = x;
  b.y = y;
  b.vx = vx;
  b.vy = vy;
  b.r = r;
  b.hitR = r * BULLET.hitboxScale;
  b.life = life ?? DEFAULT_LIFE;
  b.color = color ?? defaultColor;
  b.grazed = false;
  b.homing = homing === true;
  b.active = true;
  if (index >= container.count) {
    container.count++;
  }
  return b;
}

/** Spawn an enemy bullet; returns null (silent drop) when the pool is full. */
export function spawnBullet(state, opts) {
  return spawnInto(state.bullets, opts, COLORS.enemyBullet);
}

/** Spawn a player bullet; returns null (silent drop) when the pool is full. */
export function spawnPlayerBullet(state, opts) {
  return spawnInto(state.playerBullets, opts, COLORS.playerBullet);
}

/**
 * Remove the slot at index by moving the last active slot into the hole.
 * The displaced object becomes the inert tail slot; returns count - 1.
 */
export function swapRemove(pool, count, index) {
  const last = count - 1;
  const removed = pool[index];
  pool[index] = pool[last];
  pool[last] = removed;
  removed.active = false;
  return count - 1;
}

/** Steer a homing bullet toward the nearest enemy or boss, capped turn rate. */
function steerHoming(b, state, dt) {
  let best = null;
  let bestD = Infinity;
  const consider = (x, y) => {
    const dx = x - b.x;
    const dy = y - b.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = { x, y };
    }
  };
  for (const e of state.enemies) consider(e.x, e.y);
  if (state.boss !== null) consider(state.boss.x, state.boss.y);
  if (best === null) return;
  const target = Math.atan2(best.y - b.y, best.x - b.x);
  const current = Math.atan2(b.vy, b.vx);
  let diff = target - current;
  while (diff > Math.PI) diff -= TAU;
  while (diff < -Math.PI) diff += TAU;
  const turn = Math.sign(diff) * Math.min(Math.abs(diff), PLAYER.seekerTurn * dt);
  const angle = current + turn;
  const speed = Math.hypot(b.vx, b.vy);
  b.vx = Math.cos(angle) * speed;
  b.vy = Math.sin(angle) * speed;
}

/** Integrate one pool: steer homing, move, age, and swap-remove expired. */
function updatePool(state, container, dt) {
  let i = 0;
  while (i < container.count) {
    const b = container.pool[i];
    if (b.homing) steerHoming(b, state, dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0) {
      container.count = swapRemove(container.pool, container.count, i);
    } else {
      i++;
    }
  }
}

/** Integrate all active bullets in both pools. */
export function updateBullets(state, dt) {
  updatePool(state, state.bullets, dt);
  updatePool(state, state.playerBullets, dt);
}

/** Cull one pool: drop bullets beyond the arena boundary plus margin. */
function cullPool(container) {
  const limit = ARENA.r + BULLET.cullMargin;
  const limitSq = limit * limit;
  let i = 0;
  while (i < container.count) {
    const b = container.pool[i];
    const dx = b.x - ARENA.x;
    const dy = b.y - ARENA.y;
    if (dx * dx + dy * dy > limitSq) {
      container.count = swapRemove(container.pool, container.count, i);
    } else {
      i++;
    }
  }
}

/** Deactivate bullets (both pools) beyond the arena boundary plus margin. */
export function cullBullets(state) {
  cullPool(state.bullets);
  cullPool(state.playerBullets);
}

/** Enemy bullets vs player: consume on contact, damage when not invulnerable. */
export function checkBulletHits(state) {
  const { player } = state;
  let i = 0;
  while (i < state.bullets.count) {
    const b = state.bullets.pool[i];
    if (circleOverlap(b.x, b.y, b.hitR, player.x, player.y, player.r)) {
      state.bullets.count = swapRemove(state.bullets.pool, state.bullets.count, i);
      if (player.invulnT <= 0) {
        damagePlayer(state, 1);
      }
      // Bullet consumed even during i-frames; re-check the moved slot.
    } else {
      i++;
    }
  }
}

/** Award +10 once per bullet that enters the graze radius (i-frames included)
 * and charge the player's NOVA meter. */
export function checkGraze(state) {
  const { player } = state;
  for (let i = 0; i < state.bullets.count; i++) {
    const b = state.bullets.pool[i];
    if (!b.grazed && within(player.x, player.y, player.grazeR + b.hitR, b.x, b.y)) {
      b.grazed = true;
      state.score += GRAZE_SCORE;
      player.charge = Math.min(player.charge + PLAYER.grazeCharge, PLAYER.chargeMax);
    }
  }
}
