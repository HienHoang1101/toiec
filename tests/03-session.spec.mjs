import { test, expect } from '@playwright/test';

import { gotoApp, dueRecord } from './helpers.mjs';

const seed = { 'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} }, 'toeic2026.prefs.v1': { newPerDay: 0 } };

test('start session, reveal, rate, summary', async ({ page }) => {
  await gotoApp(page, { ws: true, seed });
  await page.getByTestId('today-cta').click();
  await expect(page.getByTestId('session-word')).toHaveText('carry');
  await page.keyboard.press('Space');
  await expect(page.getByTestId('session-meaning')).toHaveText('mang, mang theo');
  await page.keyboard.press('3');
  await expect(page.getByTestId('session-summary')).toBeVisible();
  await expect(page.getByTestId('status-due')).toHaveText('0');
});

test('reload restores session at same card and revealed state', async ({ page }) => {
  await gotoApp(page, { ws: true, seed });
  await page.getByTestId('today-cta').click();
  await page.keyboard.press('Space');
  await page.reload();
  await expect(page.getByTestId('session-word')).toHaveText('carry');
  await expect(page.getByTestId('session-meaning')).toHaveText('mang, mang theo');
});

test('triage starts from practice and advances', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-practice').click();
  await page.getByTestId('practice-triage').click();
  await expect(page.getByTestId('session-count')).toHaveText(/^1 \/ \d+$/);
  await expect(page.getByTestId('status-session')).toContainText('1 /');
  await page.keyboard.press('1');
  await expect(page.getByTestId('session-count')).toHaveText(/^2 \/ \d+$/);
});

test('close-confirm dialog keeps focus inside the modal', async ({ page }) => {
  await gotoApp(page, { ws: true, seed });
  await page.getByTestId('today-cta').click();
  await expect(page.getByTestId('session-word')).toHaveText('carry');
  await page.locator('[data-testid="tab"][data-key="session"]').getByRole('button', { name: 'Đóng tab' }).click();
  await expect(page.getByTestId('dialog')).toBeVisible();
  expect(await page.evaluate(() =>
    !!(document.activeElement && document.activeElement.closest('[data-testid="dialog"]'))
  )).toBe(true);
  await page.getByTestId('dialog-cancel').click();
  await expect(page.getByTestId('session-word')).toHaveText('carry');
  await expect(page.locator('[data-testid="tab"][data-key="session"]')).toHaveCount(1);
});
