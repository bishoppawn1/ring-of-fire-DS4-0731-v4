export const ARENA = { x: 400, y: 400, r: 340 };
export const CANVAS = { w: 800, h: 800 };
export const PLAYER = {
  r: 3, grazeR: 20, hp: 4, speed: 220, dashSpeed: 770, dashTime: 0.15,
  dashCd: 0.8, dashInvuln: 0.25, hitInvuln: 1.0, fireCd: 0.125,
  bulletSpeed: 520, bulletR: 4, bulletLife: 1.2,
  focusSpeed: 110,
  twinOffset: 5,
  spreadL3: 0.21,
  spreadL4: [0.35, 0.175],
  novaCount: 12, novaSpeed: 380, novaR: 5,
  dashBurstCount: 8, dashBurstSpeed: 420, dashBurstR: 3.5,
  grazeCharge: 12, chargeMax: 100,
  bombCount: 10, bombSpeed: 460, bombR: 6, bombLife: 0.5, bombMax: 2, bombInvuln: 0.5,
  seekerTime: 8, seekerTurn: 6,
  comboWindow: 2.0, comboMax: 5,
};
export const BULLET = {
  enemyPool: 1000, playerPool: 64, hitboxScale: 0.7, cullMargin: 60,
  visualR: { small: 5, medium: 8, large: 12 },
};
export const ENEMY_TYPES = {
  shooter: { r: 14, hp: 1, value: 100, fireEvery: 1.6, color: '#ffaa33' },
  radial: { r: 14, hp: 1, value: 150, fireEvery: 2.2, color: '#ff8833' },
  spiral: { r: 14, hp: 2, value: 200, fireEvery: 1.8, color: '#ffcc44' },
  tank: { r: 22, hp: 8, value: 400, fireEvery: 2.5, color: '#dd6644' },
  diver: { r: 10, hp: 1, value: 120, fireEvery: 999, color: '#ff5577' },
  splitter: { r: 12, hp: 1, value: 150, fireEvery: 2.0, color: '#ff9944' },
  sniper: { r: 12, hp: 1, value: 180, fireEvery: 2.4, color: '#ff66aa', chargeTime: 0.6, chargeSpeed: 3.0 },
  mini: { r: 7, hp: 1, value: 50, fireEvery: 999, color: '#ff9944' },
};
export const WAVE = {
  enemyCount: (n) => Math.min(3 + 2 * n, 25),
  spawnInterval: (n) => Math.max(0.9 - 0.05 * n, 0.25),
  bulletSpeed: (n) => Math.min(90 + 12 * n, 260),
  hpScale: (n) => 1 + 0.1 * n,
  bossEvery: 5,
  eliteChance: 0.12,
};
export const BOSS = {
  hp: 400, value: 5000, r: 40, color: '#cc33ff',
  phaseAt: [0.66, 0.33], enrageAt: 0.15,
};
export const PICKUP = {
  pool: 32, life: 8, r: 6, speed: 40, magnetR: 90, magnetSpeed: 300,
  gemValue: 100, dropChance: 0.12,
  weights: { gem: 40, heal: 15, shield: 15, bomb: 10, seeker: 20 },
};
export const STARS = { count: 60 };
export const COLORS = {
  bg: '#0b0e14', ring: '#e8e8f0', player: '#33dd55', playerBullet: '#66ccff',
  enemyBullet: '#ff5566', particle: '#ffdd88', float: '#ffffff',
  weaponL2: '#55ddff', weaponL3: '#77aaff', weaponL4: '#bb99ff',
  nova: '#ffdd88', bomb: '#ff8833', dashBurst: '#66ccff',
  charge: '#ffdd88', star: '#8899bb',
  pickupGem: '#ffdd88', pickupHeal: '#33dd55', pickupShield: '#33aaff',
  pickupBomb: '#ff8833', pickupSeeker: '#cc66ff',
};
export const TIMING = { fixedStep: 1 / 60, maxFrameDelta: 0.05, intermission: 1.5 };
export const POOLS = { particles: 256, floats: 32 };
