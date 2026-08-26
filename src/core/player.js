// Player: movement, dash, health, i-frames, and the full firing arsenal.
// Pure state transforms; deterministic (all randomness via state.rng).

import { ARENA, PLAYER, COLORS } from './constants.js';
import { spawnPlayerBullet } from './bullets.js';
import { spawnParticles } from './particles.js';

const TAU = Math.PI * 2;
const BULLET_OFFSET = 8;
const RING_OFFSET = 6;

function rotate(dir, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: dir.x * c - dir.y * s, y: dir.x * s + dir.y * c };
}

function weaponLevel(state) {
  return Math.min(state.wave.floor, 4);
}

function nearestTarget(state) {
  const p = state.player;
  let best = null;
  let bestD = Infinity;
  const consider = (x, y) => {
    const dx = x - p.x;
    const dy = y - p.y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = { x, y };
    }
  };
  for (const e of state.enemies) consider(e.x, e.y);
  if (state.boss !== null) consider(state.boss.x, state.boss.y);
  return best;
}

function fireDirection(state, input) {
  if (!input.focus) {
    const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const len = Math.hypot(dx, dy);
    if (len > 0) return { x: dx / len, y: dy / len };
  }
  const target = nearestTarget(state);
  if (target !== null) {
    const dx = target.x - state.player.x;
    const dy = target.y - state.player.y;
    const len = Math.hypot(dx, dy);
    if (len > 0) return { x: dx / len, y: dy / len };
  }
  return { x: state.player.facingX, y: state.player.facingY };
}

function spawnPatternBullet(state, dir, ox, oy, opts) {
  const p = state.player;
  const px = -dir.y;
  const py = dir.x;
  const speed = opts.speed ?? PLAYER.bulletSpeed;
  return spawnPlayerBullet(state, {
    x: p.x + dir.x * BULLET_OFFSET + px * ox,
    y: p.y + dir.y * BULLET_OFFSET + py * oy,
    vx: dir.x * speed,
    vy: dir.y * speed,
    r: opts.r ?? PLAYER.bulletR,
    life: PLAYER.bulletLife,
    color: opts.color,
    homing: p.seekerT > 0,
  });
}

function firePattern(state, dir) {
  const lvl = weaponLevel(state);
  const color = [COLORS.playerBullet, COLORS.weaponL2, COLORS.weaponL3, COLORS.weaponL4][lvl - 1];
  let spawned = 0;
  const spawn = (ox, oy) => {
    if (spawnPatternBullet(state, dir, ox, oy, { color }) !== null) spawned++;
  };
  if (lvl === 1) {
    spawn(0, 0);
  } else if (lvl === 2) {
    spawn(PLAYER.twinOffset, 0);
    spawn(-PLAYER.twinOffset, 0);
  } else if (lvl === 3) {
    spawn(0, 0);
    if (spawnPatternBullet(state, rotate(dir, -PLAYER.spreadL3), 0, 0, { color }) !== null) spawned++;
    if (spawnPatternBullet(state, rotate(dir, PLAYER.spreadL3), 0, 0, { color }) !== null) spawned++;
  } else {
    spawn(0, 0);
    for (const a of PLAYER.spreadL4) {
      if (spawnPatternBullet(state, rotate(dir, -a), 0, 0, { color }) !== null) spawned++;
      if (spawnPatternBullet(state, rotate(dir, a), 0, 0, { color }) !== null) spawned++;
    }
  }
  return spawned > 0;
}

function fireNova(state) {
  const p = state.player;
  for (let i = 0; i < PLAYER.novaCount; i++) {
    const a = (i / PLAYER.novaCount) * TAU;
    spawnPlayerBullet(state, {
      x: p.x + Math.cos(a) * RING_OFFSET,
      y: p.y + Math.sin(a) * RING_OFFSET,
      vx: Math.cos(a) * PLAYER.novaSpeed,
      vy: Math.sin(a) * PLAYER.novaSpeed,
      r: PLAYER.novaR,
      life: PLAYER.bulletLife,
      color: COLORS.nova,
    });
  }
  spawnParticles(state, { x: p.x, y: p.y, count: 16, color: COLORS.nova, speed: 200 });
}

function fireDashBurst(state) {
  const p = state.player;
  for (let i = 0; i < PLAYER.dashBurstCount; i++) {
    const a = (i / PLAYER.dashBurstCount) * TAU;
    spawnPlayerBullet(state, {
      x: p.x + Math.cos(a) * RING_OFFSET,
      y: p.y + Math.sin(a) * RING_OFFSET,
      vx: Math.cos(a) * PLAYER.dashBurstSpeed,
      vy: Math.sin(a) * PLAYER.dashBurstSpeed,
      r: PLAYER.dashBurstR,
      life: PLAYER.bulletLife,
      color: COLORS.dashBurst,
    });
  }
}

function applyInputVelocity(state, input, dt) {
  const p = state.player;
  const dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(dx, dy);
  const speed = p.dashT > 0 ? PLAYER.dashSpeed : input.focus ? PLAYER.focusSpeed : PLAYER.speed;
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

export function tryDash(state, input) {
  const p = state.player;
  if (input.dash === true && p.dashCd <= 0 && p.dashT <= 0) {
    p.dashT = PLAYER.dashTime;
    p.dashCd = PLAYER.dashCd;
    p.invulnT = Math.max(p.invulnT, PLAYER.dashInvuln);
    fireDashBurst(state);
    return true;
  }
  return false;
}

export function tryFire(state, input) {
  const p = state.player;
  if (input.fire !== true || p.fireCd > 0) return false;
  if (state.playerBullets.count >= state.playerBullets.pool.length) return false;
  if (p.charge >= PLAYER.chargeMax) {
    p.charge = 0;
    fireNova(state);
    p.fireCd = PLAYER.fireCd;
    return true;
  }
  const dir = fireDirection(state, input);
  p.facingX = dir.x;
  p.facingY = dir.y;
  const fired = firePattern(state, dir);
  if (fired) {
    p.fireCd = PLAYER.fireCd;
    spawnParticles(state, {
      x: p.x + dir.x * BULLET_OFFSET,
      y: p.y + dir.y * BULLET_OFFSET,
      count: 2,
      color: COLORS.playerBullet,
      speed: 60,
    });
  }
  return fired;
}

export function tryBomb(state, input) {
  const p = state.player;
  if (input.bomb !== true || p.bombs <= 0) return false;
  p.bombs -= 1;
  p.invulnT = Math.max(p.invulnT, PLAYER.bombInvuln);
  p.shake = Math.max(p.shake, 6);
  for (let i = 0; i < state.bullets.count; i++) state.bullets.pool[i].active = false;
  state.bullets.count = 0;
  for (let i = 0; i < PLAYER.bombCount; i++) {
    const a = (i / PLAYER.bombCount) * TAU;
    spawnPlayerBullet(state, {
      x: p.x + Math.cos(a) * RING_OFFSET,
      y: p.y + Math.sin(a) * RING_OFFSET,
      vx: Math.cos(a) * PLAYER.bombSpeed,
      vy: Math.sin(a) * PLAYER.bombSpeed,
      r: PLAYER.bombR,
      life: PLAYER.bombLife,
      color: COLORS.bomb,
    });
  }
  spawnParticles(state, { x: p.x, y: p.y, count: 24, color: COLORS.bomb, speed: 260 });
  return true;
}

export function damagePlayer(state, amount) {
  const p = state.player;
  if (p.invulnT > 0) return false;
  if (p.shield > 0) {
    p.shield -= 1;
    p.invulnT = PLAYER.hitInvuln;
    return false;
  }
  p.hp -= amount;
  p.invulnT = PLAYER.hitInvuln;
  p.combo = 0;
  p.comboT = 0;
  p.shake = Math.max(p.shake, 4);
  if (p.hp <= 0) {
    p.hp = 0;
    state.phase = 'gameover';
  }
  return true;
}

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

export function updatePlayer(state, input, dt) {
  const p = state.player;
  p.dashCd = Math.max(0, p.dashCd - dt);
  p.invulnT = Math.max(0, p.invulnT - dt);
  p.fireCd = Math.max(0, p.fireCd - dt);
  p.dashT = Math.max(0, p.dashT - dt);
  p.seekerT = Math.max(0, p.seekerT - dt);
  p.comboT = Math.max(0, p.comboT - dt);
  if (p.comboT <= 0) p.combo = 0;
  p.shake = Math.max(0, p.shake - 20 * dt);
  tryDash(state, input);
  tryBomb(state, input);
  applyInputVelocity(state, input, dt);
  tryFire(state, input);
  if (p.dashT > 0) {
    spawnParticles(state, { x: p.x, y: p.y, count: 2, color: COLORS.player, speed: 40 });
  }
  clampToArena(state);
}
