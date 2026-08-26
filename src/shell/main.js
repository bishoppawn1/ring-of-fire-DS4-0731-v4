// Browser bootstrap: wires core (state/update) to render (draw/loop) and
// the DOM (HUD, overlays, banner). The banner uses a closure setTimeout so
// game state stays deterministic (no timers inside core).

import { createGame } from '../core/state.js';
import { updateGame } from '../core/update.js';
import { draw } from '../render/renderer.js';
import { createLoop } from '../render/loop.js';
import { createInput } from './input.js';

const BANNER_MS = 1500;

let state = createGame(Date.now() >>> 0);
const input = createInput(window);
const ctx = document.getElementById('game').getContext('2d');

const $ = (id) => document.getElementById(id);
const hud = {
  hp: $('hp'),
  floor: $('floor'),
  score: $('score'),
  dash: $('dash'),
};
const overlays = {
  menu: $('menu'),
  gameover: $('gameover'),
  paused: $('paused'),
  victory: $('victory'),
};
const banner = $('banner');

let bannerTimer = null;
let lastFloor = state.wave.floor;
let bossSeen = state.boss !== null;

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
}

function syncOverlays() {
  overlays.menu.hidden = state.phase !== 'menu';
  overlays.gameover.hidden = state.phase !== 'gameover';
  overlays.paused.hidden = state.phase !== 'paused';
  overlays.victory.hidden = state.phase !== 'victory';
  if (state.phase === 'gameover') $('final-score').textContent = state.score;
  if (state.phase === 'victory') $('victory-score').textContent = state.score;
}

function restartGame() {
  state = createGame(Date.now() >>> 0);
  state.phase = 'playing';
  lastFloor = state.wave.floor;
  bossSeen = false;
  updateHud();
  syncOverlays();
}

function update(dt) {
  const keys = input.get();
  if (keys.start && state.phase === 'menu') state.phase = 'playing';
  if (keys.restart && state.phase === 'gameover') restartGame();
  if (keys.pause) {
    if (state.phase === 'playing') state.phase = 'paused';
    else if (state.phase === 'paused') state.phase = 'playing';
  }
  updateGame(state, keys, dt);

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
  if (state.phase === 'menu') state.phase = 'playing';
});
$('restart-btn').addEventListener('click', restartGame);
$('victory-restart-btn').addEventListener('click', restartGame);

const loop = createLoop({ update, render });
loop.start();

window.__ringOfFire = {
  get state() {
    return state;
  },
};
