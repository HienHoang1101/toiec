// Shared E2E helpers for the workspace redesign specs.
//
// The app stores all progress client-side; `/api/state` is mocked so tests never
// read or write `data/toeic.db`. Reading endpoints are mocked by `mockReading`.

export const SRS_KEY = 'toeic2026.srs.v1';
export const PREFS_KEY = 'toeic2026.prefs.v1';
export const WS_KEY = 'toeic2026.ws.v1';

/** 1x1 transparent PNG. */
const PNG_1PX =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

/**
 * Intercept `/api/state` for both GET (empty state) and PUT (204), so specs
 * never touch the SQLite database.
 */
export async function stubBackend(page) {
  await page.route('**/api/state', async (route) => {
    const method = route.request().method();
    if (method === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ state: null, updated_at: null }),
      });
      return;
    }
    if (method === 'PUT') {
      await route.fulfill({ status: 204, body: '' });
      return;
    }
    await route.continue();
  });
}

/**
 * Open the workspace app, optionally seeding localStorage before it boots.
 *
 * The workspace has been the only UI since Task 12, so the `__wsReady` wait is
 * always applied. `ws` is kept for URL compatibility: `?ws=1` still opens the
 * workspace (the query flag is harmless).
 *
 * `seed` is a map of localStorage key -> JSON-serialisable value (strings are
 * stored as-is). Use `seedSrs()` for the SRS record.
 */
export async function gotoApp(page, { ws = false, seed } = {}) {
  await stubBackend(page);
  await page.goto(ws ? '/?ws=1' : '/');
  if (seed) {
    await page.evaluate((entries) => {
      for (const [key, value] of Object.entries(entries)) {
        localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
      }
    }, seed);
    await page.reload();
  }
  await page.waitForFunction(() => window.__wsReady === true);
}

/**
 * Mock the reading exam endpoints: 10 tests, parts p5/p6/p7, 75-minute limit.
 * `submit` shallow-merges over the default submit response. `explanations` is
 * the approved-question map served for the submitted attempt;
 * `explanationsMissing` and `explanationsError` exercise the 404/503 paths.
 */
export async function mockReading(
  page,
  { submit, explanations, explanationsError, explanationsMissing } = {},
) {
  const meta = {
    tests: Array.from({ length: 10 }, (_, i) => ({
      id: i + 1,
      title: `Test ${String(i + 1).padStart(2, '0')}`,
      pages: 28,
      questions: 100,
      first_question: 101,
      last_question: 200,
    })),
    parts: [
      { id: 'p5', name: 'Part 5', from: 101, to: 130 },
      { id: 'p6', name: 'Part 6', from: 131, to: 146 },
      { id: 'p7', name: 'Part 7', from: 147, to: 200 },
    ],
    time_limit_sec: 4500,
    page_width: 1200,
  };

  const submitBody = {
    ok: true,
    attempt_id: 1,
    test: 1,
    score: 85,
    total: 100,
    percent: 85,
    wrong: [{ q: 101, your: 'B', correct: 'A' }],
    unanswered: [],
    correct: {},
    parts: {
      p5: { name: 'Part 5', from: 101, to: 130, score: 25, total: 30 },
      p6: { name: 'Part 6', from: 131, to: 146, score: 15, total: 16 },
      p7: { name: 'Part 7', from: 147, to: 200, score: 45, total: 54 },
    },
    duration_sec: 120,
    created_at: '2026-12-08T10:00:00',
    ...(submit || {}),
  };

  await page.route('**/api/reading/meta', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(meta),
    }),
  );
  await page.route('**/api/reading/attempts**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ attempts: [] }),
    }),
  );
  await page.route('**/api/reading/page/**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'image/png',
      body: Buffer.from(PNG_1PX, 'base64'),
    }),
  );
  await page.route('**/api/reading/submit', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify(submitBody),
    }),
  );
  await page.route('**/api/explanations/**', (route) => {
    if (explanationsMissing) return route.fulfill({ status: 404, json: { detail: 'missing' } });
    if (explanationsError) return route.fulfill({ status: 503, json: { detail: 'down' } });
    if (route.request().method() !== 'GET') return route.fulfill({ status: 405 });
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ test: 1, questions: explanations || {} }),
    });
  });
}

/** A due SRS record for `gotoApp({ seed })`. */
export function dueRecord() {
  return {
    b: 2,
    due: Date.now() - 86400000,
    seen: 3,
    ok: 2,
    bad: 0,
    first: Date.now() - 172800000,
    last: Date.now() - 86400000,
  };
}

/**
 * Build a localStorage seed map for the SRS store.
 * Example: `gotoApp(page, { ws: true, seed: seedSrs({ 'lc-1-0': dueRecord() }) })`.
 */
export function seedSrs(words = {}, meta = {}) {
  return { [SRS_KEY]: { v: 1, words, meta } };
}
