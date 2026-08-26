// nosupport.spec.js — when the game scripts fail to load (e.g. opening
// index.html via file://, where ES modules are CORS-blocked), the page must
// surface actionable guidance instead of a dead Start button.
import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'node:url';

test('file:// load shows actionable nosupport message', async ({ page }) => {
  await page.goto(pathToFileURL('index.html').href);
  await expect(page.locator('#nosupport')).toBeVisible();
  await expect(page.locator('#nosupport')).toContainText('npm run serve');
  await expect(page.locator('#nosupport')).toContainText('http://localhost:8000');
});

test('served load keeps nosupport hidden', async ({ page }) => {
  await page.goto('/');
  await page.waitForTimeout(300);
  await expect(page.locator('#nosupport')).toBeHidden();
  await expect(page.locator('#menu')).toBeVisible();
});
