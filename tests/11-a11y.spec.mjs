import { test, expect } from '@playwright/test';

import { gotoApp, mockReading } from './helpers.mjs';

test('roles and focus trap', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await expect(page.getByRole('tablist')).toHaveCount(1);
  await expect(page.getByTestId('activity-vocab')).toBeVisible();
  await page.getByTestId('activity-settings').click();
  await page.getByTestId('set-reset').click();
  await expect(page.getByTestId('dialog')).toHaveAttribute('aria-modal', 'true');
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => !!document.activeElement.closest('[data-testid="dialog"]'))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('dialog')).toHaveCount(0);
});
test('narrow viewport keeps workspace scrollable', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 700 });
  await gotoApp(page, { ws: true });
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(r.sw).toBeGreaterThanOrEqual(1024);
  expect(r.sw).toBeGreaterThan(r.cw);
});

test('narrow viewport shows the dismissible banner', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 700 });
  await gotoApp(page, { ws: true });
  await expect(page.getByTestId('narrow-banner')).toBeVisible();
  await page.getByTestId('narrow-banner-dismiss').click();
  await expect(page.getByTestId('narrow-banner')).toHaveCount(0);
});

test('palette exam choice keeps focus through the confirm dialog', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').first().click();
  await page.getByTestId('exam-start').click();
  await expect(page.getByTestId('exam-view')).toBeVisible();

  const chooseSecondExam = async () => {
    await page.keyboard.press('Control+p');
    await page.getByTestId('palette-input').fill('test 02');
    await page.getByTestId('palette-item').first().click();
    await expect(page.getByTestId('dialog')).toBeVisible();
    expect(await page.evaluate(() => !!document.activeElement.closest('[data-testid="dialog"]'))).toBe(true);
  };

  await chooseSecondExam();
  await page.getByTestId('dialog-cancel').click();
  await expect(page.getByTestId('exam-view')).toBeVisible();
  expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
  expect(await page.evaluate(() => !!document.activeElement.closest('[data-testid="exam-view"]'))).toBe(true);

  await chooseSecondExam();
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('exam-ready')).toBeVisible();
  expect(await page.evaluate(() => document.activeElement !== document.body)).toBe(true);
  expect(await page.evaluate(() => !!document.activeElement.closest('[data-testid="exam-ready"]'))).toBe(true);
});

test('selected row text meets AA contrast', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true });

  const contrast = async (fgSelector, bgSelector) => page.evaluate(([fgSel, bgSel]) => {
    const linear = value => {
      const n = Number(value) / 255;
      return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    };
    const luminance = color => {
      const [r, g, b] = color.match(/[\d.]+/g).slice(0, 3).map(linear);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const fg = luminance(getComputedStyle(document.querySelector(fgSel)).color);
    const bg = luminance(getComputedStyle(document.querySelector(bgSel)).backgroundColor);
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  }, [fgSelector, bgSelector]);

  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('vocab-row').first().click();
  await expect(page.locator('[data-testid="vocab-row"].is-selected')).toHaveCount(1);
  expect(await contrast(
    '[data-testid="vocab-row"].is-selected .ws-vocab-type',
    '[data-testid="vocab-row"].is-selected'
  )).toBeGreaterThanOrEqual(4.5);
  expect(await contrast(
    '[data-testid="tree-test-lc-1"] .ws-tree-count',
    '[data-testid="tree-test-lc-1"]'
  )).toBeGreaterThanOrEqual(4.5);
  expect(await page.locator('[data-testid="tree-test-lc-1"] .ws-tree-count').evaluate(el => getComputedStyle(el).fontSize)).toBe('11px');

  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').first().click();
  expect(await contrast(
    '[data-testid="reading-test"].is-active .ws-reading-test-best',
    '[data-testid="reading-test"].is-active'
  )).toBeGreaterThanOrEqual(4.5);
  expect(await page.locator('[data-testid="reading-test"].is-active .ws-reading-test-best').evaluate(el => getComputedStyle(el).fontSize)).toBe('11px');
});

test('narrow banner close has a dark focus ring', async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 700 });
  await gotoApp(page, { ws: true });
  await page.keyboard.press('Tab');
  const close = page.getByTestId('narrow-banner-dismiss');
  await expect(close).toBeFocused();
  expect(await close.evaluate(el => getComputedStyle(el).outlineColor)).toBe('rgb(30, 30, 30)');
});
