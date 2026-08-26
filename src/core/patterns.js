// Enemy fire patterns: nWay, ring, spiral, aimed. Pure spawn-callback
// functions; when opts.spawn is absent they fall back to the pooled
// spawnBullet writer. Deterministic: only aimed jitter consumes RNG
// (state.rng.pattern), everything else is a pure function of opts.

import { BULLET, COLORS } from './constants.js';
import { spawnBullet } from './bullets.js';

const TAU = Math.PI * 2;
const DEFAULT_LIFE = 5.0;

/** Build one bullet and hand it to opts.spawn, or the bullet pool. */
function emit(state, opts, angle) {
  const vx = Math.cos(angle) * opts.speed;
  const vy = Math.sin(angle) * opts.speed;
  const bullet = {
    x: opts.x, y: opts.y, vx, vy,
    r: opts.r, hitR: opts.r * BULLET.hitboxScale,
    life: opts.life ?? DEFAULT_LIFE,
    color: opts.color ?? COLORS.enemyBullet,
    grazed: false, active: true,
  };
  if (opts.spawn) return opts.spawn(bullet) ? 1 : 0;
  return spawnBullet(state, bullet) ? 1 : 0;
}

/**
 * Fire `count` bullets evenly spread across [angle - spread/2, angle + spread/2].
 * Returns the number actually spawned (pool capacity may cap it).
 */
export function nWay(state, opts) {
  const { count, angle = 0, spread = TAU } = opts;
  let spawned = 0;
  for (let i = 0; i < count; i++) {
    const offset = count > 1 ? (i / (count - 1) - 0.5) * spread : 0;
    spawned += emit(state, opts, angle + offset);
  }
  return spawned;
}

/** Fire `count` bullets evenly spaced around the full circle. */
export function ring(state, opts) {
  const { count } = opts;
  let spawned = 0;
  for (let i = 0; i < count; i++) {
    spawned += emit(state, opts, (i / count) * TAU);
  }
  return spawned;
}

/** Fire one bullet per arm; the whole pattern rotates with time * step. */
export function spiral(state, opts) {
  const { arms = 1, step = 0.1, time = 0 } = opts;
  let spawned = 0;
  for (let i = 0; i < arms; i++) {
    spawned += emit(state, opts, (i / arms) * TAU + time * step);
  }
  return spawned;
}

/** Fire a single bullet at (tx, ty), plus optional symmetric jitter. */
export function aimed(state, opts) {
  const { tx, ty, jitter = 0 } = opts;
  const base = Math.atan2(ty - opts.y, tx - opts.x);
  const j = jitter > 0 ? (state.rng.pattern.next() * 2 - 1) * jitter : 0;
  return emit(state, opts, base + j);
}
