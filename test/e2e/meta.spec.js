// meta.spec.js — shell meta features on the real browser build: seed input,
// bomb/focus/mute keys, and high-score persistence.
import { test, expect } from '@playwright/test';
import { hashString } from '../../src/core/rng.js';

async function startRun(page) {
  await page.goto('/');
  await page.click('#start-btn');
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('playing');
}

test('seed input starts a deterministic run and shows in the HUD', async ({ page }) => {
  await page.goto('/');
  await page.fill('#seed-input', 'abc');
  await page.click('#start-btn');
  const expected = hashString('abc');
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.seed))
    .toBe(expected);
  await expect(page.locator('#seed')).toHaveText(String(expected));
});

test('X bomb consumes a charge and clears enemy bullets', async ({ page }) => {
  await startRun(page);
  await page.evaluate(() => {
    const s = window.__ringOfFire.state;
    // Long intermission: no enemies spawn or fire during the assertion.
    s.wave.state = 'intermission';
    s.wave.intermissionT = 10;
    s.wave.alive = 0;
    s.enemies = [];
    s.bullets.pool[0] = {
      x: 300, y: 300, vx: 0, vy: 0, r: 5, hitR: 3.5,
      life: 5, color: '#ff5566', grazed: false, active: true,
    };
    s.bullets.count = 1;
  });
  await page.keyboard.press('KeyX');
  await expect
    .poll(() =>
      page.evaluate(() => {
        const s = window.__ringOfFire.state;
        return s.player.bombs === 1 && s.bullets.count === 0;
      }),
    )
    .toBe(true);
});

test('F focus slows movement to focusSpeed', async ({ page }) => {
  await startRun(page);
  await page.keyboard.down('KeyF');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(1000);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('KeyF');
  const x = await page.evaluate(() => window.__ringOfFire.state.player.x);
  expect(x - 400).toBeLessThan(200); // focusSpeed 110 < normal speed 220
  expect(x - 400).toBeGreaterThan(50);
});

test('M toggles the mute indicator', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('KeyM');
  await expect(page.locator('#mute')).toHaveText('MUTE: ON');
  await page.keyboard.press('KeyM');
  await expect(page.locator('#mute')).toHaveText('MUTE: OFF');
});

test('high score persists to localStorage and shows NEW BEST', async ({ page }) => {
  await startRun(page);
  await page.evaluate(() => {
    const s = window.__ringOfFire.state;
    s.score = 1234;
    s.player.hp = 1;
    s.bullets.pool[0] = {
      x: s.player.x, y: s.player.y, vx: 0, vy: 0, r: 5, hitR: 3.5,
      life: 5, color: '#ff5566', grazed: false, active: true,
    };
    s.bullets.count = 1;
  });
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('gameover');
  await expect(page.locator('#new-best')).toBeVisible();
  const stored = await page.evaluate(() => localStorage.getItem('rof-highscore'));
  expect(stored).toBe('1234');
  await page.click('#restart-btn');
  await expect(page.locator('#best-score')).toHaveText('1234');
});
