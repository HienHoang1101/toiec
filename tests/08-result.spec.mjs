import { test, expect } from '@playwright/test';

import { gotoApp, mockReading } from './helpers.mjs';

test('submit warns blanks, shows result, review read-only', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').first().click();
  await page.getByTestId('exam-start').click();
  await page.locator('[data-testid="sheet"] [data-q="101"][data-a="A"]').click();
  await page.getByTestId('exam-submit').click();
  await expect(page.getByTestId('dialog')).toContainText('99');
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('result')).toBeVisible();
  await expect(page.getByTestId('result-score')).toContainText('85');
  await page.getByTestId('result-review').click();
  await expect(page.getByTestId('review-view')).toBeVisible();
  expect(await page.locator('[data-testid="review-view"] .ws-ans-opt.on').count()).toBeGreaterThan(0);
});
test('submit failure keeps answers and allows retry', async ({ page }) => {
  await mockReading(page);
  await page.route('**/api/reading/submit', route => route.fulfill({ status: 503, json: { detail: 'down' } }));
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').first().click();
  await page.getByTestId('exam-start').click();
  await page.locator('[data-testid="sheet"] [data-q="101"][data-a="A"]').click();
  await page.getByTestId('exam-submit').click();
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('toast').filter({ hasText: 'thất bại' })).toHaveCount(1);
  await expect(page.getByTestId('exam-view')).toBeVisible();
  await expect(page.locator('[data-testid="sheet"] [data-q="101"][data-a="A"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('exam-submit')).toBeEnabled();
});
test('timeout while on settings submits in background, no focus steal', async ({ page }) => {
  await mockReading(page);
  const seed = { 'toeic2026.ws.v1': { v:1, activity:'settings', tabs:[
    { key:'exam:1', type:'exam', params:{ testId:1 }, title:'ETS 01' },
    { key:'settings', type:'settings', params:{}, title:'Cài đặt' }
  ], activeKey:'settings', sidebarCollapsed:false, vocab:{}, session:null,
    reading:{ testId:1, status:'active', answers:{'101':'A'}, startedAt: Date.now()-4600000, page:1, zoom:1 } } };
  await gotoApp(page, { ws: true, seed });
  await expect.poll(() => page.evaluate(() => WS.state.tabs.some(t => t.type === 'result'))).toBe(true);
  await expect.poll(() => page.evaluate(() => WS.state.activeKey)).toBe('settings');
});
test('review sheet marks the submitted answer read-only', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').first().click();
  await page.getByTestId('exam-start').click();
  await page.locator('[data-testid="sheet"] [data-q="101"][data-a="A"]').click();
  await page.getByTestId('exam-submit').click();
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('result')).toBeVisible();
  await page.getByTestId('result-review').click();
  const option = page.locator('[data-testid="review-view"] [data-q="101"][data-a="A"]');
  await expect(option).toHaveClass(/ws-ans-opt on/);
  await expect(option).toBeDisabled();
});
test('timeout failure locks the active exam without switching tabs', async ({ page }) => {
  await mockReading(page);
  await page.route('**/api/reading/submit', route => route.fulfill({ status: 503, json: { detail: 'down' } }));
  const seed = { 'toeic2026.ws.v1': { v:1, activity:'exam', tabs:[
    { key:'exam:1', type:'exam', params:{ testId:1 }, title:'ETS 01' }
  ], activeKey:'exam:1', sidebarCollapsed:false, vocab:{}, session:null,
    reading:{ testId:1, status:'active', answers:{'101':'A'}, startedAt: Date.now()-4600000, page:1, zoom:1 } } };
  await gotoApp(page, { ws: true, seed });
  await expect(page.getByTestId('exam-locked')).toHaveText('Hết giờ · chưa nộp được');
  await expect(page.getByTestId('exam-retry')).toBeVisible();
  await expect(page.getByTestId('exam-submit')).toHaveCount(0);
  await expect(page.locator('[data-testid="sheet"] [data-q="101"][data-a="A"]')).toBeDisabled();
  await expect.poll(() => page.evaluate(() => WS.state.activeKey)).toBe('exam:1');
});
test('changing an answer after reload clears the stale highlight', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').first().click();
  await page.getByTestId('exam-start').click();
  await page.locator('[data-testid="sheet"] [data-q="101"][data-a="A"]').click();
  await page.reload();
  await expect(page.getByTestId('exam-view')).toBeVisible();
  const a = page.locator('[data-testid="sheet"] [data-q="101"][data-a="A"]');
  const b = page.locator('[data-testid="sheet"] [data-q="101"][data-a="B"]');
  await expect(a).toHaveAttribute('aria-pressed', 'true');
  await b.click();
  await expect(a).toHaveAttribute('aria-pressed', 'false');
  await expect(a).not.toHaveClass(/(^|\s)on(\s|$)/);
  await expect(b).toHaveAttribute('aria-pressed', 'true');
});
test('submit refreshes Today recent attempts without a reload', async ({ page }) => {
  await mockReading(page);
  let submitted = false;
  await page.route('**/api/reading/attempts**', route => {
    const attempts = submitted ? [{
      test: 1,
      score: 85,
      total: 100,
      duration_sec: 120,
      created_at: '2026-12-09T08:00:00'
    }] : [];
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ attempts })
    });
  });
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').first().click();
  await page.getByTestId('exam-start').click();
  await page.locator('[data-testid="sheet"] [data-q="101"][data-a="A"]').click();
  submitted = true;
  await page.getByTestId('exam-submit').click();
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('result')).toBeVisible();
  await page.getByTestId('activity-today').click();
  await expect(page.getByTestId('today-recent')).toContainText('Test 01');
  await expect(page.getByTestId('today-recent')).toContainText('85/100');
});
