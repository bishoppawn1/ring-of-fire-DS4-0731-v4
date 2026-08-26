// Enemy lifecycle: spawn, movement (with wall bounce), firing, death.
// Deterministic: all randomness comes from state.rng.spawn.

import { ARENA, ENEMY_TYPES, WAVE, BULLET } from './constants.js';
import { circleOverlap } from './collision.js';
import { swapRemove } from './bullets.js';
import { aimed, ring, spiral, nWay } from './patterns.js';
import { spawnParticles, spawnFloat } from './particles.js';

const TAU = Math.PI * 2;
const SPAWN_DIST = { min: 80, max: 260 };
const SPEED = { shooter: 30, radial: 25, spiral: 0, tank: 15 };

/**
 * Spawn an enemy at a random ring position with a random drift velocity.
 * Consumes exactly 3 values from state.rng.spawn: angle, distance, direction.
 */
export function spawnEnemy(state, type) {
  const angle = state.rng.spawn.next() * TAU;
  const dist = state.rng.spawn.float(SPAWN_DIST.min, SPAWN_DIST.max);
  const dir = state.rng.spawn.next() * TAU;
  const speed = SPEED[type];
  const t = ENEMY_TYPES[type];
  const hp = Math.round(t.hp * WAVE.hpScale(state.wave.floor));
  const enemy = {
    x: ARENA.x + Math.cos(angle) * dist,
    y: ARENA.y + Math.sin(angle) * dist,
    vx: Math.cos(dir) * speed,
    vy: Math.sin(dir) * speed,
    r: t.r,
    hp,
    maxHp: hp,
    type,
    fireT: 0,
    color: t.color,
    value: t.value,
    alive: true,
  };
  state.enemies.push(enemy);
  state.wave.alive += 1;
  return enemy;
}

/** Reflect velocity about the radial unit vector; clamp position inside the arena. */
function bounceOffWall(e, dx, dy, dist) {
  const ux = dx / dist;
  const uy = dy / dist;
  const dot = e.vx * ux + e.vy * uy;
  e.vx -= 2 * dot * ux;
  e.vy -= 2 * dot * uy;
  e.x = ARENA.x + ux * (ARENA.r - e.r);
  e.y = ARENA.y + uy * (ARENA.r - e.r);
}

/** Fire the enemy's pattern; returns nothing (pool drops are silent). */
function fire(state, e) {
  const bs = WAVE.bulletSpeed(state.wave.floor);
  const { x, y } = e;
  if (e.type === 'shooter') {
    aimed(state, { x, y, tx: state.player.x, ty: state.player.y, speed: bs, r: BULLET.visualR.small, jitter: 0.1 });
  } else if (e.type === 'radial') {
    ring(state, { x, y, count: 8 + Math.min(state.wave.floor, 4), speed: bs * 0.8, r: BULLET.visualR.small });
  } else if (e.type === 'spiral') {
    spiral(state, { x, y, arms: 2, step: 0.35, time: state.time, speed: bs * 0.7, r: BULLET.visualR.small });
  } else if (e.type === 'tank') {
    nWay(state, {
      x, y,
      count: 3, spread: 0.5,
      angle: Math.atan2(state.player.y - y, state.player.x - x),
      speed: bs * 0.6, r: BULLET.visualR.medium,
    });
  }
}

/** Integrate enemy movement, bounce off the arena wall, and fire on cooldown. */
export function updateEnemies(state, dt) {
  for (const e of state.enemies) {
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    const dx = e.x - ARENA.x;
    const dy = e.y - ARENA.y;
    const dist = Math.hypot(dx, dy);
    if (dist + e.r > ARENA.r) {
      bounceOffWall(e, dx, dy, dist);
    }
    if (e.fireT <= 0) {
      e.fireT = ENEMY_TYPES[e.type].fireEvery;
      fire(state, e);
    } else {
      e.fireT -= dt;
    }
  }
}

/**
 * Player bullets vs enemies: consume the bullet on contact, damage the enemy,
 * and resolve death (score, particles, float, removal).
 */
export function checkEnemyHits(state) {
  let i = 0;
  while (i < state.playerBullets.count) {
    const b = state.playerBullets.pool[i];
    let hit = false;
    for (let j = 0; j < state.enemies.length; j++) {
      const e = state.enemies[j];
      if (circleOverlap(b.x, b.y, b.hitR, e.x, e.y, e.r)) {
        state.playerBullets.count = swapRemove(state.playerBullets.pool, state.playerBullets.count, i);
        e.hp -= 1;
        if (e.hp <= 0) {
          state.score += e.value;
          spawnParticles(state, { x: e.x, y: e.y, count: e.type === 'tank' ? 24 : 10, color: e.color });
          spawnFloat(state, { x: e.x, y: e.y, text: '+' + e.value });
          const last = state.enemies.length - 1;
          state.enemies[j] = state.enemies[last];
          state.enemies.pop();
          state.wave.alive -= 1;
        }
        hit = true;
        break;
      }
    }
    if (!hit) i++;
  }
}

