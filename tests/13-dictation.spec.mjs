import { test, expect } from '@playwright/test';

import { gotoApp, seedSrs, dueRecord } from './helpers.mjs';

const ONE_DUE = seedSrs({ 'lc-1-0': dueRecord() });

async function openFromDuePool(page) {
  await page.getByTestId('activity-practice').click();
  await page.getByTestId('practice-dictation').click();
  await expect(page.getByTestId('dictation-view')).toBeVisible();
  await expect(page.getByTestId('dictation-input')).toBeFocused();
}

async function firstDueWord(page) {
  return page.evaluate(() => {
    const it = window.WS.getVocabItems('vocab:lc:1')
      .find(x => x.section === 'lc' && x.test === 1 && x.idx === 0);
    return it ? it.w : '';
  });
}

test('opens from practice, focuses the input, and grades a correct answer', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: ONE_DUE });
  const answer = await firstDueWord(page);
  expect(answer).not.toBe('');
  await page.getByTestId('activity-practice').click();
  await expect(page.getByTestId('practice-dictation')).toContainText('đến hạn');
  await openFromDuePool(page);
  await page.getByTestId('dictation-input').fill(answer);
  await page.getByTestId('dictation-input').press('Enter');
  await expect(page.getByTestId('dictation-feedback')).toContainText('Chính xác');
  await expect(page.getByTestId('dictation-result')).toBeVisible({ timeout: 2500 });
  await expect(page.getByTestId('dictation-score')).toContainText('1 / 1');
});

test('wrong answer shows the answer and waits for Enter', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: ONE_DUE });
  const answer = await firstDueWord(page);
  await openFromDuePool(page);
  await page.getByTestId('dictation-input').fill('zzz');
  await page.getByTestId('dictation-input').press('Enter');
  await expect(page.getByTestId('dictation-feedback')).toContainText('Sai');
  await expect(page.getByTestId('dictation-answer')).toContainText(answer);
  await expect(page.getByTestId('dictation-result')).toBeHidden();
  await page.getByTestId('dictation-input').press('Enter');
  await expect(page.getByTestId('dictation-result')).toBeVisible();
  await expect(page.getByTestId('dictation-score')).toContainText('0 / 1');
  await expect(page.getByTestId('dictation-wrong-only')).toBeVisible();
});

test('empty submit does not grade or advance', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: ONE_DUE });
  await openFromDuePool(page);
  await page.getByTestId('dictation-input').press('Enter');
  await expect(page.getByTestId('dictation-feedback')).not.toContainText('Sai');
  await expect(page.getByTestId('dictation-feedback')).not.toContainText('Chính xác');
  await expect(page.getByTestId('dictation-progress')).toContainText('1 / 1');
  await expect(page.getByTestId('dictation-input')).toBeFocused();
});

test('palette opens dictation', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: ONE_DUE });
  await page.keyboard.press('Control+p');
  await page.getByTestId('palette-input').fill('nghe & viet');
  await page.getByTestId('palette-input').press('Enter');
  await expect(page.getByTestId('dictation-view')).toBeVisible();
});

test('tap Ctrl replays; Ctrl+C does not', async ({ page }) => {
  await page.addInitScript(() => {
    window.__spoken = [];
    const synth = window.speechSynthesis;
    if (synth) {
      synth.speak = (u) => { window.__spoken.push(u.text); };
      synth.cancel = () => {};
      synth.pause = () => {};
      synth.resume = () => {};
    }
    if (!window.SpeechSynthesisUtterance) {
      window.SpeechSynthesisUtterance = function (text) { this.text = text; };
    }
  });
  await gotoApp(page, { ws: true, seed: ONE_DUE });
  await openFromDuePool(page);
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBe(1);
  await page.keyboard.press('Control');
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBe(2);
  await page.keyboard.down('Control');
  await page.keyboard.press('c');
  await page.keyboard.up('Control');
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBe(2);
});

test('replay on a correct answer cancels auto-advance', async ({ page }) => {
  await page.addInitScript(() => {
    window.__spoken = [];
    const synth = window.speechSynthesis;
    if (synth) {
      synth.speak = (u) => { window.__spoken.push(u.text); };
      synth.cancel = () => {};
      synth.pause = () => {};
      synth.resume = () => {};
    }
    if (!window.SpeechSynthesisUtterance) {
      window.SpeechSynthesisUtterance = function (text) { this.text = text; };
    }
  });
  await gotoApp(page, { ws: true, seed: ONE_DUE });
  const answer = await firstDueWord(page);
  await openFromDuePool(page);
  await page.getByTestId('dictation-input').fill(answer);
  await page.getByTestId('dictation-input').press('Enter');
  await expect(page.getByTestId('dictation-feedback')).toContainText('Chính xác');
  await page.keyboard.press('Control');
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBe(2);
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('dictation-result')).toBeHidden();
  await page.getByTestId('dictation-input').press('Enter');
  await expect(page.getByTestId('dictation-result')).toBeVisible();
  await page.keyboard.press('Control');
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBe(2);
});

async function seedOnlyWord(page, word) {
  const info = await page.evaluate((word) => {
    const items = window.WS.getVocabItems('vocab:all:0');
    const it = items.find(x => x.w === word);
    return it ? { key: it.section + '-' + it.test + '-' + it.idx, w: it.w } : null;
  }, word);
  expect(info).not.toBeNull();
  await page.evaluate(([key, rec]) => {
    localStorage.setItem('toeic2026.srs.v1', JSON.stringify({ v: 1, words: { [key]: rec }, meta: {} }));
  }, [info.key, dueRecord()]);
  await page.reload();
  await page.waitForFunction(() => window.__wsReady === true);
  return info;
}

test('phrase grading ignores case, punctuation, and parentheses', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await seedOnlyWord(page, 'Audio-visual (AV)');
  await openFromDuePool(page);
  await page.getByTestId('dictation-input').fill('AUDIO VISUAL AV');
  await page.getByTestId('dictation-input').press('Enter');
  await expect(page.getByTestId('dictation-feedback')).toContainText('Chính xác');
});

test('accented English words accept the unaccented spelling', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await seedOnlyWord(page, 'résumé');
  await openFromDuePool(page);
  await page.getByTestId('dictation-input').fill('resume');
  await page.getByTestId('dictation-input').press('Enter');
  await expect(page.getByTestId('dictation-feedback')).toContainText('Chính xác');
});

test('keeps a typed draft across tab switches without replaying', async ({ page }) => {
  await page.addInitScript(() => {
    window.__spoken = [];
    const synth = window.speechSynthesis;
    if (synth) {
      synth.speak = (u) => { window.__spoken.push(u.text); };
      synth.cancel = () => {};
      synth.pause = () => {};
      synth.resume = () => {};
    }
    if (!window.SpeechSynthesisUtterance) {
      window.SpeechSynthesisUtterance = function (text) { this.text = text; };
    }
  });
  await gotoApp(page, { ws: true, seed: ONE_DUE });
  await openFromDuePool(page);
  const input = page.getByTestId('dictation-input');
  await input.fill('par');
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBe(1);
  await page.locator('[data-testid="tab"][data-key="today"] .ws-tab-button').click();
  await page.locator('[data-testid="tab"][data-key="dictation"] .ws-tab-button').click();
  await expect(input).toHaveValue('par');
  await expect(input).toBeFocused();
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBe(1);
});
