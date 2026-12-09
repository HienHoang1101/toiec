import { test, expect } from '@playwright/test';

import { gotoApp, dueRecord } from './helpers.mjs';

test('clicking a word fills the detail pane', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: { 'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} } }});
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('vocab-row').filter({ hasText: 'carry' }).click();
  await expect(page.getByTestId('detail-word')).toHaveText('carry');
  await expect(page.getByTestId('detail-meaning')).toHaveText('mang, mang theo');
  await expect(page.getByTestId('detail-status')).toContainText('Đến hạn');
  await page.getByTestId('detail-star').click();
  await expect(page.getByTestId('detail-star')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('detail-study').click();
  await expect(page.getByTestId('session-word')).toHaveText('carry');
});

test('closing the detail pane clears it', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: { 'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} } }});
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('vocab-row').filter({ hasText: 'carry' }).click();
  await expect(page.getByTestId('detail-word')).toHaveText('carry');
  await page.getByTestId('detail-close').click();
  await expect(page.getByTestId('detail-empty')).toBeVisible();
  await page.getByTestId('vocab-row').filter({ hasText: 'carry' }).click();
  await expect(page.getByTestId('detail-word')).toHaveText('carry');
});

test('detail star syncs the list row', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  const row = page.getByTestId('vocab-row').filter({ hasText: 'carry' });
  await row.click();
  await page.getByTestId('detail-star').click();
  await expect(page.getByTestId('detail-star')).toHaveAttribute('aria-pressed', 'true');
  await expect(row.getByTestId('vocab-star')).toHaveAttribute('aria-pressed', 'true');
});
