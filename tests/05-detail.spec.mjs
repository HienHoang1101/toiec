import { test, expect } from '@playwright/test';

import { gotoApp, dueRecord } from './helpers.mjs';

test('clicking a word fills the detail pane', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: { 'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} } }});
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('vocab-row').filter({ hasText: 'carry' }).click();
  await expect(page.getByTestId('detail-word')).toHaveText('carry');
  await expect(page.getByTestId('detail-meaning')).toHaveText('mang, mang theo');
  await expect(page.getByTestId('detail-status')).toContainText('Đến hạn');
  await page.getByTestId('detail-star').click();
  await expect(page.getByTestId('detail-star')).toHaveAttribute('aria-pressed', 'true');
  await page.getByTestId('detail-study').click();
  await expect(page.getByTestId('session-word')).toHaveText('carry');
});

test('pronunciation button shows pause bars while speaking', async ({ page }) => {
  await page.addInitScript(() => {
    const synth = {
      speaking: true,
      paused: false,
      speak() {},
      cancel() {},
      pause() { this.paused = true; this.speaking = false; },
      resume() { this.paused = false; this.speaking = true; },
    };
    Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synth });
    window.SpeechSynthesisUtterance = function (text) { this.text = text; };
  });
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('vocab-row').filter({ hasText: 'carry' }).click();
  const btn = page.getByTestId('detail-audio');
  await btn.click();
  const bars = btn.locator('.pron-bars');
  await expect(bars).toBeVisible();
  await expect(bars.locator('i')).toHaveCount(2);
  const barWidth = await bars.locator('i').first().evaluate(el => el.getBoundingClientRect().width);
  expect(barWidth).toBeGreaterThan(0);
  await btn.click();
  await expect(btn).toHaveText('▶');
  await btn.click();
  await expect(bars).toBeVisible();
});
test('closing the detail pane clears it', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: { 'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} } }});
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  const row = page.getByTestId('vocab-row').filter({ hasText: 'carry' });
  await row.click();
  await expect(page.getByTestId('detail-word')).toHaveText('carry');
  await page.getByTestId('detail-close').click();
  await expect(page.getByTestId('detail-empty')).toBeVisible();
  await expect(row).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => page.evaluate(() => WS.state.vocab['vocab:lc:1'].selectedKey)).toBe('lc-1-0');
  await row.click();
  await expect(page.getByTestId('detail-word')).toHaveText('carry');
});

test('filtering out the selected word reopens the detail pane', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('vocab-row').filter({ hasText: 'carry' }).click();
  await expect(page.getByTestId('detail-word')).toHaveText('carry');
  await page.getByTestId('detail-close').click();
  await expect(page.getByTestId('detail-empty')).toBeVisible();
  await page.getByTestId('vocab-search').fill('beverage');
  await expect(page.getByTestId('vocab-row')).toHaveCount(1);
  await expect(page.getByTestId('vocab-row')).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('detail-word')).toHaveText('beverage');
});

test('palette-style selection reopens the detail pane', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('vocab-row').filter({ hasText: 'carry' }).click();
  await page.getByTestId('detail-close').click();
  await expect(page.getByTestId('detail-empty')).toBeVisible();
  await page.evaluate(() => WS.selectVocabWord('vocab:lc:1', 'lc-1-3'));
  await expect(page.getByTestId('detail-word')).toHaveText('beverage');
  await expect(page.locator('[data-testid="vocab-row"][data-key="lc-1-3"]')).toHaveAttribute('aria-selected', 'true');
});

test('detail star syncs the list row', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  const row = page.getByTestId('vocab-row').filter({ hasText: 'carry' });
  await row.click();
  await page.getByTestId('detail-star').click();
  await expect(page.getByTestId('detail-star')).toHaveAttribute('aria-pressed', 'true');
  await expect(row.getByTestId('vocab-star')).toHaveAttribute('aria-pressed', 'true');
  await row.getByTestId('vocab-star').click();
  await expect(page.getByTestId('detail-star')).toHaveAttribute('aria-pressed', 'false');
});
