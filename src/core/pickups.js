// Pickup system: enemy drops (gem/heal/shield/bomb/seeker), drift + magnet
// attraction, and collection effects. Deterministic: all randomness comes
// from state.rng.misc (never Math.random).

import { PICKUP, PLAYER } from './constants.js';
import { spawnFloat } from './particles.js';

function spawnInto(state, { x, y, type }) {
  const pool = state.pickups.pool;
  for (let i = 0; i < pool.length; i++) {
    const slot = pool[i];
    if (slot.active) continue;
    slot.x = x;
    slot.y = y;
    slot.vx = 0;
    slot.vy = PICKUP.speed;
    slot.type = type;
    slot.life = PICKUP.life;
    slot.active = true;
    state.pickups.count++;
    return slot;
  }
  return null;
}

export function spawnPickup(state, { x, y, type }) {
  return spawnInto(state, { x, y, type });
}

/** Roll a drop type; null when no drop occurs. Elite kills always drop. */
export function rollDrop(state, guaranteed = false) {
  if (!guaranteed && state.rng.misc.next() >= PICKUP.dropChance) return null;
  return state.rng.misc.weighted([
    { value: 'gem', w: PICKUP.weights.gem },
    { value: 'heal', w: PICKUP.weights.heal },
    { value: 'shield', w: PICKUP.weights.shield },
    { value: 'bomb', w: PICKUP.weights.bomb },
    { value: 'seeker', w: PICKUP.weights.seeker },
  ]);
}

function applyPickup(state, slot) {
  const p = state.player;
  if (slot.type === 'gem') {
    state.score += PICKUP.gemValue;
    spawnFloat(state, { x: slot.x, y: slot.y, text: '+' + PICKUP.gemValue });
  } else if (slot.type === 'heal') {
    p.hp = Math.min(p.hp + 1, p.maxHp);
    spawnFloat(state, { x: slot.x, y: slot.y, text: '+HP' });
  } else if (slot.type === 'shield') {
    p.shield = Math.min(p.shield + 1, 2);
    spawnFloat(state, { x: slot.x, y: slot.y, text: 'SHIELD' });
  } else if (slot.type === 'bomb') {
    p.bombs = Math.min(p.bombs + 1, 3);
    spawnFloat(state, { x: slot.x, y: slot.y, text: '+BOMB' });
  } else if (slot.type === 'seeker') {
    p.seekerT = PLAYER.seekerTime;
    spawnFloat(state, { x: slot.x, y: slot.y, text: 'SEEKER' });
  }
}

function swapRemovePickup(state, index) {
  const last = state.pickups.count - 1;
  const removed = state.pickups.pool[index];
  state.pickups.pool[index] = state.pickups.pool[last];
  state.pickups.pool[last] = removed;
  removed.active = false;
  return state.pickups.count - 1;
}

/** Drift, magnet pull, and life expiry for all active pickups. */
export function updatePickups(state, dt) {
  const p = state.player;
  let i = 0;
  while (i < state.pickups.count) {
    const slot = state.pickups.pool[i];
    const dx = p.x - slot.x;
    const dy = p.y - slot.y;
    const dist = Math.hypot(dx, dy);
    if (dist < PICKUP.magnetR && dist > 1e-6) {
      const pull = PICKUP.magnetSpeed * dt;
      slot.x += (dx / dist) * pull;
      slot.y += (dy / dist) * pull;
    } else {
      slot.x += slot.vx * dt;
      slot.y += slot.vy * dt;
    }
    slot.life -= dt;
    if (slot.life <= 0) {
      state.pickups.count = swapRemovePickup(state, i);
    } else {
      i++;
    }
  }
}

/** Collect pickups touching the player and apply their effects. */
export function collectPickups(state) {
  const p = state.player;
  let i = 0;
  while (i < state.pickups.count) {
    const slot = state.pickups.pool[i];
    const dx = slot.x - p.x;
    const dy = slot.y - p.y;
    if (dx * dx + dy * dy <= (PICKUP.r + p.r) * (PICKUP.r + p.r)) {
      applyPickup(state, slot);
      state.pickups.count = swapRemovePickup(state, i);
    } else {
      i++;
    }
  }
}
