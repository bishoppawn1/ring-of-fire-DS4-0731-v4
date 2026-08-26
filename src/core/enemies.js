// Enemy lifecycle: spawn (with elite variants), movement (drift, steering,
// wall bounce), firing (aimed/radial/spiral/n-way/charged sniper), death
// (score, particles, drops, splitter minis), and contact damage.
// Deterministic: all randomness comes from state.rng.spawn / state.rng.misc.

import { ARENA, ENEMY_TYPES, WAVE, BULLET, PLAYER } from './constants.js';
import { circleOverlap } from './collision.js';
import { swapRemove } from './bullets.js';
import { aimed, ring, spiral, nWay } from './patterns.js';
import { spawnParticles, spawnFloat } from './particles.js';
import { spawnPickup, rollDrop } from './pickups.js';
import { damagePlayer } from './player.js';

const TAU = Math.PI * 2;
const SPAWN_DIST = { min: 80, max: 260 };
const SPEED = { shooter: 30, radial: 25, spiral: 0, tank: 15, diver: 170, mini: 90 };
const ELITE = { rMult: 1.4, hpMult: 3, valueMult: 3 };

/**
 * Spawn an enemy at a random ring position with a random drift velocity.
 * Consumes exactly 3 values from state.rng.spawn: angle, distance, direction.
 * @param {boolean} [elite=false] When true, scales size/hp/value up.
 */
export function spawnEnemy(state, type, elite = false) {
  const angle = state.rng.spawn.next() * TAU;
  const dist = state.rng.spawn.float(SPAWN_DIST.min, SPAWN_DIST.max);
  const dir = state.rng.spawn.next() * TAU;
  const speed = SPEED[type] ?? 0;
  const t = ENEMY_TYPES[type];
  const hp = Math.round(t.hp * WAVE.hpScale(state.wave.floor) * (elite ? ELITE.hpMult : 1));
  const enemy = {
    x: ARENA.x + Math.cos(angle) * dist,
    y: ARENA.y + Math.sin(angle) * dist,
    vx: Math.cos(dir) * speed,
    vy: Math.sin(dir) * speed,
    r: t.r * (elite ? ELITE.rMult : 1),
    hp,
    maxHp: hp,
    type,
    elite,
    fireT: 0,
    chargeT: 0,
    color: t.color,
    value: Math.round(t.value * (elite ? ELITE.valueMult : 1)),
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

function steerDiver(e, state) {
  const dx = state.player.x - e.x;
  const dy = state.player.y - e.y;
  const d = Math.hypot(dx, dy);
  if (d > 1e-6) {
    e.vx = (dx / d) * SPEED.diver;
    e.vy = (dy / d) * SPEED.diver;
  }
}

/** Integrate enemy movement, bounce off the arena wall, and fire on cooldown. */
export function updateEnemies(state, dt) {
  for (const e of state.enemies) {
    if (e.type === 'diver') steerDiver(e, state);
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    const dx = e.x - ARENA.x;
    const dy = e.y - ARENA.y;
    const dist = Math.hypot(dx, dy);
    if (dist + e.r > ARENA.r) {
      bounceOffWall(e, dx, dy, dist);
    }
    if (e.type === 'sniper' && e.chargeT > 0) {
      e.chargeT -= dt;
      if (e.chargeT <= 0) {
        e.chargeT = 0;
        aimed(state, {
          x: e.x, y: e.y,
          tx: state.player.x, ty: state.player.y,
          speed: WAVE.bulletSpeed(state.wave.floor) * ENEMY_TYPES.sniper.chargeSpeed,
          r: BULLET.visualR.small,
          jitter: 0,
        });
      }
    } else if (e.fireT <= 0) {
      if (e.type === 'sniper') {
        e.chargeT = ENEMY_TYPES.sniper.chargeTime;
        e.fireT = ENEMY_TYPES.sniper.fireEvery;
      } else {
        e.fireT = ENEMY_TYPES[e.type].fireEvery;
        fire(state, e);
      }
    } else {
      e.fireT -= dt;
    }
  }
}

function killEnemy(state, e, index) {
  if (e.type === 'splitter') {
    const m1 = spawnEnemy(state, 'mini');
    const m2 = spawnEnemy(state, 'mini');
    m1.x = e.x - 10;
    m1.y = e.y;
    m2.x = e.x + 10;
    m2.y = e.y;
  }
  state.player.combo += 1;
  state.player.comboT = PLAYER.comboWindow;
  const mult = Math.min(state.player.combo, PLAYER.comboMax);
  const gained = e.value * mult;
  state.score += gained;
  spawnParticles(state, { x: e.x, y: e.y, count: e.type === 'tank' ? 24 : 10, color: e.color });
  spawnFloat(state, { x: e.x, y: e.y, text: '+' + gained });
  const drop = rollDrop(state, e.elite);
  if (drop !== null) spawnPickup(state, { x: e.x, y: e.y, type: drop });
  const last = state.enemies.length - 1;
  state.enemies[index] = state.enemies[last];
  state.enemies.pop();
  state.wave.alive -= 1;
}

/**
 * Player bullets vs enemies: consume the bullet on contact, damage the enemy,
 * and resolve death (score, particles, float, drops, removal).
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
        if (e.hp <= 0) killEnemy(state, e, j);
        hit = true;
        break;
      }
    }
    if (!hit) i++;
  }
}

/** Enemy bodies damage the player on contact; divers kamikaze and die. */
export function checkEnemyContact(state) {
  const p = state.player;
  let i = 0;
  while (i < state.enemies.length) {
    const e = state.enemies[i];
    if (circleOverlap(p.x, p.y, p.r, e.x, e.y, e.r)) {
      if (e.type === 'diver') {
        state.enemies[i] = state.enemies[state.enemies.length - 1];
        state.enemies.pop();
        state.wave.alive -= 1;
        spawnParticles(state, { x: e.x, y: e.y, count: 10, color: e.color });
        damagePlayer(state, 1);
      } else {
        damagePlayer(state, 1);
        i++;
      }
    } else {
      i++;
    }
  }
}
