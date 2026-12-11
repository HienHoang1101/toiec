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

test('practice sidebar buttons fit wrapped labels', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 800 });
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-5').click();
  await page.getByTestId('activity-practice').click();
  const btn = page.getByTestId('practice-dictation');
  await expect(btn).toBeVisible();
  const overflow = await btn.evaluate(el => {
    const range = document.createRange();
    range.selectNodeContents(el);
    const text = range.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return {
      bottom: Math.round(text.bottom - box.bottom),
      right: Math.round(text.right - box.right),
      height: Math.round(box.height),
    };
  });
  expect(overflow.bottom, JSON.stringify(overflow)).toBeLessThanOrEqual(1);
  expect(overflow.right, JSON.stringify(overflow)).toBeLessThanOrEqual(1);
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

test('quiz moves focus to the next question', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('activity-practice').click();
  await page.getByTestId('practice-quiz').click();
  await page.getByTestId('quiz-option').first().click();
  await page.waitForTimeout(950);
  await expect(page.getByTestId('quiz-option').first()).toBeFocused();
});

test('flashcard accessible name includes the back meaning', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('activity-practice').click();
  await page.getByTestId('practice-flash').click();
  const card = page.getByTestId('flashcard');
  await card.click();
  await expect(card).toHaveClass(/flipped/);
  const meaning = (await page.getByTestId('flash-meaning').textContent()).trim();
  expect(meaning).not.toBe('');
  const escaped = meaning.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await expect(card).toHaveAccessibleName(new RegExp(escaped));
});
