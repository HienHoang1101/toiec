# Nghe & viết (Dictation) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm chế độ luyện tập **Nghe & viết** — TTS đọc từ, người học gõ lại, chấm đúng/sai, nghe lại bằng nút hoặc tap Ctrl, tổng kết và luyện lại từ sai.

**Architecture:** Một tab ephemeral `dictation` trong workspace hiện có, theo đúng khuôn `quiz`/`flashcard`: state trong bộ nhớ, shell render qua `renderView`, thao tác qua `data-ws-action`, audio dùng `speakWord`/`stopAudio` sẵn có. Không đụng SRS, backend hay dữ liệu.

**Tech Stack:** Vanilla HTML/CSS/JS trong `index.html`, Web Speech API (`speechSynthesis`), Playwright E2E.

**Spec:** `docs/superpowers/specs/2026-12-10-dictation-mode-design.md`

## Global Constraints

- Chỉ sửa `index.html` và thêm test; không thêm build step, framework hay dependency.
- Desktop-only; tuân token/kích thước trong `docs/UI-UX-RULES.md`; focus nhìn thấy, contrast AA, thao tác được bằng bàn phím.
- Không đổi SRS, schema SQLite, backend, dữ liệu từ vựng.
- Không lưu lượt vào `localStorage`; tab `dictation` là ephemeral như `quiz`/`flashcard`.
- Nguồn từ lấy từ `practicePoolInfo()`; tối đa 20 từ/lượt (`DICTATION_MAX = 20`).
- Audio chỉ qua `srs().speakWord(item, btn)`; trước mỗi lần phát gọi `srs().stopAudio()` để phát lại từ đầu.
- Chấm theo `dictationNorm` trong spec §4.3: lower-case, NFD bỏ dấu, bỏ nháy đơn, ký tự ngoài `a-z0-9` → space, gộp space, trim.
- UI copy tiếng Việt; từ tiếng Anh dùng font mono của editor.
- Test chạy bằng `npx playwright test`; backend được stub qua `tests/helpers.mjs`.
- Commit theo conventional commits, mỗi task một commit.

## Review Focus

1. Ô nhập rỗng hoặc toàn khoảng trắng: Enter không được chấm, không được đổi câu — người dùng thấy mình vẫn ở câu hiện tại.
2. Nguồn chỉ có đúng 1 từ: lượt phải kết thúc sau một câu, không lặp vô hạn hay crash.
3. Từ/cụm có dấu câu, ngoặc, gạch nối, dấu tiếng Anh (`Audio-visual (AV)`, `résumé`): gõ tự nhiên vẫn đúng; sai chính tả thật vẫn sai.
4. Tap Ctrl và tổ hợp Ctrl+C: tap phát lại, tổ hợp không phát lại; replay lúc câu đúng đang chờ 900 ms phải huỷ auto-advance.
5. Đổi tab giữa lúc đang gõ: chữ còn nguyên, ô nhập được focus lại, không tự phát lại.

---

### Task 1: Core dictation mode (entry, round, grading, summary)

**Files:**
- Modify: `index.html` — state ~4606; `ACTIVITY_BY_TYPE` ~4532; `ACTIVITY.practice` ~4561; `tabMeta` ~4712; sidebar practice ~4923; `PALETTE_ACTIONS` ~5306; `closeTab` ~5683; `focusActiveTabOrView` ~5723; `refresh` ~8600; `renderView` ~8422; `handleAction` ~8797; `onRootKeyDown` ~8998; init ~9089; CSS ~482–552; dictation functions after `startFlashFlow` ~6779.
- Test: `tests/13-dictation.spec.mjs` (create).

**Interfaces:**
- Consumes: `practicePoolInfo() -> { items, phrase, tab }`; `tabMeta(key)`; `openTab(key)`; `discardActiveFor(mode) -> Promise<boolean>`; `srs().speakWord(item, btn)`; `srs().stopAudio()`; `shuffle(array)`; `esc(string)`; `$`, `$$`; `focusEl(el)`; `toast(message)`; item shape `{ w, m, t, ex, section, test, idx }`.
- Produces: `DICTATION_MAX: number`; `dictation: object|null`; `dictationNorm(s: string) -> string`; `dictationShellHtml() -> string`; `dictationStart(pool: Item[]) -> void`; `dictationSubmit() -> void`; `dictationCheck() -> void`; `dictationAdvance() -> void`; `dictationReplay() -> void`; `dictationSpeak() -> void`; `dictationRestart() -> void`; `dictationReviewWrong() -> void`; `dictationDispose() -> void`; `paintDictation() -> void`; `startDictationFlow() -> void`.

- [ ] **Step 1: Write the failing core tests**

Create `tests/13-dictation.spec.mjs`:

```js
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
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `npx playwright test tests/13-dictation.spec.mjs`
Expected: FAIL — `practice-dictation` / `dictation-view` not found.

- [ ] **Step 3: Register the tab and entry points**

- In `ACTIVITY_BY_TYPE`, add `dictation: 'practice'`.
- In `ACTIVITY.practice`, change note to `'Phiên học, sàng lọc, quiz, flashcard và nghe & viết.'`.
- In `tabMeta()`, add:

```js
case 'dictation':
  return simple('dictation', 'Nghe & viết', true);
```

- In `renderSidebar()` practice block, after the Flashcard button, add a button with
  `data-ws-action="practice-dictation"`, `data-testid="practice-dictation"`,
  text `Nghe &amp; viết · ` + `esc(pool.phrase)`, `title` the same phrase.
- In `PALETTE_ACTIONS`, add `{ id: 'dictation', label: 'Nghe & viết', run: () => startDictationFlow() }`.

- [ ] **Step 4: Add state, normalization, and shell**

Add next to `QUIZ_MAX`/`FLASH_MAX`:

```js
const DICTATION_MAX = 20;
let dictation = null;
```

Add after `startFlashFlow()` (before the Reading section):

```js
function dictationNorm(s) {
  return String(s == null ? '' : s)
    .toLowerCase()
    .replace(/['\u2019]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function dictationShellHtml() { /* exact markup below */ }
```

Shell requirements (use existing classes where named):

- `<section class="ws-view ws-dict" data-testid="dictation-view" tabindex="-1">`
- `.ws-session-head` with title `Nghe &amp; viết` and
  `<span data-testid="dictation-progress" aria-live="polite">0 / 0</span>`.
- `.ws-session-progress` + `<span data-dict="progress">`.
- Card `<div class="ws-quiz-card ws-dict-card" data-dict="card">` containing:
  - `.ws-card-tag` text `Nghe và viết lại`.
  - `<label class="ws-dict-label" for="ws-dict-input">Gõ lại từ vừa nghe</label>`.
  - `<input id="ws-dict-input" class="ws-dict-input" type="text" data-testid="dictation-input" data-dict="input" autocomplete="off" autocapitalize="off" spellcheck="false" aria-describedby="ws-dict-hint ws-dict-feedback">`.
  - `<p class="ws-dict-hint" id="ws-dict-hint">Enter: kiểm tra</p>`.
  - Buttons in `.ws-dict-actions`:
    - `data-ws-action="dictation-replay"`, `data-testid="dictation-replay"`, label `Nghe lại`.
    - `data-ws-action="dictation-submit"`, `data-testid="dictation-submit"`, class `ws-btn ws-btn-primary`, label `Kiểm tra (Enter)`, `data-dict="submit"`.
  - `<p class="ws-quiz-feedback" id="ws-dict-feedback" data-testid="dictation-feedback" data-dict="feedback" aria-live="polite"></p>`.
  - `<div class="ws-dict-answer" data-dict="answer" hidden>` with
    `<div class="ws-card-meaning" data-testid="dictation-answer" data-dict="answer-word">`,
    `<div class="ws-quiz-meta" data-dict="meta">`,
    `<div class="ws-card-meaning" data-dict="meaning">`,
    `<div class="ws-card-example" data-dict="example">`.
- Summary `<div class="ws-session-summary" data-testid="dictation-result" data-dict="result" hidden>` with
  `.ws-summary-title[data-dict="result-title"][tabindex="-1"]`,
  `.ws-summary-score[data-testid="dictation-score"][data-dict="score"]`,
  `.ws-summary-grid[data-dict="result-grid"]`,
  `.ws-summary-note[data-dict="result-note"]`,
  `<ul class="ws-dict-wrong" data-dict="wrong-list"></ul>`,
  `.ws-card-actions[data-dict="result-actions"]`.

- [ ] **Step 5: Implement the round state and actions**

Add these functions with the exact names:

```js
function dictationDispose() {
  if (dictation && dictation.timer) { clearTimeout(dictation.timer); dictation.timer = null; }
}

function dictationStart(pool) {
  dictationDispose();
  const prevToken = dictation ? dictation.token : 0;
  const source = Array.isArray(pool) ? pool.slice() : [];
  const items = shuffle(source.slice()).slice(0, Math.min(DICTATION_MAX, source.length));
  dictation = {
    source, items, idx: 0, correct: 0, wrong: [], checked: false, lastOk: false,
    draft: '', finished: false, timer: null, token: prevToken + 1,
    renderSig: '', spokenKey: '', focusPending: 'input'
  };
}

function dictationSpeak() {
  if (!dictation || dictation.finished) return;
  const item = dictation.items[dictation.idx];
  const api = srs();
  if (!item || !api || !api.speakWord) return;
  const view = document.getElementById('ws-editor-view');
  const btn = view ? $('[data-testid="dictation-replay"]', view) : null;
  dictation.spokenKey = dictation.token + '|' + dictation.idx;
  if (api.stopAudio) api.stopAudio();
  api.speakWord(item, btn);
}

function dictationReplay() {
  if (!dictation || dictation.finished) return;
  if (dictation.timer) { clearTimeout(dictation.timer); dictation.timer = null; }
  dictationSpeak();
}

function dictationCheck() {
  if (!dictation || dictation.finished || dictation.checked) return;
  const view = document.getElementById('ws-editor-view');
  const input = view ? $('[data-dict="input"]', view) : null;
  const item = dictation.items[dictation.idx];
  if (!input || !item) return;
  const raw = String(input.value || '');
  if (!raw.trim()) { focusEl(input); return; }
  dictation.draft = raw;
  dictation.checked = true;
  dictation.lastOk = dictationNorm(raw) === dictationNorm(item.w);
  if (dictation.lastOk) dictation.correct++;
  else dictation.wrong.push(item);
  dictation.focusPending = null;
  if (dictation.lastOk) {
    const token = dictation.token;
    dictation.timer = setTimeout(() => {
      if (!dictation || dictation.token !== token || !dictation.checked) return;
      dictation.timer = null;
      dictationAdvance();
    }, 900);
  }
  paintDictation();
}

function dictationAdvance() {
  if (!dictation || dictation.finished) return;
  if (dictation.timer) { clearTimeout(dictation.timer); dictation.timer = null; }
  dictation.idx++;
  dictation.checked = false;
  dictation.lastOk = false;
  dictation.draft = '';
  dictation.renderSig = '';
  if (dictation.idx >= dictation.items.length) {
    dictation.finished = true;
    dictation.focusPending = 'result';
  } else {
    dictation.focusPending = 'input';
  }
  if (state.activeKey === 'dictation') paintDictation();
}

function dictationSubmit() {
  if (!dictation || dictation.finished) return;
  if (dictation.checked) dictationAdvance();
  else dictationCheck();
}

function dictationRestart() {
  if (!dictation) return;
  dictationStart(dictation.source);
  if (state.activeKey === 'dictation') paintDictation();
}

function dictationReviewWrong() {
  if (!dictation || !dictation.wrong.length) return;
  dictationStart(dictation.wrong.slice());
  if (state.activeKey === 'dictation') paintDictation();
}
```

- [ ] **Step 6: Implement `paintDictation()`**

Signature `paintDictation() -> void`; query `#ws-editor-view` and `[data-dict="..."]`.
Behavior:

- If no `dictation` or `items` empty: hide card and result; return.
- `total = items.length`; show card when `!finished`, result when `finished`; update progress bar width.
- Progress text: `Hoàn tất · N từ` when finished, else `Câu x / total · y đúng`.
- Finished: fill title by `pct` (`>= 80` `Xuất sắc!`, `>= 60` `Tốt lắm!`, else `Cần ôn thêm!`),
  score `correct / total`, grid `Đúng`/`Sai`, note `pct + '% chính xác · ' + total + ' từ'`,
  wrong-list items `w — m` (hide list when empty), actions:
  **Luyện lại từ sai (n)** (`dictation-wrong-only`, only when n > 0), **Làm lại**
  (`dictation-again`), **Đóng** (`dictation-close`). Focus `result-title` once when
  `focusPending === 'result'`.
- Not finished:
  - `sig = token + '|' + idx + '|' + checked`; only when `sig !== renderSig` reset feedback
    text/classes, hide answer, set `input.value = draft`, `input.readOnly = false`, submit text
    `Kiểm tra (Enter)`, and store `renderSig`.
  - When `checked`: feedback `Chính xác` / `Sai — đáp án: <w>` with `is-correct`/`is-wrong`;
    show answer region; fill answer word, `itemMeta(item)`, meaning, example (hide example when
    `!item.ex`); `input.readOnly = true`; submit text `Tiếp tục (Enter)`.
  - When not checked and `spokenKey !== token + '|' + idx`, call `dictationSpeak()`.
  - When `focusPending === 'input'`, clear it and focus the input.

- [ ] **Step 7: Wire flow, view, and actions**

- `startDictationFlow()`:

```js
function startDictationFlow() {
  const pool = practicePoolInfo();
  if (!pool.items.length) {
    toast('Không có từ nào trong nguồn hiện tại để mở Nghe & viết.');
    return;
  }
  if (!('speechSynthesis' in window)) {
    toast('Trình duyệt chưa hỗ trợ phát âm.');
    return;
  }
  discardActiveFor('dictation').then(ok => {
    if (!ok) return;
    dictationStart(pool.items);
    openTab('dictation');
  });
}
```

- `renderView()`: add a `tab.type === 'dictation'` branch after flashcard that injects
  `dictationShellHtml()`, resets `dictation.renderSig = ''`, sets
  `dictation.focusPending = dictation.finished ? 'result' : 'input'`; add
  `paintDictation()` to the paint dispatch.
- `closeTab()`: add `if (tab.type === 'dictation') { dictationDispose(); dictation = null; }`.
- `handleAction()`: add actions `practice-dictation` → `startDictationFlow()`,
  `dictation-submit` → `dictationSubmit()`, `dictation-replay` → `dictationReplay()`,
  `dictation-again` → `dictationRestart()`, `dictation-wrong-only` → `dictationReviewWrong()`,
  `dictation-close` → `closeTab('dictation')`.
- `refresh()` focus block: include `dictation`; when active and `!dictation.finished`, focus
  `[data-testid="dictation-input"]`, otherwise `focusView()`.
- `focusActiveTabOrView()`: for `dictation`, focus the input when present and not finished,
  else `focusView()`.
- `onRootKeyDown()`: at the top, if the target is `[data-testid="dictation-input"]` and
  `e.key === 'Enter'` and `!e.isComposing`, `e.preventDefault()` and call `dictationSubmit()`.

- [ ] **Step 8: Add CSS**

Add after the Quiz/Flashcard CSS block:

```css
#ws .ws-dict { max-width: 760px; }
#ws .ws-dict-label { color: var(--muted); font-size: 11px; }
#ws .ws-dict-input {
  width: 100%;
  min-height: 40px;
  padding: 8px 10px;
  background: var(--bg-title);
  border: 1px solid var(--border-strong);
  border-radius: 2px;
  color: var(--text-strong);
  font: 16px/1.4 "Cascadia Code", Consolas, "Courier New", monospace;
}
#ws .ws-dict-input:focus-visible { outline: 2px solid var(--accent); outline-offset: 1px; }
#ws .ws-dict-input[readonly] { color: var(--muted-strong); }
#ws .ws-dict-hint { margin: 0; color: var(--muted); font-size: 11px; }
#ws .ws-dict-actions { display: flex; gap: 8px; }
#ws .ws-dict-answer { display: flex; flex-direction: column; gap: 6px; }
#ws .ws-dict-answer[hidden] { display: none; }
#ws .ws-dict-wrong { margin: 8px 0 0; padding-left: 18px; max-height: 160px; overflow: auto; }
#ws .ws-dict-wrong li { margin: 4px 0; }
#ws .ws-dict-wrong b { color: var(--word); font-family: "Cascadia Code", Consolas, monospace; }
```

- [ ] **Step 9: Run the tests to verify they pass**

Run: `npx playwright test tests/13-dictation.spec.mjs`
Expected: 4 passed.

- [ ] **Step 10: Commit**

```bash
git add index.html tests/13-dictation.spec.mjs
git commit -m "feat: add dictation practice mode"
```

---

### Task 2: Replay with a bare Ctrl tap

**Files:**
- Modify: `index.html` — state near `dictation`; `onDocKeyDown` ~9021; `init` listeners ~9089; `onRootKeyDown`; `paintDictation` hint/title.
- Test: `tests/13-dictation.spec.mjs` (append).

**Interfaces:**
- Consumes: `dictationReplay()` from Task 1; `state.activeKey`, `dialogClose`, `paletteOpen`.
- Produces: `dictationCtrlTap: boolean`; `onDictationKeyDown(e) -> void`; `onDocKeyUp(e) -> void`.

- [ ] **Step 1: Append failing tests**

```js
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
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx playwright test tests/13-dictation.spec.mjs`
Expected: the two new tests fail — Ctrl does nothing, count stays 1.

- [ ] **Step 3: Implement tap Ctrl**

- Add `let dictationCtrlTap = false;` next to `dictation`.
- Add:

```js
function dictationActive() {
  const tab = state.tabs.find(t => t.key === state.activeKey);
  return !!(tab && tab.type === 'dictation' && dictation && !dictation.finished);
}

function onDictationKeyDown(e) {
  if (!dictationActive() || dialogClose || paletteOpen) { dictationCtrlTap = false; return; }
  if (e.key === 'Control') {
    if (!e.repeat && !e.altKey && !e.shiftKey && !e.metaKey) dictationCtrlTap = true;
    return;
  }
  dictationCtrlTap = false;
}

function onDocKeyUp(e) {
  if (e.key !== 'Control' || !dictationCtrlTap) return;
  dictationCtrlTap = false;
  if (e.altKey || e.shiftKey || e.metaKey) return;
  if (!dictationActive() || dialogClose || paletteOpen) return;
  dictationReplay();
}
```

- In `onDocKeyDown`, call `onDictationKeyDown(e)` **immediately after the IME guard**, before
  `onPaletteKeyDown` and the Ctrl+P block. This order matters: Ctrl+P/Ctrl+B must clear the tap
  flag before their handlers return, otherwise releasing Ctrl would replay.
- Keep the palette early-return as is; `onDictationKeyDown` already resets the flag when
  `paletteOpen` or `dialogClose` is set.
- In `init()`, add `document.addEventListener('keyup', onDocKeyUp);` and
  `window.addEventListener('blur', () => { dictationCtrlTap = false; });`.
- In `dictationShellHtml` (Task 1), change the hint text to `Ctrl: nghe lại · Enter: kiểm tra` and
  the replay button `title` to `Nghe lại (Ctrl)`; the shell is static HTML, not painted.

- [ ] **Step 4: Run tests to verify they pass**

Run: `npx playwright test tests/13-dictation.spec.mjs`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add index.html tests/13-dictation.spec.mjs
git commit -m "feat: replay dictation with a Ctrl tap"
```

---

### Task 3: Answer normalization edge cases and draft persistence

**Files:**
- Modify: `index.html` — `dictationNorm` (Task 1); `dictation` state; `onRootInput`; `init`; `paintDictation`.
- Test: `tests/13-dictation.spec.mjs` (append).

**Interfaces:**
- Consumes: `dictationNorm` from Task 1; `dictation.draft`; `dueRecord`, `seedSrs`.
- Produces: accent-insensitive `dictationNorm`; `onRootInput(e) -> void`.

- [ ] **Step 1: Append failing tests**

```js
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
```

- [ ] **Step 2: Run to verify they fail**

Run: `npx playwright test tests/13-dictation.spec.mjs`
Expected: `résumé` test and draft test fail; phrase test may already pass.

- [ ] **Step 3: Add accent folding**

Change `dictationNorm` to insert NFD folding before the apostrophe step:

```js
.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
```

So `résumé` and `resume` both normalize to `resume`.

- [ ] **Step 4: Persist and restore the draft**

- Add `root.addEventListener('input', onRootInput);` in `init()`.
- Add:

```js
function onRootInput(e) {
  const input = e.target && typeof e.target.closest === 'function'
    ? e.target.closest('[data-testid="dictation-input"]')
    : null;
  if (!input || !dictation || dictation.checked || dictation.finished) return;
  dictation.draft = input.value;
}
```

- `paintDictation` already sets `input.value = dictation.draft` when `renderSig` changes and
  `renderView` resets `renderSig` on tab activation; verify the draft survives.
- `refresh()`/`focusActiveTabOrView()` already focus the input for dictation; verify focus on
  return.

- [ ] **Step 5: Run tests to verify they pass**

Run: `npx playwright test tests/13-dictation.spec.mjs`
Expected: 9 passed.

- [ ] **Step 6: Run the full suite**

Run: `npx playwright test`
Expected: all tests pass.

- [ ] **Step 7: Commit**

```bash
git add index.html tests/13-dictation.spec.mjs
git commit -m "fix: normalize dictation answers and keep typed drafts"
```
