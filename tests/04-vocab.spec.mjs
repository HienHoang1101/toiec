import { test, expect } from '@playwright/test';

import { gotoApp, dueRecord } from './helpers.mjs';

test('open LC test 01, list is virtualized and searchable', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await expect(page.getByTestId('vocab-view')).toBeVisible();
  await expect(page.getByTestId('vocab-count')).toContainText('80');
  expect(await page.getByTestId('vocab-row').count()).toBeLessThan(80);
  await page.getByTestId('vocab-search').fill('beverage');
  await expect(page.getByTestId('vocab-row')).toHaveCount(1);
  await expect(page.getByTestId('vocab-row')).toContainText('beverage');
});

test('status filter due shows only due words', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: { 'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} } }});
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('vocab-status').selectOption('due');
  await expect(page.getByTestId('vocab-row')).toHaveCount(1);
  await expect(page.getByTestId('vocab-row')).toContainText('carry');
});

test('star toggles and persists after reload', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  const row = page.getByTestId('vocab-row').filter({ hasText: 'carry' });
  await row.getByTestId('vocab-star').click();
  await expect(row.getByTestId('vocab-star')).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await expect(page.getByTestId('vocab-row').filter({ hasText: 'carry' }).getByTestId('vocab-star')).toHaveAttribute('aria-pressed', 'true');
});

test('tree is keyboard reachable and opens LC test 01', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  const group = page.getByTestId('tree-group-lc');
  const firstTest = page.getByTestId('tree-test-lc-1');
  await group.focus();
  await expect(group).toHaveAttribute('tabindex', '0');
  await page.keyboard.press('ArrowDown');
  await expect(firstTest).toBeFocused();
  await expect(firstTest).toHaveAttribute('tabindex', '0');
  await page.keyboard.press('ArrowLeft');
  await expect(group).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(firstTest).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('vocab-view')).toBeVisible();
  await expect(page.getByTestId('vocab-count')).toContainText('80');
});

test('restored selection scrolls into view and sets aria-activedescendant', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.evaluate(() => {
    const scroll = document.querySelector('.ws-vocab-scroll');
    scroll.scrollTop = 28 * 35;
    scroll.dispatchEvent(new Event('scroll'));
  });
  const target = page.locator('[data-testid="vocab-row"][data-key="lc-1-40"]');
  await expect(target).toBeVisible();
  await target.click();
  await expect(target).toHaveAttribute('aria-selected', 'true');
  await page.reload();
  const restored = page.locator('[data-testid="vocab-row"][data-key="lc-1-40"]');
  await expect(restored).toBeVisible();
  await expect(restored).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.ws-vocab-scroll')).toHaveAttribute('aria-activedescendant', 'ws-vocab-opt-lc-1-40');
  expect(await page.locator('.ws-vocab-scroll').evaluate(el => el.scrollTop)).toBeGreaterThan(0);
  expect(await page.evaluate(() => {
    const scroll = document.querySelector('.ws-vocab-scroll');
    const row = document.querySelector('[data-testid="vocab-row"][data-key="lc-1-40"]');
    if (!scroll || !row) return false;
    const s = scroll.getBoundingClientRect();
    const r = row.getBoundingClientRect();
    return r.top >= s.top - 1 && r.bottom <= s.bottom + 1;
  })).toBe(true);
});

test('starting another test while a study session is active asks first', async ({ page }) => {
  const seed = {
    'toeic2026.srs.v1': { v: 1, words: { 'lc-1-0': dueRecord() }, meta: {} },
    'toeic2026.prefs.v1': { newPerDay: 0 },
  };
  await gotoApp(page, { ws: true, seed });
  await page.getByTestId('today-cta').click();
  await expect(page.getByTestId('session-word')).toHaveText('carry');
  const old = await page.evaluate(() => {
    const s = SRS.snapshot();
    return { key: s.item.section + '-' + s.item.test + '-' + s.item.idx, mode: s.mode };
  });
  expect(old).toEqual({ key: 'lc-1-0', mode: 'study' });

  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-2').click();
  await page.getByTestId('vocab-start').click();
  await expect(page.getByTestId('dialog')).toBeVisible();
  await page.getByTestId('dialog-cancel').click();
  expect(await page.evaluate(() => {
    const s = SRS.snapshot();
    return { key: s.item.section + '-' + s.item.test + '-' + s.item.idx, mode: s.mode };
  })).toEqual(old);
  await expect(page.getByTestId('vocab-view')).toBeVisible();

  await page.getByTestId('vocab-start').click();
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('session-word')).toBeVisible();
  const fresh = await page.evaluate(() => {
    const s = SRS.snapshot();
    return { mode: s.mode, section: s.item.section, test: s.item.test, word: s.item.w };
  });
  expect(fresh.mode).toBe('study');
  expect(fresh.section).toBe('lc');
  expect(fresh.test).toBe(2);
  await expect(page.getByTestId('session-word')).toHaveText(fresh.word);
});

test('virtual window covers the viewport when scrolled mid-list', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  const probe = await page.evaluate(() => {
    const scroll = document.querySelector('.ws-vocab-scroll');
    scroll.scrollTop = 28 * 35;
    scroll.dispatchEvent(new Event('scroll'));
    const box = scroll.getBoundingClientRect();
    const rects = [...document.querySelectorAll('[data-testid="vocab-row"]')]
      .map(el => el.getBoundingClientRect())
      .sort((a, b) => a.top - b.top);
    let covered = rects.length > 0 && rects[0].top <= box.top + 1;
    let cursor = box.top;
    rects.forEach(r => {
      if (r.bottom <= box.top) return;
      if (r.top > cursor + 1) covered = false;
      cursor = Math.max(cursor, r.bottom);
    });
    if (cursor < box.bottom - 1) covered = false;
    return {
      rows: rects.length,
      above: rects.filter(r => r.top < box.top).length,
      below: rects.filter(r => r.bottom > box.bottom).length,
      covered,
      scrollTop: scroll.scrollTop
    };
  });
  expect(probe.scrollTop).toBeGreaterThan(0);
  expect(probe.rows).toBeGreaterThanOrEqual(40);
  expect(probe.rows).toBeLessThan(80);
  expect(probe.above).toBeGreaterThan(0);
  expect(probe.below).toBeGreaterThan(0);
  expect(probe.covered).toBe(true);
});
