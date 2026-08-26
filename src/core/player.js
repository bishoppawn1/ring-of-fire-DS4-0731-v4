// Player: movement, dash, health, i-frames, firing. Pure state transforms.

import { ARENA, PLAYER } from './constants.js';

// Bullet spawn offset from the player center, along the facing direction.
const BULLET_OFFSET = 8;

/**
 * Spawn one player bullet from the preallocated pool.
 * Respects pool capacity: silently returns false when the pool is full.
 */
function spawnPlayerBullet(state, x, y) {
  const bullets = state.playerBullets;
  if (bullets.count >= bullets.pool.length) return false;
  for (let i = 0; i < bullets.pool.length; i++) {
    const slot = bullets.pool[i];
    if (slot.active) continue;
    slot.x = x;
    slot.y = y;
    slot.vx = 0;
    slot.vy = -PLAYER.bulletSpeed;
    slot.r = PLAYER.bulletR;
    slot.hitR = PLAYER.bulletR * 0.7;
    slot.life = PLAYER.bulletLife;
    slot.active = true;
    bullets.count++;
    return true;
  }
  return false;
}

/** Apply input direction to velocity (diagonals normalized), then integrate. */
function movePlayer(state, input, dt) {
  const p = state.player;
  const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(dx, dy);
  const speed = p.dashT > 0 ? PLAYER.dashSpeed : PLAYER.speed;
  if (len > 0) {
    p.vx = (dx / len) * speed;
    p.vy = (dy / len) * speed;
    p.facingX = dx / len;
    p.facingY = dy / len;
  } else {
    p.vx = 0;
    p.vy = 0;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}

/**
 * Dash: edge-triggered on input.dash === true, blocked by cooldown or an
 * active dash. Grants brief i-frames. Returns true when the dash starts.
 */
export function tryDash(state, input) {
  const p = state.player;
  if (input.dash === true && p.dashCd <= 0 && p.dashT <= 0) {
    p.dashT = PLAYER.dashTime;
    p.dashCd = PLAYER.dashCd;
    p.invulnT = Math.max(p.invulnT, PLAYER.dashInvuln);
    return true;
  }
  return false;
}

/**
 * Fire: hold-to-fire while fireCd is expired. Returns true when a bullet
 * was actually spawned (pool capacity may cause a silent drop).
 */
export function tryFire(state, input) {
  const p = state.player;
  if (input.fire === true && p.fireCd <= 0) {
    if (spawnPlayerBullet(state, p.x + p.facingX * BULLET_OFFSET, p.y + p.facingY * BULLET_OFFSET)) {
      p.fireCd = PLAYER.fireCd;
      return true;
    }
  }
  return false;
}

/**
 * Damage the player, gated by i-frames. Sets phase to 'gameover' when
 * hp reaches zero. Returns true when damage was applied.
 */
export function damagePlayer(state, amount) {
  const p = state.player;
  if (p.invulnT > 0) return false;
  p.hp -= amount;
  p.invulnT = PLAYER.hitInvuln;
  if (p.hp <= 0) {
    p.hp = 0;
    state.phase = 'gameover';
  }
  return true;
}

/**
 * Clamp the player inside the arena circle: keep the angle from the center,
 * set the distance to arena.r - player.r when the player overflows.
 */
export function clampToArena(state) {
  const p = state.player;
  const a = state.arena;
  const dx = p.x - a.x;
  const dy = p.y - a.y;
  const dist = Math.hypot(dx, dy);
  if (dist + p.r > a.r) {
    const scale = (a.r - p.r) / dist;
    p.x = a.x + dx * scale;
    p.y = a.y + dy * scale;
  }
}

/** One fixed step: timers, dash, movement, firing, arena clamp. */
export function updatePlayer(state, input, dt) {
  const p = state.player;
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.invulnT = Math.max(0, p.invulnT - dt);
  p.fireCd = Math.max(0, p.fireCd - dt);
  p.dashT = Math.max(0, p.dashT - dt);
  tryDash(state, input);
  movePlayer(state, input, dt);
  tryFire(state, input);
  clampToArena(state);
}
