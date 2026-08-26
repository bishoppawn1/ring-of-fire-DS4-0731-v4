import { TIMING } from '../core/constants.js';

// Pure accumulator math. dt is clamped to maxFrameDelta BEFORE accumulation.
// Subtraction loop guarantees remainder < fixedStep (modulo can leak FP epsilon).
export function computeSteps(acc, dt, fixedStep, maxFrameDelta) {
  const total = acc + Math.min(dt, maxFrameDelta);
  let remainder = total;
  let steps = 0;
  while (remainder >= fixedStep) {
    remainder -= fixedStep;
    steps += 1;
  }
  return { steps, remainder };
}

export function createLoop(
  { update, render, fixedStep = TIMING.fixedStep, maxFrameDelta = TIMING.maxFrameDelta },
  { requestAnimationFrame, cancelAnimationFrame, document } = {},
) {
  const raf = requestAnimationFrame ?? globalThis.requestAnimationFrame;
  const caf = cancelAnimationFrame ?? globalThis.cancelAnimationFrame;
  const doc = document ?? globalThis.document;

  let accumulator = 0;
  let last = 0;
  let rafId = null;
  let running = false;

  function frame(now) {
    if (!running) return;
    const dt = last === null ? 0 : (now - last) / 1000;
    last = now;
    const { steps, remainder } = computeSteps(accumulator, dt, fixedStep, maxFrameDelta);
    for (let i = 0; i < steps; i += 1) update(fixedStep);
    accumulator = remainder;
    render();
    rafId = raf(frame);
  }

  function onVisibilityChange() {
    if (doc.hidden) last = null;
  }

  function start() {
    if (running) return;
    running = true;
    last = 0;
    accumulator = 0;
    doc.addEventListener('visibilitychange', onVisibilityChange);
    rafId = raf(frame);
  }

  function stop() {
    if (!running) return;
    running = false;
    if (rafId !== null) caf(rafId);
    rafId = null;
    doc.removeEventListener('visibilitychange', onVisibilityChange);
  }

  return { start, stop };
}
