import { test, expect } from '@playwright/test';

import { gotoApp, dueRecord, WS_KEY } from './helpers.mjs';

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
test('corrupt persisted tab type falls back to Today and drops malformed keys', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: {
    [WS_KEY]: { v: 1, tabs: [
      { key: 'today', type: 'bogus' },
      { key: 'exam:not-a-number', type: 'exam' }
    ], activeKey: 'today' }
  }});
  await expect(page.getByTestId('today')).toBeVisible();
  await expect(page.getByTestId('view-bogus')).toHaveCount(0);
  await expect(page.locator('[data-testid="tab"][data-key="exam:not-a-number"]')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => WS.state.tabs.map(t => ({ key: t.key, type: t.type }))))
    .toEqual([{ key: 'today', type: 'today' }]);
});
test('closing active Today selects Settings and syncs activity', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-settings').click();
  await expect(page.getByTestId('view-settings')).toBeVisible();
  await page.locator('[data-testid="tab"][data-key="today"] [role="tab"]').click();
  await expect(page.getByTestId('today')).toBeVisible();
  await page.locator('[data-testid="tab"][data-key="today"]').getByRole('button', { name: 'Đóng tab' }).click();
  await expect(page.getByTestId('view-settings')).toBeVisible();
  await expect.poll(() => page.evaluate(() => WS.state.activity)).toBe('settings');
  await expect(page.getByTestId('sidebar-title')).toHaveText('Cài đặt');
});
test('reload with active ephemeral tab falls back to Today activity', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: {
    [WS_KEY]: {
      v: 1,
      activity: 'exam',
      sidebarCollapsed: false,
      vocab: {},
      tabs: [{ key: 'settings', type: 'settings', params: {}, title: 'Cài đặt', ephemeral: false }],
      activeKey: 'result:9'
    }
  }});
  await expect(page.getByTestId('today')).toBeVisible();
  await expect.poll(() => page.evaluate(() => ({ activeKey: WS.state.activeKey, activity: WS.state.activity })))
    .toEqual({ activeKey: 'today', activity: 'today' });
  await expect(page.getByTestId('sidebar-title')).toHaveText('Hôm nay');
  expect(await page.evaluate(() => WS.state.tabs.map(t => t.key))).toContain('settings');
  expect(await page.evaluate(() => WS.state.tabs.map(t => t.key))).not.toContain('result:9');
});
test('state PUT failure is surfaced with a retry action', async ({ page }) => {
  await gotoApp(page, { ws: true });
  // Wait for the boot pull/push to complete so the failure below is the only
  // failing write in this test.
  await expect(page.getByTestId('status-sync')).toHaveText('Đã đồng bộ');
  await page.getByTestId('activity-settings').click();
  await expect(page.getByTestId('set-last-sync')).toHaveText(/^\d{2}:\d{2}:\d{2} \d{2}\/\d{2}\/\d{4}$/);
  await page.route('**/api/state', async route => {
    if (route.request().method() === 'PUT') {
      await route.fulfill({ status: 500, body: '' });
      return;
    }
    await route.fallback();
  });
  await page.getByTestId('set-exam').fill('2026-12-31');
  await page.getByTestId('set-exam').dispatchEvent('change');
  const errorToast = page.getByTestId('toast').filter({ hasText: 'Đồng bộ tiến độ thất bại' });
  await expect(errorToast).toHaveCount(1);
  await expect(page.getByTestId('status-sync')).toContainText('chưa lưu');
  // A resolved fetch with 500 must not read as success; retry writes again.
  await page.route('**/api/state', async route => {
    if (route.request().method() === 'PUT') {
      await route.fulfill({ status: 204, body: '' });
      return;
    }
    await route.fallback();
  });
  await errorToast.getByRole('button', { name: 'Thử lại' }).click();
  await expect(page.getByTestId('status-sync')).toHaveText('Đã đồng bộ');
});
