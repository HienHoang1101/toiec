import { test, expect } from '@playwright/test';

import { gotoApp, dueRecord } from './helpers.mjs';

test('open LC test 01, list is virtualized and searchable', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await expect(page.getByTestId('vocab-view')).toBeVisible();
  await expect(page.getByTestId('vocab-count')).toContainText('80');
  expect(await page.getByTestId('vocab-row').count()).toBeLessThan(80);
  await page.getByTestId('vocab-search').fill('beverage');
  await expect(page.getByTestId('vocab-row')).toHaveCount(1);
  await expect(page.getByTestId('vocab-row')).toContainText('beverage');
});

test('status filter due shows only due words', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: { 'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} } }});
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('vocab-status').selectOption('due');
  await expect(page.getByTestId('vocab-row')).toHaveCount(1);
  await expect(page.getByTestId('vocab-row')).toContainText('carry');
});

test('star toggles and persists after reload', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  const row = page.getByTestId('vocab-row').filter({ hasText: 'carry' });
  await row.getByTestId('vocab-star').click();
  await expect(row.getByTestId('vocab-star')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByTestId('vocab-row').filter({ hasText: 'carry' }).getByTestId('vocab-star')).toHaveAttribute('aria-pressed', 'true');
});
