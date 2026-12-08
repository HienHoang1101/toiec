import { test, expect } from '@playwright/test';

import { gotoApp } from './helpers.mjs';

test('shell renders at ?ws=1 and hides legacy', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await expect(page.getByTestId('ws')).toBeVisible();
  await expect(page.getByTestId('legacy')).toBeHidden();
  await expect(page.getByTestId('titlebar')).toContainText('TOEIC-2026');
  await expect(page.getByTestId('activity-today')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('statusbar')).toBeVisible();
});
test('default still shows legacy', async ({ page }) => {
  await gotoApp(page, { ws: false });
  await expect(page.getByTestId('legacy')).toBeVisible();
  await expect(page.getByTestId('ws')).toBeHidden();
});
test('toast and confirm work', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.evaluate(() => WS.toast('Xin chào'));
  await expect(page.getByTestId('toast')).toContainText('Xin chào');
  await page.evaluate(() => { WS.confirm({ title: 'Xoá?', message: 'Chắc chưa?' }).then(r => window.__r = r); });
  await page.getByTestId('dialog-confirm').click();
  await expect.poll(() => page.evaluate(() => window.__r)).toBe(true);
});
