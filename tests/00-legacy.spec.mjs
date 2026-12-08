import { test, expect } from '@playwright/test';

import { gotoApp } from './helpers.mjs';

test('legacy app loads; search filters the word table', async ({ page }) => {
  await gotoApp(page, { ws: false });
  await expect(page.locator('#search')).toBeVisible();
  await page.locator('#search').fill('beverage');
  await expect(page.locator('#tbody tr', { hasText: 'beverage' })).toHaveCount(1);
});
