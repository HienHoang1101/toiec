import { test, expect } from '@playwright/test';

import { gotoApp, dueRecord } from './helpers.mjs';

test('today shows SRS stats and status bar', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: {
    'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} },
    'toeic2026.prefs.v1': { newPerDay: 25, examDate: '2026-12-28' }
  }});
  await expect(page.getByTestId('today')).toBeVisible();
  await expect(page.getByTestId('status-due')).toHaveText('1');
  await expect(page.getByTestId('session-count')).toHaveCount(0);
  await expect(page.getByTestId('tab').first()).toHaveAttribute('data-key', 'today');
});
test('close today shows empty state; reload restores tab', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('tab').first().getByRole('button', { name: 'Đóng tab' }).click();
  await expect(page.getByTestId('empty-state')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('today')).toBeVisible();
});
test('sync indicator shows offline when backend is down', async ({ page }) => {
  await page.route('**/api/health', route => route.fulfill({ status: 503, body: '' }));
  await gotoApp(page, { ws: true });
  await expect(page.getByTestId('status-sync')).toContainText('Offline');
});
