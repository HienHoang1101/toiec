import { test, expect } from '@playwright/test';

import { gotoApp } from './helpers.mjs';

test('shell renders title bar, activity and status bar', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await expect(page.getByTestId('ws')).toBeVisible();
  await expect(page.getByTestId('titlebar')).toContainText('TOEIC-2026');
  await expect(page.getByTestId('activity-today')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('statusbar')).toBeVisible();
});
test('collapsed sidebar reopens when an activity icon is clicked', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('sidebar-toggle').click();
  await expect(page.getByTestId('sidebar')).toBeHidden();
  await page.getByTestId('activity-vocab').click();
  await expect(page.getByTestId('sidebar')).toBeVisible();
  await expect(page.getByTestId('sidebar-title')).toHaveText('Từ vựng');
  await expect(page.getByTestId('sidebar-toggle')).toHaveAttribute('aria-expanded', 'true');
  await page.reload();
  await expect(page.getByTestId('sidebar')).toBeVisible();
});
test('toast and confirm work', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.evaluate(() => WS.toast('Xin chào'));
  await expect(page.getByTestId('toast')).toContainText('Xin chào');
  await page.evaluate(() => { WS.confirm({ title: 'Xoá?', message: 'Chắc chưa?' }).then(r => window.__r = r); });
  await page.getByTestId('dialog-confirm').click();
  await expect.poll(() => page.evaluate(() => window.__r)).toBe(true);
});
