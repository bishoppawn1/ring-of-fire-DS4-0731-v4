// Boss entity: orbits the arena center, fires phase-scaled patterns, and dies
// into score + VFX. Deterministic: all randomness comes from state.rng.boss
// (never Math.random).

import { ARENA, BOSS, BULLET, WAVE } from './constants.js';
import { circleOverlap } from './collision.js';
import { swapRemove } from './bullets.js';
import { nWay, ring, spiral } from './patterns.js';
import { spawnParticles, spawnFloat } from './particles.js';
import { spawnPickup } from './pickups.js';

const ORBIT_R = 160;
const ORBIT_SPEED = 0.6;
const JITTER = 0.05;
const FIRE_INTERVAL = [1.4, 1.1, 0.8, 0.5];
const DEATH_PARTICLES = 40;

function orbitX(time) {
  return ARENA.x + ORBIT_R * Math.cos(time * ORBIT_SPEED);
}

function orbitY(time) {
  return ARENA.y + ORBIT_R * Math.sin(time * ORBIT_SPEED);
}

/** 0 above 66% hp, 1 above 33% hp, 2 above 15% hp, 3 enraged below. */
export function bossPhase(boss) {
  const frac = boss.hp / boss.maxHp;
  if (frac > BOSS.phaseAt[0]) return 0;
  if (frac > BOSS.phaseAt[1]) return 1;
  if (frac > BOSS.enrageAt) return 2;
  return 3;
}

/** Create the boss at its orbit position and store it on state. */
export function spawnBoss(state) {
  const boss = {
    x: orbitX(state.time),
    y: orbitY(state.time),
    r: BOSS.r,
    hp: BOSS.hp,
    maxHp: BOSS.hp,
    fireT: 0,
    color: BOSS.color,
    value: BOSS.value,
    alive: true,
  };
  state.boss = boss;
  return boss;
}

/** Aim at the player, jittered ±0.05 via the boss RNG stream. */
function aimedAngle(state, boss) {
  const base = Math.atan2(state.player.y - boss.y, state.player.x - boss.x);
  return base + (state.rng.boss.next() * 2 - 1) * JITTER;
}

/** Phase-0 burst: 3-way spread aimed at the player. */
function fireAimed(state, boss, bs) {
  nWay(state, {
    count: 3,
    spread: 0.6,
    angle: aimedAngle(state, boss),
    speed: bs * 0.8,
    r: BULLET.visualR.medium,
  });
}

/** Fire the current phase's pattern set from the boss position. */
function firePatterns(state, boss) {
  const bs = WAVE.bulletSpeed(state.wave.floor);
  const phase = bossPhase(boss);
  if (phase === 1) {
    ring(state, {
      x: boss.x, y: boss.y,
      count: 12 + state.rng.boss.int(0, 5),
      speed: 130,
      r: BULLET.visualR.small,
    });
  } else if (phase >= 2) {
    ring(state, {
      x: boss.x, y: boss.y,
      count: 16 + state.rng.boss.int(0, 9),
      speed: 150,
      r: BULLET.visualR.small,
    });
    spiral(state, {
      x: boss.x, y: boss.y,
      arms: 3,
      step: 0.4,
      time: state.time,
      speed: 140,
      r: BULLET.visualR.small,
    });
    if (phase === 3) {
      ring(state, {
        x: boss.x, y: boss.y,
        count: 20,
        speed: 170,
        r: BULLET.visualR.small,
      });
    }
  }
  fireAimed(state, boss, bs);
}

/** Reposition via orbit and fire on the phase-scaled timer. */
export function updateBoss(state, dt) {
  const boss = state.boss;
  if (boss === null) return;
  boss.x = orbitX(state.time);
  boss.y = orbitY(state.time);
  boss.fireT -= dt;
  if (boss.fireT <= 0) {
    firePatterns(state, boss);
    boss.fireT = FIRE_INTERVAL[bossPhase(boss)];
  }
}

/** Player bullets vs boss: consume on contact, kill on hp <= 0. */
export function checkBossHits(state) {
  if (state.boss === null) return;
  const boss = state.boss;
  let i = 0;
  while (i < state.playerBullets.count) {
    const b = state.playerBullets.pool[i];
    if (circleOverlap(b.x, b.y, b.hitR, boss.x, boss.y, boss.r)) {
      state.playerBullets.count = swapRemove(state.playerBullets.pool, state.playerBullets.count, i);
      boss.hp -= 1;
      if (boss.hp <= 0) {
        state.score += BOSS.value;
        state.player.shake = Math.max(state.player.shake, 8);
        spawnParticles(state, { x: boss.x, y: boss.y, count: DEATH_PARTICLES, color: BOSS.color });
        spawnFloat(state, { x: boss.x, y: boss.y, text: '+' + BOSS.value });
        spawnPickup(state, { x: boss.x, y: boss.y, type: 'bomb' });
        spawnPickup(state, { x: boss.x, y: boss.y, type: 'gem' });
        state.boss = null;
        state.phase = 'victory';
        return;
      }
    } else {
      i++;
    }
  }
}
