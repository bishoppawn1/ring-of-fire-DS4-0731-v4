// Tiny WebAudio synth: all sounds generated from oscillators, no assets.
// The AudioContext is created lazily on the first sound (browsers require a
// user gesture before audio is allowed).

let ctx = null;
let muted = false;

export function setMuted(m) {
  muted = m;
}

export function isMuted() {
  return muted;
}

function ensure() {
  if (ctx === null) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

function tone(freq, dur, type = 'square', gain = 0.08, slide = 0) {
  if (muted) return;
  const c = ensure();
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slide !== 0) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  }
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g);
  g.connect(c.destination);
  osc.start(t);
  osc.stop(t + dur);
}

export const sfx = {
  graze: () => tone(1200, 0.05, 'sine', 0.04, 200),
  kill: () => tone(440, 0.08, 'square', 0.06, 220),
  hit: () => tone(160, 0.2, 'sawtooth', 0.1, -80),
  nova: () => tone(880, 0.3, 'sine', 0.08, 400),
  bomb: () => tone(200, 0.4, 'sawtooth', 0.12, -120),
  pickup: () => tone(660, 0.07, 'sine', 0.06, 330),
  dash: () => tone(300, 0.06, 'triangle', 0.05, 300),
  bossDeath: () => {
    tone(220, 0.5, 'sawtooth', 0.1, -100);
    tone(110, 0.6, 'square', 0.08, -50);
  },
  gameover: () => tone(330, 0.4, 'sawtooth', 0.08, -200),
  victory: () => {
    tone(523, 0.15, 'square', 0.07);
    setTimeout(() => tone(659, 0.15, 'square', 0.07), 150);
    setTimeout(() => tone(784, 0.3, 'square', 0.07), 300);
  },
};
