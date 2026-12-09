import { test, expect } from '@playwright/test';

import { gotoApp, mockReading } from './helpers.mjs';

test('palette opens a word and selects it', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.keyboard.press('Control+p');
  await expect(page.getByTestId('palette')).toBeVisible();
  await page.getByTestId('palette-input').fill('beverage');
  await page.getByTestId('palette-item').first().click();
  await expect(page.getByTestId('detail-word')).toHaveText('beverage');
  await expect(page.locator('[data-testid="tab"][data-key="vocab:lc:1"]')).toBeVisible();
});
test('palette ignores Vietnamese diacritics', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.keyboard.press('Control+p');
  await page.getByTestId('palette-input').fill('co san');
  await expect(page.getByTestId('palette-item').first()).toBeVisible();
});
test('invalid saved state falls back to today', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: { 'toeic2026.ws.v1': { v:1, activity:'zzz', tabs:[], activeKey:'nope', vocab:{}, sidebarCollapsed:false } } });
  await expect(page.getByTestId('today')).toBeVisible();
});
test('closing an active exam tab asks to confirm', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').first().click();
  await page.getByTestId('exam-start').click();
  await page.locator('[data-testid="tab"][data-key="exam:1"]').getByRole('button', { name: 'Đóng tab' }).click();
  await expect(page.getByTestId('dialog')).toBeVisible();
  await page.getByTestId('dialog-cancel').click();
  await expect(page.getByTestId('exam-view')).toBeVisible();
});

test('palette lists actions', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.keyboard.press('Control+p');
  await page.getByTestId('palette-input').fill('cài đặt');
  await expect(page.getByTestId('palette-item').first()).toContainText('Cài đặt');
});
