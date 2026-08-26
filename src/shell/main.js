// Browser bootstrap: wires core (state/update) to render (draw/loop), the
// DOM (HUD, overlays, banner), high-score persistence, seed input, and
// synthesized sound. The banner uses a closure setTimeout so game state
// stays deterministic (no timers inside core).

import { createGame } from '../core/state.js';
import { updateGame } from '../core/update.js';
import { draw } from '../render/renderer.js';
import { createLoop } from '../render/loop.js';
import { createInput } from './input.js';
import { sfx, setMuted } from './sfx.js';

const BANNER_MS = 1500;
const BEST_KEY = 'rof-highscore';

let state = createGame(Date.now() >>> 0);
const input = createInput(window);
const ctx = document.getElementById('game').getContext('2d');

const $ = (id) => document.getElementById(id);
const hud = {
  hp: $('hp'),
  floor: $('floor'),
  score: $('score'),
  dash: $('dash'),
  bomb: $('bomb'),
  seed: $('seed'),
  combo: $('combo'),
  mute: $('mute'),
};
const overlays = {
  menu: $('menu'),
  gameover: $('gameover'),
  paused: $('paused'),
  victory: $('victory'),
};
const banner = $('banner');
const seedInput = $('seed-input');

let bannerTimer = null;
let lastFloor = state.wave.floor;
let bossSeen = state.boss !== null;
let muted = false;
let bestSaved = false;
let best = Number(localStorage.getItem(BEST_KEY) ?? 0);
let prev = { hp: 4, bombs: 2, charge: 0, dashT: 0, score: 0, phase: 'menu', alive: 0, boss: null, pickups: 0 };

function showBanner(text) {
  banner.textContent = text;
  banner.hidden = false;
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => {
    banner.hidden = true;
  }, BANNER_MS);
}

function updateHud() {
  hud.hp.textContent = state.player.hp;
  hud.floor.textContent = state.wave.floor;
  hud.score.textContent = state.score;
  hud.dash.textContent = state.player.dashCd <= 0 ? 'READY' : state.player.dashCd.toFixed(1);
  hud.bomb.textContent = state.player.bombs;
  hud.seed.textContent = state.seed;
  hud.combo.hidden = state.player.combo < 2;
  hud.combo.textContent = 'x' + state.player.combo;
}

function saveBest() {
  if (state.score > best) {
    best = state.score;
    localStorage.setItem(BEST_KEY, String(best));
    return true;
  }
  return false;
}

function syncOverlays() {
  overlays.menu.hidden = state.phase !== 'menu';
  overlays.gameover.hidden = state.phase !== 'gameover';
  overlays.paused.hidden = state.phase !== 'paused';
  overlays.victory.hidden = state.phase !== 'victory';
  if (state.phase === 'gameover') {
    $('final-score').textContent = state.score;
    if (!bestSaved) {
      bestSaved = true;
      $('new-best').hidden = !saveBest();
    }
  }
  if (state.phase === 'victory') {
    $('victory-score').textContent = state.score;
    if (!bestSaved) {
      bestSaved = true;
      $('victory-best').hidden = !saveBest();
    }
  }
  $('best-score').textContent = best;
}

function startGame() {
  const raw = seedInput.value.trim();
  state = createGame(raw === '' ? Date.now() >>> 0 : raw);
  state.phase = 'playing';
  lastFloor = state.wave.floor;
  bossSeen = false;
  bestSaved = false;
  prev = {
    hp: state.player.hp, bombs: state.player.bombs, charge: 0, dashT: 0,
    score: 0, phase: 'playing', alive: 0, boss: null, pickups: 0,
  };
  updateHud();
  syncOverlays();
}

function toggleMute() {
  muted = !muted;
  setMuted(muted);
  hud.mute.textContent = muted ? 'MUTE: ON' : 'MUTE: OFF';
}

function hookSfx() {
  const p = state.player;
  if (p.hp < prev.hp) sfx.hit();
  if (p.bombs < prev.bombs) sfx.bomb();
  if (prev.charge === 100 && p.charge === 0) sfx.nova();
  if (p.dashT > 0 && prev.dashT === 0) sfx.dash();
  if (state.score - prev.score === 10) sfx.graze();
  if (state.wave.alive < prev.alive) sfx.kill();
  if (state.pickups.count < prev.pickups) sfx.pickup();
  if (state.boss === null && prev.boss !== null) sfx.bossDeath();
  if (state.phase === 'gameover' && prev.phase !== 'gameover') sfx.gameover();
  if (state.phase === 'victory' && prev.phase !== 'victory') sfx.victory();
  prev = {
    hp: p.hp, bombs: p.bombs, charge: p.charge, dashT: p.dashT,
    score: state.score, phase: state.phase, alive: state.wave.alive,
    boss: state.boss, pickups: state.pickups.count,
  };
}

function update(dt) {
  const keys = input.get();
  if (keys.mute) toggleMute();
  if (keys.start && state.phase === 'menu') startGame();
  if (keys.restart && state.phase === 'gameover') startGame();
  if (keys.pause) {
    if (state.phase === 'playing') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'playing';
  }
  updateGame(state, keys, dt);
  hookSfx();

  if (state.wave.floor !== lastFloor) {
    lastFloor = state.wave.floor;
    showBanner(`FLOOR ${state.wave.floor}`);
  }
  if (state.boss !== null && !bossSeen) {
    bossSeen = true;
    showBanner('BOSS');
  } else if (state.boss === null) {
    bossSeen = false;
  }
}

function render() {
  draw(state, ctx);
  updateHud();
  syncOverlays();
}

$('start-btn').addEventListener('click', () => {
  if (state.phase === 'menu') startGame();
});
$('restart-btn').addEventListener('click', () => {
  if (state.phase === 'gameover') startGame();
});
$('victory-restart-btn').addEventListener('click', () => {
  if (state.phase === 'victory') startGame();
});

const loop = createLoop({ update, render });
loop.start();

window.__ringOfFire = {
  get state() {
    return state;
  },
};
