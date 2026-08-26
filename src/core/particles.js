// Pooled particle + floating-text VFX. Deterministic: all randomness comes
// from state.rng.misc (never Math.random), keeping full runs byte-identical
// for a given seed.

const FLOAT = { vx: 0, vy: -30, life: 0.8, color: '#ffffff' };

/**
 * Spawn `count` particles from the state.particles pool.
 * Random life 0.3-0.6s, random speed 20-120 px/s (or `speed` override),
 * random direction. Silent drop when the pool is full.
 */
export function spawnParticles(state, { x, y, count, color, speed }) {
  const pool = state.particles.pool;
  let spawned = 0;
  for (let i = 0; i < pool.length && spawned < count; i++) {
    const slot = pool[i];
    if (slot.active) continue;
    const angle = state.rng.misc.next() * Math.PI * 2;
    const spd = speed ?? (20 + state.rng.misc.next() * 100);
    slot.x = x;
    slot.y = y;
    slot.vx = Math.cos(angle) * spd;
    slot.vy = Math.sin(angle) * spd;
    slot.age = 0;
    slot.life = 0.3 + state.rng.misc.next() * 0.3;
    slot.color = color;
    slot.active = true;
    spawned++;
  }
  state.particles.count += spawned;
}

/** Spawn one floating text from the state.floats pool. Silent drop when full. */
export function spawnFloat(state, { x, y, text }) {
  const pool = state.floats.pool;
  for (let i = 0; i < pool.length; i++) {
    const slot = pool[i];
    if (slot.active) continue;
    slot.x = x;
    slot.y = y;
    slot.vx = FLOAT.vx;
    slot.vy = FLOAT.vy;
    slot.age = 0;
    slot.life = FLOAT.life;
    slot.color = FLOAT.color;
    slot.text = text;
    slot.active = true;
    state.floats.count++;
    return;
  }
}

/** Integrate all active particles and floats; expire slots past their life. */
export function updateParticles(state, dt) {
  for (const group of [state.particles, state.floats]) {
    for (const slot of group.pool) {
      if (!slot.active) continue;
      slot.x += slot.vx * dt;
      slot.y += slot.vy * dt;
      slot.age += dt;
      if (slot.age >= slot.life) {
        slot.active = false;
        group.count--;
      }
    }
  }
}
