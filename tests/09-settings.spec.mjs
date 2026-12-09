import { test, expect } from '@playwright/test';

import { gotoApp, dueRecord } from './helpers.mjs';

test('settings save immediately and persist', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-settings').click();
  await expect(page.getByTestId('settings-view')).toBeVisible();
  await page.getByTestId('set-exam').fill('2026-12-31');
  await page.getByTestId('set-exam').dispatchEvent('change');
  await expect(page.getByTestId('toast').filter({ hasText: 'Đã lưu' })).toHaveCount(1);
  await page.reload();
  await page.getByTestId('activity-settings').click();
  await expect(page.getByTestId('set-exam')).toHaveValue('2026-12-31');
});
test('export triggers download; reset confirms and clears stats', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: { 'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} } }});
  await page.getByTestId('activity-settings').click();
  const dl = page.waitForEvent('download');
  await page.getByTestId('set-export').click();
  expect((await dl).suggestedFilename()).toMatch(/^toeic-progress-/);
  await page.getByTestId('set-reset').click();
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('status-due')).toHaveText('0');
});
test('import applies a valid progress file', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-settings').click();
  const payload = { app:'toeic2026', words:{ 'lc-1-0': dueRecord() }, meta:{}, prefs:{ newPerDay: 20 }, stars: [] };
  await page.getByTestId('set-import').setInputFiles({ name:'progress.json', mimeType:'application/json', buffer: Buffer.from(JSON.stringify(payload)) });
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('status-due')).toHaveText('1');
});
