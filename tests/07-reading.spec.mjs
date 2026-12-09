import { test, expect } from '@playwright/test';

import { gotoApp, mockReading } from './helpers.mjs';

test('exam opens ready, starts timer, keeps state across reload', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await expect(page.getByTestId('reading-test')).toHaveCount(10);
  await page.getByTestId('reading-test').first().click();
  await expect(page.getByTestId('exam-ready')).toBeVisible();
  await page.getByTestId('exam-start').click();
  await expect(page.getByTestId('exam-timer')).toHaveText(/^7[45]:\d{2}$/);
  await expect(page.getByTestId('exam-page-img')).toHaveAttribute('src', /\/api\/reading\/page\/1\/1/);
  await page.locator('[data-testid="sheet"] [data-q="101"][data-a="A"]').click();
  await expect(page.getByTestId('sheet-answered')).toHaveText('1 / 100');
  await page.reload();
  await expect(page.getByTestId('exam-view')).toBeVisible();
  await expect(page.locator('[data-testid="sheet"] [data-q="101"][data-a="A"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('exam-timer')).toHaveText(/^7[0-5]:\d{2}$/);
});

test('opening a second exam while active asks', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').nth(0).click();
  await page.getByTestId('exam-start').click();
  await page.getByTestId('reading-test').nth(1).click();
  await expect(page.getByTestId('dialog')).toBeVisible();
  await page.getByTestId('dialog-cancel').click();
  await expect(page.getByTestId('exam-view')).toBeVisible();
});

test('reading shows actionable error when backend is down', async ({ page }) => {
  await page.route('**/api/reading/meta', route => route.fulfill({ status: 503, json: { detail: 'down' } }));
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await expect(page.getByTestId('reading-sidebar')).toContainText('run-server.bat');
});

test('opening another ready exam keeps one exam tab', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').nth(0).click();
  await expect(page.getByTestId('exam-ready')).toBeVisible();
  await page.getByTestId('reading-test').nth(1).click();
  await expect(page.getByTestId('exam-ready')).toBeVisible();
  await expect(page.locator('[data-testid="tab"][data-key="exam:1"]')).toHaveCount(0);
  await expect(page.locator('[data-testid="tab"][data-key="exam:2"]')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => WS.state.reading.testId)).toBe(2);
  await page.getByTestId('exam-start').click();
  await expect(page.getByTestId('exam-view')).toBeVisible();
  await expect(page.getByTestId('exam-timer')).toHaveText(/^7[45]:\d{2}$/);
});

test('timer keeps running when switching tabs', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').first().click();
  await page.getByTestId('exam-start').click();
  const t1 = await page.getByTestId('exam-timer').textContent();
  await page.getByTestId('activity-today').click();
  await page.waitForTimeout(1500);
  await page.locator('[data-testid="tab"][data-key="exam:1"] button[role="tab"]').click();
  await expect(page.getByTestId('exam-timer')).not.toHaveText(t1);
});
