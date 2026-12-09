import { test, expect } from '@playwright/test';

import { gotoApp, dueRecord } from './helpers.mjs';

test('quiz uses the active vocab filter and gives feedback', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('activity-practice').click();
  await expect(page.getByTestId('practice-quiz')).toContainText('80');
  await page.getByTestId('practice-quiz').click();
  await expect(page.getByTestId('quiz-question')).toBeVisible();
  await expect(page.getByTestId('quiz-option')).toHaveCount(4);
  const opt = page.getByTestId('quiz-option').first();
  await opt.click();
  await expect(opt).toHaveAttribute('data-state', /correct|wrong/);
});

test('flashcard flips and marks', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('activity-practice').click();
  await page.getByTestId('practice-flash').click();
  await expect(page.getByTestId('flashcard')).toBeVisible();
  await page.getByTestId('flashcard').click();
  await expect(page.getByTestId('flashcard')).toHaveClass(/flipped/);
  await page.getByRole('button', { name: 'Dễ' }).click();
  await expect(page.getByTestId('flashcard')).not.toHaveClass(/flipped/);
});

test('practice labels fall back to the due pool', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: { 'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} } }});
  await page.getByTestId('activity-practice').click();
  await expect(page.getByTestId('practice-quiz')).toContainText('đến hạn');
});
