import { test, expect } from '@playwright/test';

import { gotoApp } from './helpers.mjs';

test('workspace is the default; legacy is gone', async ({ page }) => {
  await gotoApp(page, { ws: false });
  await page.waitForFunction(() => window.__wsReady === true);
  await expect(page.getByTestId('ws')).toBeVisible();
  await expect(page.getByTestId('today')).toBeVisible();
  expect(await page.locator('#legacy').count()).toBe(0);
});
