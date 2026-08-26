// Game state factory: creates the full initial state for a Ring of Fire run.
// Deterministic for a given seed; never uses Math.random.

import { hashString, deriveStreams } from './rng.js';
import { ARENA, PLAYER, BULLET, POOLS, PICKUP } from './constants.js';

/** Normalize a seed: strings hash via FNV-1a to a uint32; numbers pass through. */
function normalizeSeed(seed) {
  return typeof seed === 'string' ? hashString(seed) : seed;
}

/** Preallocate an inert bullet-pool slot array. */
function makeBulletPool(size) {
  const pool = [];
  for (let i = 0; i < size; i++) {
    pool.push({ x: 0, y: 0, vx: 0, vy: 0, r: 0, hitR: 0, life: 0, color: '', grazed: false, homing: false, active: false });
  }
  return pool;
}

/** Preallocate an inert pickup pool slot array. */
function makePickupPool(size) {
  const pool = [];
  for (let i = 0; i < size; i++) {
    pool.push({ x: 0, y: 0, vx: 0, vy: 0, type: '', life: 0, active: false });
  }
  return pool;
}

/** Preallocate an inert particle/float pool slot array. */
function makeFxPool(size) {
  const pool = [];
  for (let i = 0; i < size; i++) {
    pool.push({ x: 0, y: 0, vx: 0, vy: 0, age: 0, life: 0, color: '', text: '', active: false });
  }
  return pool;
}

/**
 * Create the initial game state.
 * @param {number|string} seed Numeric seed, or a string hashed via FNV-1a.
 * @returns {object} Full initial state; every field explicitly set.
 */
export function createGame(seed) {
  return {
    seed: normalizeSeed(seed),
    rng: deriveStreams(seed),
    phase: 'menu',
    tick: 0,
    time: 0,
    arena: { x: ARENA.x, y: ARENA.y, r: ARENA.r },
    score: 0,
    player: {
      x: ARENA.x, y: ARENA.y, vx: 0, vy: 0,
      r: PLAYER.r, grazeR: PLAYER.grazeR, hp: PLAYER.hp, maxHp: PLAYER.hp,
      invulnT: 0, dashT: 0, dashCd: 0, fireCd: 0,
      facingX: 0, facingY: -1,
      charge: 0, bombs: PLAYER.bombMax, shield: 0, seekerT: 0,
      combo: 0, comboT: 0, shake: 0,
    },
    playerBullets: { pool: makeBulletPool(BULLET.playerPool), count: 0, next: 0 },
    bullets: { pool: makeBulletPool(BULLET.enemyPool), count: 0, next: 0 },
    enemies: [],
    boss: null,
    pickups: { pool: makePickupPool(PICKUP.pool), count: 0 },
    wave: { floor: 1, state: 'spawning', intermissionT: 0, queue: [], spawnT: 0, spawned: 0, alive: 0 },
    particles: { pool: makeFxPool(POOLS.particles), count: 0, next: 0 },
    floats: { pool: makeFxPool(POOLS.floats), count: 0, next: 0 },
  };
}
