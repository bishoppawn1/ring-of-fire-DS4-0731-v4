// Wave state machine: spawn queue, intermission, boss floors.
// Deterministic: all randomness comes from state.rng.wave (never Math.random).

import { spawnEnemy } from './enemies.js';
import { spawnBoss } from './boss.js';
import { WAVE, TIMING } from './constants.js';

const MAX_TRANSITIONS_PER_TICK = 8;

/**
 * Build the spawn queue for the current floor from the wave RNG stream.
 * Floor 1: shooter/radial only; spiral + diver unlock at floor 2,
 * tank + splitter at floor 3, sniper at floor 4.
 */
function buildQueue(state) {
  const entries = [
    { value: 'shooter', w: 40 },
    { value: 'radial', w: 30 },
    { value: 'spiral', w: state.wave.floor >= 2 ? 20 : 0 },
    { value: 'tank', w: state.wave.floor >= 3 ? 10 : 0 },
    { value: 'diver', w: state.wave.floor >= 2 ? 15 : 0 },
    { value: 'splitter', w: state.wave.floor >= 3 ? 12 : 0 },
    { value: 'sniper', w: state.wave.floor >= 4 ? 10 : 0 },
  ];
  const queue = [];
  const count = WAVE.enemyCount(state.wave.floor);
  for (let i = 0; i < count; i++) {
    queue.push(state.rng.wave.weighted(entries));
  }
  return queue;
}

/**
 * Advance the wave state machine by dt seconds.
 * Chained transitions (intermission end -> fresh floor queue build) are
 * processed within the same call; each state runs at most once per tick.
 */
export function updateWaves(state, dt) {
  const w = state.wave;
  let transitions = 0;
  while (transitions++ < MAX_TRANSITIONS_PER_TICK) {
    const before = w.state;
    switch (w.state) {
      case 'spawning':
        if (w.queue.length === 0 && w.spawned === 0) {
          // Fresh floor: boss floors spawn the boss, others build a queue.
          if (w.floor % WAVE.bossEvery === 0) {
            spawnBoss(state);
            w.state = 'fighting';
          } else {
            w.queue = buildQueue(state);
            w.spawnT = 0;
          }
        } else {
          w.spawnT -= dt;
          if (w.spawnT <= 0) {
            const elite = state.rng.wave.next() < WAVE.eliteChance;
            spawnEnemy(state, w.queue.shift(), elite);
            w.spawned += 1;
            w.spawnT = WAVE.spawnInterval(w.floor);
            if (w.queue.length === 0 && w.spawned > 0) {
              w.state = 'fighting';
            }
          }
        }
        break;
      case 'fighting':
        if (w.alive === 0 && state.boss === null) {
          w.state = 'intermission';
          w.intermissionT = TIMING.intermission;
        }
        break;
      case 'intermission':
        w.intermissionT -= dt;
        if (w.intermissionT <= 0) {
          w.floor += 1;
          w.spawned = 0;
          w.state = 'spawning';
        }
        break;
    }
    if (w.state === before) break;
  }
}
