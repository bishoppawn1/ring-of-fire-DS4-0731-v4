// death.spec.js — damage/HP flow: injected bullet kills, restart resets state.
import { test, expect } from '@playwright/test';

test('bullet at player position triggers gameover; restart resets the run', async ({ page }) => {
  await page.goto('/');
  await page.click('#start-btn');
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('playing');

  // Inject one enemy bullet directly on top of the player (pool slot shape
  // matches checkBulletHits: b.x, b.y, b.hitR, b.vx, b.vy, b.life, b.color,
  // b.grazed, b.active).
  await page.evaluate(() => {
    const s = window.__ringOfFire.state;
    s.player.hp = 1;
    s.bullets.pool[0] = {
      x: s.player.x,
      y: s.player.y,
      vx: 0,
      vy: 0,
      r: 5,
      hitR: 3.5,
      life: 5,
      color: '#ff5566',
      grazed: false,
      active: true,
    };
    s.bullets.count = 1;
  });

  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase), {
      timeout: 1000,
    })
    .toBe('gameover');
  await expect(page.locator('#gameover')).toBeVisible();
  const finalScore = await page.evaluate(() => window.__ringOfFire.state.score);
  expect(finalScore).toBeGreaterThanOrEqual(0);

  await page.click('#restart-btn');
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('playing');
  const player = await page.evaluate(() => ({
    hp: window.__ringOfFire.state.player.hp,
    x: window.__ringOfFire.state.player.x,
  }));
  expect(player.hp).toBe(4);
  expect(player.x).toBe(400);
});
