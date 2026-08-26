// Update orchestrator: one fixed timestep composing every subsystem.
// Order is pinned for determinism: waves spawn before enemies act, enemies
// fire before the boss, hits resolve after movement, particles run last.

import { updatePlayer } from './player.js';
import { updateWaves } from './waves.js';
import { updateEnemies, checkEnemyHits, checkEnemyContact } from './enemies.js';
import { updateBoss, checkBossHits } from './boss.js';
import { updateBullets, checkBulletHits, checkGraze, cullBullets } from './bullets.js';
import { updatePickups, collectPickups } from './pickups.js';
import { updateParticles } from './particles.js';

/**
 * Advance the game by one fixed step of dt seconds.
 * No-op outside the 'playing' phase.
 * @param {object} state Game state from createGame(seed).
 * @param {object} input {left,right,up,down,fire,dash}.
 * @param {number} dt Fixed timestep in seconds.
 */
export function updateGame(state, input, dt) {
  if (state.phase !== 'playing') return;
  updatePlayer(state, input, dt);
  updateWaves(state, dt);
  updateEnemies(state, dt);
  updateBoss(state, dt);
  updateBullets(state, dt);
  updatePickups(state, dt);
  collectPickups(state);
  checkEnemyHits(state);
  checkBossHits(state);
  checkBulletHits(state);
  checkEnemyContact(state);
  checkGraze(state);
  cullBullets(state);
  updateParticles(state, dt);
  state.tick += 1;
  state.time += dt;
}
