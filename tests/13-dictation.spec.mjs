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
  await expect(page.getByTestId('dictation-answer')).toContainText(answer);
  // The answer stays until the learner explicitly moves on.
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('dictation-result')).toBeHidden();
  const next = page.getByTestId('dictation-submit');
  await expect(next).toHaveText('Câu tiếp (Enter)');
  await next.click();
  await expect(page.getByTestId('dictation-result')).toBeVisible();
  await expect(page.getByTestId('dictation-score')).toContainText('1 / 1');
  const gridBox = await page.locator('[data-testid="dictation-result"] .ws-summary-grid')
    .evaluate(el => {
      const grid = el.getBoundingClientRect();
      const child = el.firstElementChild.getBoundingClientRect();
      return {
        grid: Math.round(grid.width),
        child: Math.round(child.width),
        ratio: child.width / grid.width,
        tracks: getComputedStyle(el).gridTemplateColumns,
      };
    });
  // Two cells must fill the row; the old four-track grid left half of it empty.
  expect(gridBox.ratio, JSON.stringify(gridBox)).toBeGreaterThan(0.4);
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

test('replay after a correct answer keeps the answer and next button', async ({ page }) => {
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
  await page.waitForTimeout(1200);
  await expect(page.getByTestId('dictation-result')).toBeHidden();
  await page.keyboard.press('Control');
  await expect.poll(() => page.evaluate(() => window.__spoken.length)).toBe(2);
  await expect(page.getByTestId('dictation-feedback')).toContainText('Chính xác');
  await expect(page.getByTestId('dictation-submit')).toHaveText('Câu tiếp (Enter)');
  await page.getByTestId('dictation-submit').click();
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

test('replay button keeps its label after the word is spoken', async ({ page }) => {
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
  await page.waitForTimeout(700);
  const replay = page.getByTestId('dictation-replay');
  await expect(replay).toHaveText('Nghe lại');
  await expect(replay).toHaveAttribute('title', 'Nghe lại (Ctrl)');
  await expect(replay).toHaveAttribute('aria-label', 'Nghe lại (Ctrl)');
});

test('clicking replay keeps typing and Enter working', async ({ page }) => {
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
  await page.getByTestId('dictation-replay').click();
  await expect(page.getByTestId('dictation-input')).toBeFocused();
  await page.keyboard.type(answer);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('dictation-feedback')).toContainText('Chính xác');
});

test('replay after grading still lets Enter advance', async ({ page }) => {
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
  await page.getByTestId('dictation-input').fill('zzz');
  await page.getByTestId('dictation-input').press('Enter');
  await expect(page.getByTestId('dictation-feedback')).toContainText('Sai');
  await page.getByTestId('dictation-replay').click();
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('dictation-result')).toBeVisible();
  await expect(page.getByTestId('dictation-score')).toContainText('0 / 1');
});

test('readonly answer input meets AA contrast', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: ONE_DUE });
  await openFromDuePool(page);
  await page.getByTestId('dictation-input').fill('zzz');
  await page.getByTestId('dictation-input').press('Enter');
  await expect(page.getByTestId('dictation-input')).not.toBeEditable();
  const ratio = await page.evaluate(() => {
    const linear = value => {
      const n = Number(value) / 255;
      return n <= 0.03928 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
    };
    const luminance = color => {
      const [r, g, b] = color.match(/[\d.]+/g).slice(0, 3).map(linear);
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const input = document.querySelector('[data-testid="dictation-input"]');
    const style = getComputedStyle(input);
    const fg = luminance(style.color);
    const bg = luminance(style.backgroundColor);
    return (Math.max(fg, bg) + 0.05) / (Math.min(fg, bg) + 0.05);
  });
  expect(ratio).toBeGreaterThanOrEqual(4.5);
});

test('whitespace-only submit does not grade or advance', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: ONE_DUE });
  await openFromDuePool(page);
  await page.getByTestId('dictation-input').fill('   ');
  await page.getByTestId('dictation-input').press('Enter');
  await expect(page.getByTestId('dictation-feedback')).not.toContainText('Sai');
  await expect(page.getByTestId('dictation-feedback')).not.toContainText('Chính xác');
  await expect(page.getByTestId('dictation-progress')).toContainText('1 / 1');
  await expect(page.getByTestId('dictation-input')).toBeFocused();
});

test('wrong-only retry runs the wrong words again', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: ONE_DUE });
  const answer = await firstDueWord(page);
  await openFromDuePool(page);
  await page.getByTestId('dictation-input').fill('zzz');
  await page.getByTestId('dictation-input').press('Enter');
  await page.getByTestId('dictation-input').press('Enter');
  await expect(page.getByTestId('dictation-result')).toBeVisible();
  await page.getByTestId('dictation-wrong-only').click();
  await expect(page.getByTestId('dictation-input')).toBeFocused();
  await expect(page.getByTestId('dictation-progress')).toContainText('Câu 1 / 1');
  await page.getByTestId('dictation-input').fill(answer);
  await page.getByTestId('dictation-input').press('Enter');
  await expect(page.getByTestId('dictation-feedback')).toContainText('Chính xác');
  await page.getByTestId('dictation-submit').click();
  await expect(page.getByTestId('dictation-result')).toBeVisible();
  await expect(page.getByTestId('dictation-score')).toContainText('1 / 1');
});

test('sidebar dictation count follows the active vocab tab', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-vocab').click();
  await page.getByTestId('tree-test-lc-1').click();
  await page.getByTestId('activity-practice').click();
  await expect(page.getByTestId('practice-dictation')).toContainText('80');
  await page.getByTestId('practice-dictation').click();
  await expect(page.getByTestId('dictation-view')).toBeVisible();
  await expect(page.getByTestId('dictation-progress')).toContainText('/ 20');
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
