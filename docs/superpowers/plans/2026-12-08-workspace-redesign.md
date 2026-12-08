# Workspace kiểu VS Code — Kế hoạch triển khai

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Chuyển TOEIC 2026 từ trang giấy dài + overlay sang workspace desktop kiểu VS Code (Dark+), có activity bar, sidebar, tab, split editor, status bar, palette — giữ nguyên dữ liệu, SRS, Reading, backend.

**Architecture:** Dựng workspace mới trong `#ws` (CSS scoped `body.ws-mode`) chạy song song bản cũ `#legacy` trong lúc phát triển, bật bằng `?ws=1`. Workspace dùng module `WS` (state/tab/router), bridge nhỏ vào SRS hiện có (snapshot/subscribe/actions), và một Reading controller mới gọi API cũ. Khi đủ tính năng, chuyển mặc định sang workspace rồi xoá `#legacy`.

**Tech Stack:** HTML/CSS/JS thuần trong `index.html`; FastAPI + SQLite giữ nguyên; Playwright Test (dev-only) cho E2E; không build step cho app.

**Spec:** `docs/superpowers/specs/2026-12-08-workspace-redesign-design.md`

## Global Constraints

- Chỉ desktop: workspace tối thiểu 1024×700; dưới 1024 (kể cả zoom) giữ min-width + cuộn ngang + banner, không layout mobile.
- Màu đúng token trong spec §7.1 (Dark+): `#1e1e1e`, `#252526`, `#333333`, `#3c3c3c`, `#2d2d2d`, `#cccccc`, `#858585`, `#007acc`, `#094771`, `#9cdcfe`, `#c586c0`, `#4ec9b0`, `#f48771`, `#d7ba7d`.
- Font: UI `"Segoe UI", system-ui, sans-serif`; editor `"Cascadia Code", Consolas, "Courier New", monospace`; bỏ Google Fonts.
- Không gradient, glow, blur, emoji, card bo tròn lớn; icon SVG line 16px; radius 2px; border 1px.
- Không đổi `server.py`, schema SQLite, API, dữ liệu từ vựng/đề.
- Không hiện IPA (data không có); “phiên âm” = nút phát âm.
- Không dùng overlay cho Study/Reading/Settings; tất cả là tab.
- Tối đa một đề active và một phiên SRS tại một thời điểm.
- Mọi text UI tiếng Việt, không emoji; tone “bạn”, động từ.
- Playwright chỉ là dev dependency; app vẫn mở được bằng `file://` và `run-server.bat`.
- Test không được ghi vào `data/toeic.db`: mock mọi `GET/PUT /api/state` và `POST /api/reading/submit` trong E2E.

## Review Focus

1. Reload giữa bài thi/phiên học: tab, đáp án, trang, `startedAt` và queue phải khôi phục đúng; không nhân đôi, không mất. (Task 3, 7)
2. Đổi tab khi đang thi/học: đồng hồ và phiên phải tiếp tục; đóng tab phải xác nhận; không có hai đề/phiên song song. (Task 3, 7, 8, 10)
3. Backend tắt/lỗi: Reading báo lỗi actionable; sync hiện Offline; nộp lỗi giữ đáp án và khoá sửa khi hết giờ. (Task 7, 8, 9)
4. Danh sách 1.819 từ: virtual scroll, lọc/tìm/star/selection đúng sau khi đổi tab và sau reload; palette mở đúng tab chứa từ. (Task 4, 5, 10)
5. Bàn phím/focus/ARIA với tree, tablist, list, dialog, palette; contrast trên Dark+; zoom 200% không chặn. (Task 1, 9, 11)

## Shared Contracts

### Tab keys

`today` · `vocab:lc:<1-10>` · `vocab:rc:<1-10>` · `vocab:extra:<1-30>` · `vocab:all:0` · `vocab:filter:<starred|due|new>` · `session` · `triage` · `quiz` · `flashcard` · `exam:<testId>` · `result:<attemptId>` · `review:<testId>` · `settings`

Tab object: `{ key, type, params, title, ephemeral }`. `result`, `review`, `quiz`, `flashcard` là `ephemeral: true` (không persist).

### `WS` API

```js
WS.init()
WS.openTab(tab)            // dedupe theo key; kích hoạt
WS.closeTab(key)
WS.activateTab(key)
WS.setActivity(id)         // today|vocab|practice|exam|settings
WS.toast(message, opts)    // opts: { type?: 'info'|'error', action?: {label, fn} }
WS.confirm({ title, message, confirmLabel, cancelLabel, danger }) // -> Promise<boolean>
WS.refresh()               // render lại view + sidebar + status bar
WS.state                   // đọc trực tiếp để test
window.__wsReady === true  // set cuối WS.init()
```

### State + storage

`localStorage['toeic2026.ws.v1']`:

```js
{
  v: 1,
  activity: 'today'|'vocab'|'practice'|'exam'|'settings',
  tabs: [{ key, type, params, title, ephemeral }],
  activeKey: string|null,
  sidebarCollapsed: boolean,
  vocab: { [tabKey]: { query, type, status, selectedKey } },
  session: SessionData|null,
  reading: ReadingState|null
}
```

`ReadingState = { testId, status:'ready'|'active', answers, startedAt, page, zoom, locked?: boolean }` (không persist `submitted`).

`SessionData = { mode, label, idx, revealed, results, triage, queue:[{key,isNew,requeued}] }`.

### SRS bridge (thêm vào object `return` của SRS)

```js
SRS.setHost('workspace')                 // tắt overlay/body-lock legacy
SRS.setToastHandler(fn)                  // thay toast legacy
SRS.subscribe(fn)                        // fn(snapshot|null), gọi ngay 1 lần, trả unsubscribe
SRS.snapshot()                           // { mode,label,idx,total,revealed,item,isNew,results,triage,finished } | null
SRS.exportSession() / SRS.restoreSession(data)
SRS.startSection(section, test)          // lc|rc|extra + số test/chủ đề
SRS.getStats()                           // { due,newToday,doneToday,streak,learned,mastered,total,unseen,pct,daysToExam }
SRS.getPrefs() / SRS.setPrefs(patch)
SRS.getRecord(key) / SRS.getWordKey(item) / SRS.isStarred(item) / SRS.toggleStar(item)
SRS.speakWord(item, btn) / SRS.stopAudio()
SRS.getExportPayload() / SRS.applyImport(data) / SRS.clearProgress()
SRS.requestNotify()
```

### Reading API (không đổi backend)

- `GET /api/reading/meta` → `{ tests:[{id,title,pages,questions,first_question,last_question}], parts:[{id,name,from,to}], time_limit_sec, page_width }`
- `GET /api/reading/page/{test}/{page}` → JPEG
- `POST /api/reading/submit` body `{ test, answers:{'101':'A'}, duration_sec }` → `{ ok, attempt_id, test, score, total, percent, wrong:[{q,your,correct}], unanswered, correct, parts, duration_sec, created_at }`
- `GET /api/reading/attempts?limit=50` → `{ attempts:[{id,test,score,total,parts,duration_sec,created_at}] }`

### Test IDs (bắt buộc)

`ws`, `legacy`, `titlebar`, `activity-today|vocab|practice|exam|settings`, `sidebar`, `tabstrip`, `tab` (`data-key`), `tree-test-lc-N`, `tree-test-rc-N`, `tree-topic-N`, `tree-filter-starred|due|new`, `editor`, `empty-state`, `statusbar`, `status-due`, `status-streak`, `status-progress`, `status-exam`, `status-sync`, `sidebar-toggle`, `toast`, `dialog`, `dialog-confirm`, `dialog-cancel`, `today`, `today-cta`, `today-triage`, `vocab-view`, `vocab-search`, `vocab-type`, `vocab-status`, `vocab-count`, `vocab-list`, `vocab-row` (`data-key`), `vocab-star`, `vocab-audio`, `detail`, `detail-word`, `detail-meaning`, `detail-audio`, `detail-star`, `detail-close`, `detail-status`, `detail-study`, `session-view`, `session-count`, `session-word`, `session-meaning`, `rate-again|hard|good|easy`, `session-summary`, `practice-quiz`, `practice-flash`, `practice-session`, `practice-triage`, `quiz-view`, `quiz-question`, `quiz-option`, `quiz-progress`, `quiz-result`, `flashcard-view`, `flashcard`, `flash-next`, `reading-sidebar`, `reading-test` (`data-test`), `exam-ready`, `exam-start`, `exam-view`, `exam-timer`, `exam-page-img`, `exam-prev`, `exam-next`, `exam-zoom-out|in`, `sheet`, `sheet-answered`, `exam-submit`, `result`, `result-score`, `result-wrong`, `result-review`, `review-view`, `settings-view`, `set-exam`, `set-new`, `set-order`, `set-remind`, `set-remind-time`, `set-export`, `set-import`, `set-reset`, `palette`, `palette-input`, `palette-item`.

---

### Task 0: Test harness + characterization

**Files:**
- Create: `package.json`, `playwright.config.mjs`, `tests/helpers.mjs`, `tests/00-legacy.spec.mjs`
- Modify: `.gitignore`

**Interfaces:**
- Produces: `gotoApp(page, { ws, seed })`, `stubBackend(page)`, `mockReading(page, { submit })`, `SRS_KEY`, `PREFS_KEY`, `WS_KEY`, `dueRecord()`, `seedSrs()` dùng cho mọi spec sau.

- [ ] **Step 1: Tạo `package.json` và cài Playwright**

```json
{ "name": "toeic2026", "private": true, "scripts": { "test": "playwright test" }, "devDependencies": { "@playwright/test": "1.65.2" } }
```

Run: `npm install` → tạo `package-lock.json`.
Run: `npx playwright install chromium` (bỏ qua nếu cache đã có build tương ứng).

- [ ] **Step 2: Tạo `playwright.config.mjs`**

`testDir: './tests'`, `timeout: 30000`, `use: { baseURL: 'http://127.0.0.1:8123', viewport: { width: 1440, height: 900 }, trace: 'retain-on-failure' }`, `webServer: { command: 'python server.py', url: 'http://127.0.0.1:8123/api/health', reuseExistingServer: true, timeout: 60000 }`.

- [ ] **Step 3: Viết `tests/helpers.mjs`**

`stubBackend` chặn `**/api/state`: GET trả `{ state: null, updated_at: null }`, PUT trả 204.
`gotoApp` gọi `stubBackend`, `page.goto(ws ? '/?ws=1' : '/')`; nếu có `seed` thì `page.evaluate` set localStorage rồi `page.reload()`; nếu `ws` thì chờ `window.__wsReady === true`.
`mockReading` chặn meta/attempts/page/submit bằng dữ liệu giả: 10 test, parts p5 101–130 / p6 131–146 / p7 147–200, `time_limit_sec: 4500`; page trả PNG 1×1 base64; submit trả `{ ok:true, attempt_id:1, test:1, score:85, total:100, percent:85, wrong:[{q:101,your:'B',correct:'A'}], unanswered:[], correct:{}, parts:{p5:{name:'Part 5',from:101,to:130,score:25,total:30},p6:{name:'Part 6',from:131,to:146,score:15,total:16},p7:{name:'Part 7',from:147,to:200,score:45,total:54}}, duration_sec:120, created_at:'2026-12-08T10:00:00' }` (cho phép override).
`dueRecord()` trả `{ b:2, due: Date.now()-86400000, seen:3, ok:2, bad:0, first: Date.now()-172800000, last: Date.now()-86400000 }`.

- [ ] **Step 4: Viết test baseline `tests/00-legacy.spec.mjs`**

```js
test('legacy app loads; search filters the word table', async ({ page }) => {
  await gotoApp(page, { ws: false });
  await expect(page.locator('#search')).toBeVisible();
  await page.locator('#search').fill('beverage');
  await expect(page.locator('#tbody tr', { hasText: 'beverage' })).toHaveCount(1);
});
```

- [ ] **Step 5: Chạy test, kỳ vọng PASS**

Run: `npx playwright test tests/00-legacy.spec.mjs` → 1 passed.

- [ ] **Step 6: Cập nhật `.gitignore` và commit**

Thêm `node_modules/`, `test-results/`, `playwright-report/`.
`git add package.json package-lock.json playwright.config.mjs tests/helpers.mjs tests/00-legacy.spec.mjs .gitignore && git commit -m "test: add playwright harness and legacy baseline"`

---

### Task 1: Shell + mode flag + toast/dialog

**Files:**
- Modify: `index.html` (wrap body content; thêm `<style id="ws-style">` trước `</head>`; thêm `<div id="ws">` + `<script id="ws-app">` sau script READING)
- Test: `tests/01-shell.spec.mjs`

**Interfaces:**
- Produces: `body.ws-mode`, `#ws`, `#legacy`, `window.__wsReady`, `WS.toast`, `WS.confirm`, `WS.init`.
- Consumes: không.

- [ ] **Step 1: Viết test thất bại**

```js
test('shell renders at ?ws=1 and hides legacy', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await expect(page.getByTestId('ws')).toBeVisible();
  await expect(page.getByTestId('legacy')).toBeHidden();
  await expect(page.getByTestId('titlebar')).toContainText('TOEIC-2026');
  await expect(page.getByTestId('activity-today')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByTestId('statusbar')).toBeVisible();
});
test('default still shows legacy', async ({ page }) => {
  await gotoApp(page, { ws: false });
  await expect(page.getByTestId('legacy')).toBeVisible();
  await expect(page.getByTestId('ws')).toBeHidden();
});
test('toast and confirm work', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.evaluate(() => WS.toast('Xin chào'));
  await expect(page.getByTestId('toast')).toContainText('Xin chào');
  await page.evaluate(() => { WS.confirm({ title: 'Xoá?', message: 'Chắc chưa?' }).then(r => window.__r = r); });
  await page.getByTestId('dialog-confirm').click();
  await expect.poll(() => page.evaluate(() => window.__r)).toBe(true);
});
```

- [ ] **Step 2: Chạy test, kỳ vọng FAIL** (`#ws` chưa có)

Run: `npx playwright test tests/01-shell.spec.mjs`.

- [ ] **Step 3: Bọc legacy**

Mở `index.html`: ngay sau `<body>` thêm `<div id="legacy" data-testid="legacy">`, đóng trước `</body>` (bao toàn bộ `.glow-orb`, `.app`, các overlay, toast-wrap cũ). Không đổi id bên trong.

- [ ] **Step 4: Thêm CSS shell (scoped)**

`<style id="ws-style">` trước `</head>`; viết lại chỉ trong `body.ws-mode` và `#ws`:
- `body.ws-mode { background:#1e1e1e; color:#cccccc; height:100vh; overflow:auto; }`
- `#ws { min-width:1024px; }` (cuộn ngang dưới 1024/zoom)
- `body.ws-mode::after, body.ws-mode .glow-orb { display:none; }`
- `body.ws-mode #legacy { display:none; }`
- `#ws { display:none; height:100vh; grid-template-rows:30px 1fr 22px; grid-template-columns:48px 260px 1fr; }`
- `body.ws-mode #ws { display:grid; }`
- Title bar row span 3, activity bar, sidebar, editor (tabstrip 35px + view), status bar span 3.
- Tokens đặt trên `#ws { --bg:#1e1e1e; ... }` theo spec §7.1.
- Nền tảng typography/màu theo spec §7.2–7.3.

- [ ] **Step 5: Thêm markup shell**

`#ws` (kèm `data-testid="ws"`) gồm: title bar (icon, “TOEIC-2026”, nút `sidebar-toggle`), activity bar 5 nút có `data-testid`, sidebar (header + placeholder), editor (tabstrip với tab “Hôm nay” + nút đóng `aria-label="Đóng tab"`, view `editor` chứa `empty-state`), status bar trái/phải với `status-due`/`status-streak`/`status-sync`. Thêm `#ws-toast` region và `#ws-dialog-root` sau `#ws`.

- [ ] **Step 6: Viết `WS` tối thiểu**

Trong `<script id="ws-app">` sau script READING:
```js
const wsMode = new URLSearchParams(location.search).has('ws');
document.body.classList.toggle('ws-mode', wsMode);
const WS = (() => { ... return { init, toast, confirm, state: {} }; })();
if (wsMode) WS.init();
```
`WS.init()`: gắn sự kiện đóng/mở sidebar (Ctrl+B), render title/sidebar/status placeholder, toast (tạo `[data-testid=toast]`, tự ẩn 4s, `role=status`), dialog (Promise, focus trap, Esc/Enter, `role=dialog aria-modal=true`, testids), set `window.__wsReady = true`. Trong mode legacy, `WS` vẫn tồn tại nhưng `init` không chạy.

- [ ] **Step 7: Chạy test, kỳ vọng PASS**

Run: `npx playwright test tests/01-shell.spec.mjs tests/00-legacy.spec.mjs`.

- [ ] **Step 8: Commit**

`git add index.html tests/01-shell.spec.mjs && git commit -m "feat(ws): add scoped workspace shell behind ?ws=1"`

---

### Task 2: State/router + Today + status bar

**Files:**
- Modify: `index.html`
- Test: `tests/02-today.spec.mjs`

**Interfaces:**
- Produces: `WS.state`, `WS.openTab`, `WS.closeTab`, `WS.activateTab`, `WS.setActivity`, `WS.refresh`; `SRS.getStats`, `SRS.subscribe`.
- Consumes: `WS.toast`, tab keys.

- [ ] **Step 1: Viết test thất bại**

```js
test('today shows SRS stats and status bar', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: {
    'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} },
    'toeic2026.prefs.v1': { newPerDay: 25, examDate: '2026-12-28' }
  }});
  await expect(page.getByTestId('today')).toBeVisible();
  await expect(page.getByTestId('status-due')).toHaveText('1');
  await expect(page.getByTestId('session-count')).toHaveCount(0);
  await expect(page.getByTestId('tab').first()).toHaveAttribute('data-key', 'today');
});
test('close today shows empty state; reload restores tab', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('tab').first().getByRole('button', { name: 'Đóng tab' }).click();
  await expect(page.getByTestId('empty-state')).toBeVisible();
  await page.reload();
  await expect(page.getByTestId('today')).toBeVisible();
});
test('sync indicator shows offline when backend is down', async ({ page }) => {
  await page.route('**/api/health', route => route.fulfill({ status: 503, body: '' }));
  await gotoApp(page, { ws: true });
  await expect(page.getByTestId('status-sync')).toContainText('Offline');
});
```

- [ ] **Step 2: Chạy test, kỳ vọng FAIL**

Run: `npx playwright test tests/02-today.spec.mjs`.

- [ ] **Step 3: Thêm `SRS.getStats` và `SRS.subscribe`**

Copy phép tính từ `refreshDash` hiện tại (lines ~4180–4197): `due`, `newToday`, `doneToday=daily().answered`, `streak`, `learned`, `mastered`, `total=ALL.length`, `unseen`, `pct`, `daysToExam` (từ `prefs.examDate`). `subscribe(fn)` lưu Set, gọi `fn(snapshot())` ngay, trả unsubscribe; thêm `emit()` nội bộ và gọi ở `mergeRemoteState` (sau merge) và `closeSession` (sau khi clear).

- [ ] **Step 4: Viết state/router**

`WS.state` theo Shared Contracts. `openTab` dedupe theo key, push, set active, set activity theo type, persist, `WS.refresh()`. `closeTab` bỏ tab; nếu active thì chọn tab kế bên hoặc `today`/empty. `setActivity` render sidebar tương ứng; activity click mở tab mặc định: `today` → today; `vocab` → tab vocab gần nhất hoặc `vocab:all:0`; `practice`/`exam` chỉ đổi sidebar (không tự mở tab); `settings` → mở/kích hoạt tab settings. `persist()` ghi storage (bỏ tab ephemeral) trong try/catch; lỗi storage → chạy RAM + toast một lần. `load()` đọc, validate, fallback Today nếu hỏng. Gắn `beforeunload`? Không.

- [ ] **Step 5: Render Today + sidebar Hôm nay + status bar**

Today: ngày, số đến hạn/mới/đã trả lời, chuỗi, thanh tiến độ, CTA `today-cta` (`Bắt đầu phiên học`), `today-triage`, bảng “Đề gần đây” (tóm tắt, không link). Sidebar Hôm nay: 3 số + chuỗi + nút bắt đầu. Status bar: `status-due`, `status-streak`, `status-progress` (learned/total), `status-sync`, countdown; `status-due` chỉ chứa số để test ổn định. `status-sync`: gọi `GET /api/health` khi init; ok → “Đã đồng bộ”, lỗi → “Offline · lưu trên máy này”. `SRS.subscribe(() => WS.refresh())`.

- [ ] **Step 6: Chạy test, kỳ vọng PASS**

Run: `npx playwright test tests/02-today.spec.mjs tests/01-shell.spec.mjs`.

- [ ] **Step 7: Commit**

`git add index.html tests/02-today.spec.mjs && git commit -m "feat(ws): tab state router and today view"`

---

### Task 3: SRS session + triage + persistence

**Files:**
- Modify: `index.html`
- Test: `tests/03-session.spec.mjs`

**Interfaces:**
- Produces: `SRS.setHost`, `setToastHandler`, `snapshot`, `exportSession`, `restoreSession`, `startSection`; session/triage views; status bar `status-progress`.
- Consumes: `SRS` session functions hiện có.

- [ ] **Step 1: Viết test thất bại**

```js
const seed = { 'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} }, 'toeic2026.prefs.v1': { newPerDay: 0 } };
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
```

- [ ] **Step 2: Chạy test, kỳ vọng FAIL**

Run: `npx playwright test tests/03-session.spec.mjs`.

- [ ] **Step 3: Thêm bridge SRS**

`setHost(host)`; `openOverlay`/`closeSession` chỉ đụng overlay/body khi host legacy; `toast` gọi handler nếu có. Thêm đủ bridge trong Shared Contracts: `getRecord`, `getWordKey`, `isStarred`, `toggleStar`, `speakWord`, `stopAudio`, `getPrefs`, `setPrefs`, `getExportPayload`, `applyImport`, `clearProgress`, `requestNotify` (Task 9 dùng). `snapshot()` trả item hiện tại + `finished`; `exportSession()`/`restoreSession()` dedupe theo `byKey`; `startSection(section,test)` copy `startCurrentSection` nhưng nhận tham số. `emit()` sau: `launchSession`, `reveal`, `rate` (sau khi xử lý), `triageAnswer` (sau khi tăng idx), `closeSession`, `restoreSession`, `setPrefs`, `toggleStar`, `clearProgress`, `applyImport`, `mergeRemoteState`.

- [ ] **Step 4: Session view**

Khi mở tab `session`: gọi `SRS.startSession()` nếu chưa có phiên (không có từ → toast, đóng tab); render từ snapshot; focus view container (`tabindex="-1"`) để Space/1–4 ăn ngay; Space reveal; 1–4 rate; progress/count; nút phát âm `SRS.speakWord(item, btn)`. Summary dùng snapshot `finished` + `SRS.getStats()`; nút Xong (closeSession + tab today), Học thêm (`startAnother`), Sàng lọc (close session tab, startTriage, open triage). Subscribe cập nhật view/status. Persist `state.session = SRS.exportSession()` mỗi lần emit; khi init, `restoreSession` nếu có và mở tab.

- [ ] **Step 5: Triage view + sidebar Luyện tập**

Tab `triage`: card từ, nút `Biết rồi`/`Chưa biết` (phím 1/2), summary; dùng cùng bridge. Sidebar `practice`: Phiên hôm nay (số đến hạn/mới), Sàng lọc, Quiz, Flashcard; testids `practice-*`.

- [ ] **Step 6: Chạy test, kỳ vọng PASS**

Run: `npx playwright test tests/03-session.spec.mjs tests/02-today.spec.mjs`.

- [ ] **Step 7: Commit**

`git add index.html tests/03-session.spec.mjs && git commit -m "feat(ws): session and triage tabs with reload restore"`

---

### Task 4: Vocabulary explorer + virtual list

**Files:**
- Modify: `index.html`
- Test: `tests/04-vocab.spec.mjs`

**Interfaces:**
- Produces: activity `vocab`; `vocab:*` tabs; `WS.getVocabItems(tabKey)`; `mountVirtualList`; per-tab filter state.
- Consumes: `SRS.isDue/isNew/isStarred/getWordKey`.

- [ ] **Step 1: Viết test thất bại**

```js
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
```

- [ ] **Step 2: Chạy test, kỳ vọng FAIL**

- [ ] **Step 3: Sidebar explorer**

Cây: Listening (10 test, đếm), Reading, Bổ sung (30 chủ đề, đếm), Bộ lọc (Đã đánh dấu/Đến hạn/Chưa học). `aria-expanded`, `role=tree`; click mở tab `vocab:...`; mục active highlight. Testids `tree-test-lc-N`, `tree-test-rc-N`, `tree-topic-N`, `tree-filter-*`.

- [ ] **Step 4: Toolbar + list + virtual scroll**

Toolbar: search, select type (all/v/n/adj/adv/ph), select status (all/starred/due/new), count, nút `Học test này` (chỉ lc/rc/extra) gọi `SRS.startSection(section,test)` + mở tab session. State per tab trong `WS.state.vocab[key]`. `WS.getVocabItems` áp section/test/topic + query (chuẩn hoá bỏ dấu, lowercase, khớp `w` hoặc `m`) + type + status. `mountVirtualList` render ~60–80 hàng (row 28px, overscan 10) bằng top/bottom spacer; cập nhật khi scroll; giữ selection. Row: word, meaning (ellipsis), type, chấm trạng thái (`title` + `aria-label`), nút loa, sao; `role=option`, `aria-selected`; click chọn; ↑/↓; `/` focus search; `S` star; `P` play. Star/audio dùng SRS. Khi đổi filter giữ selection nếu còn, không thì chọn dòng đầu.

- [ ] **Step 5: Chạy test, kỳ vọng PASS**

Run: `npx playwright test tests/04-vocab.spec.mjs tests/03-session.spec.mjs`.

- [ ] **Step 6: Commit**

`git add index.html tests/04-vocab.spec.mjs && git commit -m "feat(ws): vocabulary explorer and virtual list"`

---

### Task 5: Word detail pane

**Files:**
- Modify: `index.html`
- Test: `tests/05-detail.spec.mjs`

**Interfaces:**
- Produces: detail pane trong tab vocab.
- Consumes: `SRS.getRecord`, `getWordKey`, `isStarred`, `toggleStar`, `speakWord`; selection ở Task 4.

- [ ] **Step 1: Viết test thất bại**

```js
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
```

- [ ] **Step 2: Chạy test, kỳ vọng FAIL**

- [ ] **Step 3: Render pane + split**

Tab vocab render 2 pane (55/45): list trái, detail phải; divider 1px. Detail: header 35px `word · Chi tiết` + close; word 24px mono; audio; type tag; meaning 16px; example nếu có; topic; khối SRS (Mới/Đến hạn/Ôn dd/mm/Thuộc, box, lần ôn, ngày đến hạn). Nút Đánh dấu (aria-pressed), Mở phiên học (`SRS.startSession` + open tab; nếu không có từ → toast). Empty pane: “Chọn một từ để xem chi tiết”. Selection cập nhật detail; audio dùng `SRS.speakWord`; star đồng bộ list/detail. Khi `SRS.subscribe` emit, cập nhật trạng thái detail.

- [ ] **Step 4: Chạy test, kỳ vọng PASS**

Run: `npx playwright test tests/05-detail.spec.mjs tests/04-vocab.spec.mjs`.

- [ ] **Step 5: Commit**

`git add index.html tests/05-detail.spec.mjs && git commit -m "feat(ws): word detail pane"`

---

### Task 6: Quiz + Flashcard tabs

**Files:**
- Modify: `index.html`
- Test: `tests/06-practice.spec.mjs`

**Interfaces:**
- Produces: tab `quiz`/`flashcard`; pool = filter của tab vocab đang mở, fallback `ALL.filter(SRS.isDue)`; sidebar count/label.
- Consumes: `WS.getVocabItems`, `SRS.getStats`.

- [ ] **Step 1: Viết test thất bại**

```js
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
```

- [ ] **Step 2: Chạy test, kỳ vọng FAIL**

- [ ] **Step 3: Quiz view**

20 câu (min 4 pool, nếu ít hơn toast); mỗi câu 4 đáp án (3 sai lấy từ pool); click đặt `data-state="correct"|"wrong"` và hiện 900ms; progress; kết quả cuối tab; nút Chơi lại/Đóng. Tab ephemeral.

- [ ] **Step 4: Flashcard view**

30 thẻ (hoặc toàn bộ pool); lật bằng click/Space; nút Khó/Ổn/Dễ; `reviewHard` cho từ khó; kết quả cuối; tab ephemeral.

- [ ] **Step 5: Sidebar Luyện tập hiện nguồn/số từ**

Ví dụ `Quiz · 80 từ của Test 01`; khi không có tab vocab active: `Quiz · 12 từ đến hạn`. Bấm mở tab tương ứng; nếu pool < 4 với quiz → toast. Nếu đang có phiên SRS dở, mở quiz/flashcard hoặc phiên mới → `WS.confirm` bỏ phiên hiện tại; huỷ thì giữ phiên.

- [ ] **Step 6: Chạy test, kỳ vọng PASS**

Run: `npx playwright test tests/06-practice.spec.mjs tests/05-detail.spec.mjs`.

- [ ] **Step 7: Commit**

`git add index.html tests/06-practice.spec.mjs && git commit -m "feat(ws): quiz and flashcard tabs"`

---

### Task 7: Reading — sidebar, ready tab, exam view, timer, persistence

**Files:**
- Modify: `index.html`
- Test: `tests/07-reading.spec.mjs`

**Interfaces:**
- Produces: `ReadingView` controller trong WS script; `ReadingState` trong storage; timer toàn cục; testids reading.
- Consumes: Reading API (Shared Contracts), `WS.confirm`, `WS.toast`.

- [ ] **Step 1: Viết test thất bại**

```js
test('exam opens ready, starts timer, keeps state across reload', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await expect(page.getByTestId('reading-test')).toHaveCount(10);
  await page.getByTestId('reading-test').first().click();
  await expect(page.getByTestId('exam-ready')).toBeVisible();
  await page.getByTestId('exam-start').click();
  await expect(page.getByTestId('exam-timer')).toHaveText(/^7[45]:\d{2}$/);
  await expect(page.getByTestId('exam-page-img')).toHaveAttribute('src', /\/api\/reading\/page\/1\/1/);
  await page.locator('[data-testid="sheet"] [data-q="101"][data-a="A"]').click();
  await expect(page.getByTestId('sheet-answered')).toHaveText('1 / 100');
  await page.reload();
  await expect(page.getByTestId('exam-view')).toBeVisible();
  await expect(page.locator('[data-testid="sheet"] [data-q="101"][data-a="A"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByTestId('exam-timer')).toHaveText(/^7[0-5]:\d{2}$/);
});
test('opening a second exam while active asks', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').nth(0).click();
  await page.getByTestId('exam-start').click();
  await page.getByTestId('reading-test').nth(1).click();
  await expect(page.getByTestId('dialog')).toBeVisible();
  await page.getByTestId('dialog-cancel').click();
  await expect(page.getByTestId('exam-view')).toBeVisible();
});
test('reading shows actionable error when backend is down', async ({ page }) => {
  await page.route('**/api/reading/meta', route => route.fulfill({ status: 503, json: { detail: 'down' } }));
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await expect(page.getByTestId('reading-sidebar')).toContainText('run-server.bat');
});
```

- [ ] **Step 2: Chạy test, kỳ vọng FAIL**

- [ ] **Step 3: Controller + sidebar + ready**

`ReadingView` giữ `meta`/`attempts` (memo), `state.reading`; load meta/attempts khi mở activity. Sidebar: 10 test + best score; Lịch sử tóm tắt; lỗi meta → sidebar hiện “Chạy run-server.bat để mở phần thi” + nút thử lại. Click test: nếu có đề active khác → `WS.confirm`; nếu không → tab `exam:<id>` status ready. Ready view: Test NN, 100 câu, Part 5–7, 75 phút, nút `exam-start`; bấm mới set `startedAt`, status active, page 1, zoom 1.

- [ ] **Step 4: Exam view**

Toolbar: title, timer (`exam-timer`), Nộp bài (`exam-submit`); split 60/40. Trái: `img` + prev/next + page label + zoom −/+; preload trang kế; lỗi ảnh actionable. Phải: `sheet` với 3 Part, mỗi câu một hàng A–D (`data-q`, `data-a`, `aria-pressed`); `sheet-answered`. Click A–D chọn/bỏ chọn. Timer global 1s: tính `remaining = limit - floor((now - startedAt)/1000)`, cập nhật tab/status (`status-exam`), warn ≤300s; đạt 0 → chuyển Task 8 (tạm toast). Persist state mỗi thay đổi; khôi phục từ storage; nếu `status:'active'` và hết giờ → gọi submit (Task 8).

- [ ] **Step 5: Chạy test, kỳ vọng PASS**

Run: `npx playwright test tests/07-reading.spec.mjs`.

- [ ] **Step 6: Commit**

`git add index.html tests/07-reading.spec.mjs && git commit -m "feat(ws): reading ready state and exam split view"`

---

### Task 8: Reading — submit, result, review, timeout

**Files:**
- Modify: `index.html`
- Test: `tests/08-result.spec.mjs`

**Interfaces:**
- Produces: `submitReading(auto)`, result/review tabs, timeout background policy, error lock/retry.
- Consumes: Task 7 controller, `mockReading` submit.

- [ ] **Step 1: Viết test thất bại**

```js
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
  await expect(page.locator('[data-testid="review-view"] .ws-ans-opt.on').count()).toBeGreaterThan(0);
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
```

- [ ] **Step 2: Chạy test, kỳ vọng FAIL**

- [ ] **Step 3: Submit + result**

`submitReading(auto)`: nếu không auto và `answered<100` → `WS.confirm` với số trống; gọi POST `{test,answers,duration_sec}`; thành công: giữ `{answers,testId,result}` trong bộ nhớ (cho review), tạo tab `result:<attempt_id>` (ephemeral), đóng tab exam, xoá `state.reading` khỏi storage; nộp tay → kích hoạt tab kết quả, nộp tự động (timeout) → không kích hoạt; result: điểm lớn, part grid, wrong list, duration, `result-review`; `startedAt` dùng duration thực.

- [ ] **Step 4: Review + timeout + lỗi**

`review:<testId>`: viewer + sheet đã chọn (answers lấy từ result object trong bộ nhớ), mỗi đáp án đã chọn có class `ws-ans-opt on`, `disabled`, không timer, không submit. Timeout: gọi submit(auto) ở nền; không đổi activeKey; toast `Hết giờ · đã nộp · X điểm` + action Xem kết quả; nếu lỗi: giữ `state.reading` với `status:'active'` nhưng `locked:true`, tab hiện `Hết giờ · chưa nộp được` + `Thử nộp lại`, khoá đáp án; toast lỗi. Nộp tay lỗi: giữ active, mở khoá, cho thử lại.

- [ ] **Step 5: Chạy test, kỳ vọng PASS**

Run: `npx playwright test tests/08-result.spec.mjs tests/07-reading.spec.mjs`.

- [ ] **Step 6: Commit**

`git add index.html tests/08-result.spec.mjs && git commit -m "feat(ws): reading submit, result, review and timeout"`

---

### Task 9: Settings tab + reminder + data

**Files:**
- Modify: `index.html`
- Test: `tests/09-settings.spec.mjs`

**Interfaces:**
- Produces: tab `settings`; settings view.
- Consumes: `SRS.getPrefs/setPrefs/getExportPayload/applyImport/clearProgress/requestNotify` (Task 3 bridge).

- [ ] **Step 1: Viết test thất bại**

```js
test('settings save immediately and persist', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-settings').click();
  await expect(page.getByTestId('settings-view')).toBeVisible();
  await page.getByTestId('set-exam').fill('2026-12-31');
  await page.getByTestId('set-exam').dispatchEvent('change');
  await expect(page.getByTestId('toast').filter({ hasText: 'Đã lưu' })).toHaveCount(1);
  await page.reload();
  await page.getByTestId('activity-settings').click();
  await expect(page.getByTestId('set-exam')).toHaveValue('2026-12-31');
});
test('export triggers download; reset confirms and clears stats', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: { 'toeic2026.srs.v1': { v:1, words:{ 'lc-1-0': dueRecord() }, meta:{} } }});
  await page.getByTestId('activity-settings').click();
  const dl = page.waitForEvent('download');
  await page.getByTestId('set-export').click();
  expect((await dl).suggestedFilename()).toMatch(/^toeic-progress-/);
  await page.getByTestId('set-reset').click();
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('status-due')).toHaveText('0');
});
```

- [ ] **Step 2: Chạy test, kỳ vọng FAIL**

- [ ] **Step 3: Settings view**

Nhóm Kỳ thi (date), Phiên học (new/day select 10–40, order mix/extra/core), Nhắc học (checkbox + time + trạng thái quyền), Dữ liệu (sync status, export/import/reset). Control 28px, hàng label trái/control phải. Áp dụng ngay khi change: `SRS.setPrefs(patch)`, toast “Đã lưu” (hoặc status flash), `WS.refresh()`. Reminder bật → `SRS.requestNotify()`. Import dùng input file ẩn; đọc JSON, `WS.confirm`, `SRS.applyImport`. Reset → confirm → `SRS.clearProgress`. Export → tải JSON từ `getExportPayload`.

- [ ] **Step 4: Chạy test, kỳ vọng PASS**

Run: `npx playwright test tests/09-settings.spec.mjs tests/08-result.spec.mjs`.

- [ ] **Step 5: Commit**

`git add index.html tests/09-settings.spec.mjs && git commit -m "feat(ws): settings tab"`

---

### Task 10: Palette + keyboard + tab behavior + restore

**Files:**
- Modify: `index.html`
- Test: `tests/10-palette.spec.mjs`

**Interfaces:**
- Produces: palette Ctrl+P; keyboard map; confirm-close for session/exam; full restore/fallback.
- Consumes: all views.

- [ ] **Step 1: Viết test thất bại**

```js
test('palette opens a word and selects it', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.keyboard.press('Control+p');
  await expect(page.getByTestId('palette')).toBeVisible();
  await page.getByTestId('palette-input').fill('beverage');
  await page.getByTestId('palette-item').first().click();
  await expect(page.getByTestId('detail-word')).toHaveText('beverage');
  await expect(page.locator('[data-testid="tab"][data-key="vocab:lc:1"]')).toBeVisible();
});
test('palette ignores Vietnamese diacritics', async ({ page }) => {
  await gotoApp(page, { ws: true });
  await page.keyboard.press('Control+p');
  await page.getByTestId('palette-input').fill('co san');
  await expect(page.getByTestId('palette-item').first()).toBeVisible();
});
test('invalid saved state falls back to today', async ({ page }) => {
  await gotoApp(page, { ws: true, seed: { 'toeic2026.ws.v1': { v:1, activity:'zzz', tabs:[], activeKey:'nope', vocab:{}, sidebarCollapsed:false } } });
  await expect(page.getByTestId('today')).toBeVisible();
});
test('closing an active exam tab asks to confirm', async ({ page }) => {
  await mockReading(page);
  await gotoApp(page, { ws: true });
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').first().click();
  await page.getByTestId('exam-start').click();
  await page.locator('[data-testid="tab"][data-key="exam:1"]').getByRole('button', { name: 'Đóng tab' }).click();
  await expect(page.getByTestId('dialog')).toBeVisible();
  await page.getByTestId('dialog-cancel').click();
  await expect(page.getByTestId('exam-view')).toBeVisible();
});
```

- [ ] **Step 2: Chạy test, kỳ vọng FAIL**

- [ ] **Step 3: Palette**

Overlay 560px, input, list ≤8; nguồn: từ (word/meaning, chuẩn hoá bỏ dấu), 10 đề, actions (Bắt đầu phiên/Sàng lọc/Quiz/Flashcard/Hôm nay/Từ vựng/Đề thi/Cài đặt), tab đang mở; fuzzy; ↑/↓/Enter/Esc; click. Chọn từ → xác định section/test; mở/kích hoạt tab `vocab:...`, reset filter nếu từ bị ẩn, set selectedKey, cuộn tới, focus detail.

- [ ] **Step 4: Keyboard + tab close**

Ctrl+B sidebar; `/` focus search; `Space`/1–4 session; `←/→` page khi exam active; `S`/`P` khi list focused; Esc đóng palette/dialog. Đóng tab session/exam đang dở → `WS.confirm`; kết quả/review/quiz/flashcard/settings đóng tự do. Tab strip scroll ngang.

- [ ] **Step 5: Restore + fallback**

Load storage: validate; bỏ tab ephemeral; nếu activeKey không còn → tab cuối hoặc Today; khôi phục per-tab vocab filters + selection; session restore (Task 3); reading restore (Task 7). Storage hỏng → Today, không throw.

- [ ] **Step 6: Chạy test, kỳ vọng PASS**

Run: `npx playwright test tests/10-palette.spec.mjs tests/03-session.spec.mjs tests/07-reading.spec.mjs`.

- [ ] **Step 7: Commit**

`git add index.html tests/10-palette.spec.mjs && git commit -m "feat(ws): command palette, keyboard and restore"`

---

### Task 11: Accessibility + polish

**Files:**
- Modify: `index.html`
- Test: `tests/11-a11y.spec.mjs`

**Interfaces:**
- Produces: ARIA roles, focus trap, live regions, reduced motion, <1024 banner, empty/error/loading states.
- Consumes: all.

- [ ] **Step 1: Viết test thất bại**

```js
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
```

- [ ] **Step 2: Chạy test, kỳ vọng FAIL**

- [ ] **Step 3: ARIA + focus**

`tablist/tab/tabpanel`; `tree/treeitem` + `aria-expanded`; list `role=listbox` + `option`; dialog/palette focus trap + trả focus; `aria-live` cho đồng hồ (mỗi phút), số câu, toast; icon `aria-label`; star/answer `aria-pressed`.

- [ ] **Step 4: Visual/behavior polish**

Banner <1024 (dismissible, không chặn); reduced motion; empty list (xoá lọc), editor trống (Ctrl+P), reading errors, loading rows, toast/dialog styles; contrast check token; row hover/selected; focus-visible.

- [ ] **Step 5: Chạy test, kỳ vọng PASS**

Run: `npx playwright test tests/11-a11y.spec.mjs`.

- [ ] **Step 6: Commit**

`git add index.html tests/11-a11y.spec.mjs && git commit -m "feat(ws): accessibility and responsive guard"`

---

### Task 12: Default to workspace, remove legacy UI

**Files:**
- Modify: `index.html`
- Test: thay `tests/00-legacy.spec.mjs` bằng `tests/12-default.spec.mjs`; cập nhật helpers nếu cần.

**Interfaces:**
- Produces: workspace mặc định (không cần query); `#legacy` biến mất; legacy READING module biến mất.
- Consumes: full workspace.

- [ ] **Step 1: Viết test thất bại (default mode)**

```js
test('workspace is the default; legacy is gone', async ({ page }) => {
  await gotoApp(page, { ws: false });
  await page.waitForFunction(() => window.__wsReady === true);
  await expect(page.getByTestId('ws')).toBeVisible();
  await expect(page.getByTestId('today')).toBeVisible();
  expect(await page.locator('#legacy').count()).toBe(0);
});
```

- [ ] **Step 2: Chạy test, kỳ vọng FAIL**

- [ ] **Step 3: Guard legacy DOM trước khi xoá**

Trong SRS, thêm `if (host === 'workspace') return;` ở đầu `renderCard`, `refreshDash`, `renderSummary`, `renderTriageSummary`, `openOverlay`, `openSettings`, `saveSettings`, `paintStates`. Gọi `SRS.setHost('workspace')` trong `WS.init()`. Xoá `?ws=1` gate: luôn bật `body.ws-mode`.

- [ ] **Step 4: Xoá legacy**

- Xoá wrapper `#legacy` và toàn bộ markup cũ (header/hero, dash, reading-hub, stats, section toggle, controls, test tabs, table, study overlay, settings overlay, reading overlay).
- Xoá `<script>` READING cũ và mọi listener top-level gắn vào id cũ (`#search`, `#quiz-overlay`, `#flash-overlay`, `#reading-*`).
- Xoá CSS giấy cũ + các block `.ws-*` không dùng; giữ reset/base.
- Xoá `#ws-toast`/dialog cũ nếu trùng; giữ một bộ.

- [ ] **Step 5: Chạy full suite (trừ legacy test đã xoá), kỳ vọng PASS**

Xoá `tests/00-legacy.spec.mjs` và test “default still shows legacy” trong `tests/01-shell.spec.mjs`; thay bằng test default workspace ở Step 1 (file `tests/12-default.spec.mjs`). Các test còn dùng `?ws=1` vẫn chạy được (query bị bỏ qua).
Run: `npx playwright test`.

- [ ] **Step 6: Commit**

`git add index.html tests && git commit -m "feat: make workspace the default and remove legacy UI"`

---

### Task 13: Dead code cleanup + docs + final QA

**Files:**
- Modify: `index.html`, `docs/UI-UX-RULES.md`, `README.md`
- Test: full suite + `verify_backend.py`

**Interfaces:**
- Produces: docs khớp giao diện; không còn hàm/DOM chết; app chạy `file://` và server.

- [ ] **Step 1: Dọn JS chết**

Xoá các hàm/khối chỉ phục vụ legacy (grep từng tên trước khi xoá):
`render`, `renderPager`, `buildTabs`, `setSection`, `setType`, `setTest`, `updateCorpusCounts` (nếu không dùng), `updateTitle`, `toggleStar` (bản cũ), `getPool/getFiltered` (nếu không dùng), `startQuiz/showQ/answer/showResult/closeQuiz/Q`, `startFlashcard/showFlash/showFlashResult/flipCard/flashMark/reviewHard/closeFlash/FC`, `startCurrentSection`, `speakCurrent`, `openSettings/closeSettings/saveSettings`, `exportProgress/importProgress` (bản cũ), `onKey` cũ, `paintStates`.
Giữ: data arrays, `TYPE_LABELS`, `playPron/stopPron`, `esc`, `shuffle`, `state.starred` (SRS dùng), `BACKEND_BASE`, toàn bộ logic SRS thuần, bridge; xoá các field khác của `state` cũ. Sau mỗi lần xoá, chạy `npx playwright test`; nếu fail, khôi phục hàm đó.

- [ ] **Step 2: Viết lại `docs/UI-UX-RULES.md`**

Hướng “Workspace / VS Code Dark+”: token §7.1, font §7.2, spacing/radius §7.3, quy tắc shell/tab/split/status bar, density, a11y (gồm ngoại lệ zoom 1.4.10), microcopy, cấm AI-SaaS (gradient/glow/blur/emoji/card lớn), desktop-only. Bỏ toàn bộ nội dung giấy thi cũ.

- [ ] **Step 3: Cập nhật `README.md`**

Mô tả workspace, palette, tab, split, reload restore, desktop-only; giữ hướng dẫn `index.html` offline + `run-server.bat`; bỏ mô tả “giấy thi”.

- [ ] **Step 4: Chạy full test + backend verify**

Run: `npx playwright test` → all pass.
Nếu đang có server thủ công ở cổng 8123, tắt trước. Rồi chạy `python verify_backend.py` → pass (script cần cổng trống).

- [ ] **Step 5: QA thủ công theo spec §17**

Mở `http://127.0.0.1:8123` ở 1024×700, 1280×800, 1440×900, 1920×1080; kiểm tra: palette, session, reading (start/đổi tab/nộp/kết quả/review/timeout), settings export/import/reset, audio, offline (`file://`), zoom 200%, reduced motion, focus/contrast. Ghi lại ảnh chụp nếu cần.

- [ ] **Step 6: Commit**

`git add index.html docs/UI-UX-RULES.md README.md tests && git commit -m "docs: workspace design rules and final QA"`

---

## Self-Review Checklist (chạy trước khi handoff)

- [ ] Spec §1–§20 đều có task tương ứng hoặc nằm trong Global Constraints (shell, today, vocab, detail, practice, reading, settings, palette, a11y, docs).
- [ ] Test ID của các luồng chính (shell, today, session, vocab, reading, palette, dialog) được dùng trong test; test ID phụ dùng trong QA thủ công.
- [ ] Không task nào yêu cầu thay đổi `server.py` hoặc thêm API.
- [ ] Reload, timer, close-confirm, offline, virtual list, palette, a11y đều có test ở task sở hữu.
- [ ] `npm test` không ghi vào `data/toeic.db` (mock state + submit).
- [ ] Kế hoạch không chép implementation; test chỉ nêu tên/assert, code snippet chỉ để chốt hành vi.
