import { test, expect } from '@playwright/test';

import { gotoApp, dueRecord, mockReading, WS_KEY } from './helpers.mjs';

const seed = { 'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} }, 'toeic2026.prefs.v1': { newPerDay: 0 } };

/** Persisted, still-live SRS session (shape of SRS.exportSession). */
const liveSession = {
  mode: 'study',
  label: '',
  idx: 0,
  revealed: false,
  results: { again: 0, hard: 0, good: 0, easy: 0 },
  triage: null,
  queue: [{ key: 'lc-1-0', isNew: false, requeued: false }]
};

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

test('reload with a live session preserves the Settings active tab', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: {
    ...seed,
    [WS_KEY]: {
      v: 1,
      activity: 'settings',
      sidebarCollapsed: false,
      vocab: {},
      session: liveSession,
      reading: null,
      tabs: [{ key: 'settings', type: 'settings', params: {}, title: 'Cài đặt' }],
      activeKey: 'settings'
    }
  }});
  await expect(page.getByTestId('view-settings')).toBeVisible();
  await expect(page.locator('[data-testid="tab"][data-key="settings"]')).toHaveClass(/is-active/);
  await expect(page.locator('[data-testid="tab"][data-key="session"]')).toHaveCount(1);
  await expect.poll(() => page.evaluate(() => ({
    activeKey: WS.state.activeKey,
    activity: WS.state.activity,
    hasSession: !!WS.state.session
  }))).toEqual({ activeKey: 'settings', activity: 'settings', hasSession: true });
});

test('reload with a live session preserves the active exam tab', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true, seed: {
    ...seed,
    [WS_KEY]: {
      v: 1,
      activity: 'exam',
      sidebarCollapsed: false,
      vocab: {},
      session: liveSession,
      reading: {
        testId: 1,
        status: 'active',
        answers: { '101': 'A' },
        startedAt: Date.now() - 4000,
        page: 2,
        zoom: 1.2
      },
      tabs: [{ key: 'exam:1', type: 'exam', params: { testId: 1 }, title: 'ETS 01' }],
      activeKey: 'exam:1'
    }
  }});
  await expect(page.getByTestId('exam-view')).toBeVisible();
  await expect(page.locator('[data-testid="tab"][data-key="exam:1"]')).toHaveClass(/is-active/);
  await expect(page.locator('[data-testid="tab"][data-key="session"]')).toHaveCount(1);
  await expect(page.getByTestId('exam-page-label')).toHaveText('Trang 2 / 28');
  await expect(page.getByTestId('exam-timer')).toHaveText(/^7[34]:\d{2}$/);
  await expect(page.locator('[data-testid="sheet"] [data-q="101"][data-a="A"]')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => page.evaluate(() => ({
    activeKey: WS.state.activeKey,
    activity: WS.state.activity,
    hasSession: !!WS.state.session
  }))).toEqual({ activeKey: 'exam:1', activity: 'exam', hasSession: true });
});
