// full-loop.spec.js — end-to-end playable loop on the real browser build:
// boot -> start -> move/fire/dash/graze/damage -> death -> restart ->
// floor advance -> boss -> victory, plus pause. Each test drives the live
// game at :8000 and screenshots its state under screenshots/ (gitignored)
// to feed the visual-QA sweep. State injection follows the existing
// window.__ringOfFire.state pattern from boot/gameplay/death specs.
import { test, expect } from '@playwright/test';

// Tall enough to frame the whole stage (HUD + 800x800 canvas) in one shot.
test.use({ viewport: { width: 900, height: 1000 } });

async function startRun(page) {
  await page.goto('/');
  await page.click('#start-btn');
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('playing');
}

test('boot: menu visible, HUD baseline 4/1/0', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#hp')).toHaveText('4');
  await expect(page.locator('#floor')).toHaveText('1');
  await expect(page.locator('#score')).toHaveText('0');
  await page.screenshot({ path: 'screenshots/menu.png' });
});

test('start: button hides the menu and begins playing', async ({ page }) => {
  await page.goto('/');
  await page.click('#start-btn');
  await expect(page.locator('#menu')).toBeHidden();
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('playing');
});

test('move: ArrowRight moves the player past x=400', async ({ page }) => {
  await startRun(page);
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(1000);
  await page.keyboard.up('ArrowRight');
  const x = await page.evaluate(() => window.__ringOfFire.state.player.x);
  expect(x).toBeGreaterThan(400);
});

test('fire: Space spawns player bullets', async ({ page }) => {
  await startRun(page);
  await page.keyboard.down('Space');
  await page.waitForTimeout(400);
  await page.keyboard.up('Space');
  const count = await page.evaluate(() => window.__ringOfFire.state.playerBullets.count);
  expect(count).toBeGreaterThan(0);
});

test('dash: ShiftLeft starts a dash (dashT or dashCd active)', async ({ page }) => {
  await startRun(page);
  await page.keyboard.press('ShiftLeft');
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const p = window.__ringOfFire.state.player;
          return p.dashT > 0 || p.dashCd > 0;
        }),
      { timeout: 1000 },
    )
    .toBe(true);
});

test('graze: near-miss bullet awards +10 score', async ({ page }) => {
  await startRun(page);
  // Bullet 12px right of the player: inside grazeR 20 + hitR 3.5 = 23.5,
  // outside hit range hitR 3.5 + player.r 3 = 6.5.
  await page.evaluate(() => {
    const s = window.__ringOfFire.state;
    s.bullets.pool[0] = {
      x: s.player.x + 12,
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
    .poll(() => page.evaluate(() => window.__ringOfFire.state.score), { timeout: 1000 })
    .toBe(10);
});

test('damage: bullet at player drops hp 4 -> 3', async ({ page }) => {
  await startRun(page);
  await page.evaluate(() => {
    const s = window.__ringOfFire.state;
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
    .poll(() => page.evaluate(() => window.__ringOfFire.state.player.hp), { timeout: 1000 })
    .toBe(3);
});

test('death: hp 1 + bullet -> gameover overlay with final score', async ({ page }) => {
  await startRun(page);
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
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase), { timeout: 1000 })
    .toBe('gameover');
  await expect(page.locator('#gameover')).toBeVisible();
  await expect(page.locator('#final-score')).toBeVisible();
  const score = await page.evaluate(() => window.__ringOfFire.state.score);
  await expect(page.locator('#final-score')).toHaveText(String(score));
  await page.screenshot({ path: 'screenshots/gameover.png' });
});

test('restart: #restart-btn resets hp 4 and x 400', async ({ page }) => {
  await startRun(page);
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
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase), { timeout: 1000 })
    .toBe('gameover');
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

test('floor advance: cleared wave -> FLOOR 2 banner, then auto-hide', async ({ page }) => {
  await startRun(page);
  await page.evaluate(() => {
    const s = window.__ringOfFire.state;
    s.wave.alive = 0;
    s.wave.state = 'fighting';
    s.wave.queue = [];
    s.boss = null;
  });
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.wave.floor), { timeout: 2000 })
    .toBe(2);
  // Banner is visible with the floor text (hidden banners still expose
  // textContent, so gate on the hidden attribute).
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const b = document.getElementById('banner');
          return b.hidden ? null : b.textContent;
        }),
      { timeout: 1000 },
    )
    .toBe('FLOOR 2');
  await page.screenshot({ path: 'screenshots/playing-floor2.png' });
  // Banner auto-hides 1.5s after it appears (BANNER_MS in src/shell/main.js).
  await expect
    .poll(() => page.evaluate(() => document.getElementById('banner').hidden), { timeout: 2500 })
    .toBe(true);
});

test('boss: floor 5 spawns boss, BOSS banner, HP bar renders', async ({ page }) => {
  await startRun(page);
  await page.evaluate(() => {
    const s = window.__ringOfFire.state;
    s.wave.floor = 5;
    s.wave.state = 'spawning';
    s.wave.queue = [];
    s.wave.spawned = 0;
    s.wave.alive = 0;
  });
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.boss !== null), { timeout: 2000 })
    .toBe(true);
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const b = document.getElementById('banner');
          return b.hidden ? null : b.textContent;
        }),
      { timeout: 1000 },
    )
    .toBe('BOSS');
  // Objective HP-bar check: the bar is fillRect(200, 30, 400, 8) in #ff3355
  // (renderer.js BOSS_BAR), so the canvas pixel at (400, 34) must be red.
  const barPixel = await page.evaluate(() => {
    const ctx = document.getElementById('game').getContext('2d');
    const d = ctx.getImageData(400, 34, 1, 1).data;
    return [d[0], d[1], d[2]];
  });
  expect(barPixel[0]).toBeGreaterThan(200);
  expect(barPixel[1]).toBeLessThan(100);
  await page.screenshot({ path: 'screenshots/boss-fight.png' });
});

test('victory: boss hp 1 + bullet at boss -> victory overlay, score 5000', async ({ page }) => {
  await startRun(page);
  // updateBoss repositions the boss onto its orbit before checkBossHits runs,
  // so spawn the boss first, let it settle, then place the killing bullet on
  // its live position.
  await page.evaluate(() => {
    const s = window.__ringOfFire.state;
    s.boss = {
      x: s.player.x,
      y: s.player.y,
      r: 40,
      hp: 1,
      maxHp: 400,
      fireT: 0,
      color: '#cc33ff',
      value: 5000,
      alive: true,
    };
  });
  await page.waitForTimeout(100);
  await page.evaluate(() => {
    const s = window.__ringOfFire.state;
    const boss = s.boss;
    s.playerBullets.pool[0] = {
      x: boss.x,
      y: boss.y,
      vx: 0,
      vy: 0,
      r: 4,
      hitR: 2.8,
      life: 5,
      color: '#66ccff',
      grazed: false,
      active: true,
    };
    s.playerBullets.count = 1;
  });
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase), { timeout: 1000 })
    .toBe('victory');
  await expect(page.locator('#victory')).toBeVisible();
  await expect(page.locator('#victory-score')).toHaveText('5000');
  await page.screenshot({ path: 'screenshots/victory.png' });
});

test('pause: P toggles paused overlay and resumes', async ({ page }) => {
  await startRun(page);
  await page.keyboard.press('KeyP');
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('paused');
  await expect(page.locator('#paused')).toBeVisible();
  await page.screenshot({ path: 'screenshots/paused.png' });
  await page.keyboard.press('KeyP');
  await expect
    .poll(() => page.evaluate(() => window.__ringOfFire.state.phase))
    .toBe('playing');
});
