// boot.spec.js — page-load smoke test: menu overlay, canvas, HUD baseline.
import { test, expect } from '@playwright/test';

test('page loads: menu visible, canvas present, HUD baseline', async ({ page }) => {
  await page.goto('/');

  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('#hp')).toHaveText('4');
  await expect(page.locator('#floor')).toHaveText('1');
  await expect(page.locator('#score')).toHaveText('0');
});
