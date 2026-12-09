import { test, expect } from '@playwright/test';

import { gotoApp } from './helpers.mjs';

test('roles and focus trap', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await expect(page.getByRole('tablist')).toHaveCount(1);
  await expect(page.getByTestId('activity-vocab')).toBeVisible();
  await page.getByTestId('activity-settings').click();
  await page.getByTestId('set-reset').click();
  await expect(page.getByTestId('dialog')).toHaveAttribute('aria-modal', 'true');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement.closest('[data-testid="dialog"]'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('dialog')).toHaveCount(0);
});
test('narrow viewport keeps workspace scrollable', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 700 });
  await gotoApp(page, { ws: true });
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(r.sw).toBeGreaterThanOrEqual(1024);
  expect(r.sw).toBeGreaterThan(r.cw);
});

test('narrow viewport shows the dismissible banner', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 700 });
  await gotoApp(page, { ws: true });
  await expect(page.getByTestId('narrow-banner')).toBeVisible();
  await page.getByTestId('narrow-banner-dismiss').click();
  await expect(page.getByTestId('narrow-banner')).toHaveCount(0);
});
