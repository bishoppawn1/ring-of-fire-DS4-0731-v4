// gameplay.spec.js — start, movement + firing, pause toggle, boss injection.
import { test, expect } from '@playwright/test';

test('start button hides the menu and begins a run', async ({ page }) => {
  await page.goto('/');
  await page.click('#start-btn');

  await expect(page.locator('#menu')).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('playing');
});

test('holding right + space moves the player and spawns bullets', async ({ page }) => {
  await page.goto('/');
  await page.click('#start-btn');
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('playing');

  await page.keyboard.down('ArrowRight');
  await page.keyboard.down('Space');
  await page.waitForTimeout(1000);
  await page.keyboard.up('ArrowRight');
  await page.keyboard.up('Space');

  const { x, bulletCount } = await page.evaluate(() => ({
    x: window.__ringOfFire.state.player.x,
    bulletCount: window.__ringOfFire.state.playerBullets.count,
  }));
  expect(x).toBeGreaterThan(400);
  expect(bulletCount).toBeGreaterThan(0);
});

test('P toggles pause and resume', async ({ page }) => {
  await page.goto('/');
  await page.click('#start-btn');
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('playing');

  await page.keyboard.press('KeyP');
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('paused');
  await expect(page.locator('#paused')).toBeVisible();

  await page.keyboard.press('KeyP');
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('playing');
});

test('boss spawns when floor 5 wave is injected', async ({ page }) => {
  await page.goto('/');
  await page.click('#start-btn');
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('playing');

  await page.evaluate(() => {
    const s = window.__ringOfFire.state;
    s.wave.floor = 5;
    s.wave.state = 'spawning';
    s.wave.queue = [];
    s.wave.spawned = 0;
    s.wave.alive = 0;
  });

  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.boss !== null), {
      timeout: 2000,
    })
    .toBe(true);

  await page.screenshot({ path: 'screenshots/boss-injected.png' });
});
