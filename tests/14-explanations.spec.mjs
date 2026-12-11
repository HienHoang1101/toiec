import { test, expect } from '@playwright/test';
import { gotoApp, mockReading } from './helpers.mjs';

const EXPLAIN = {
  '101': {
    answer: 'A',
    question: { page: 1, quote: 'The company ------- a new policy last week.' },
    evidence: [],
    why_correct: 'Câu cần thì quá khứ đơn vì có last week.',
    why_wrong: { B: 'Sai thì.', C: 'Sai dạng.', D: 'Sai nghĩa.' },
    translation: { question: 'Công ty đã thực hiện chính sách mới.', evidence: 'Công ty đã thực hiện chính sách mới.' },
    grammar: [{ point: 'Thì quá khứ đơn', note: 'last week' }],
    vocab: [],
  },
};

async function submitWrong(page) {
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').first().click();
  await page.getByTestId('exam-start').click();
  await page.locator('[data-testid="sheet"] [data-q="101"][data-a="B"]').click();
  await page.getByTestId('exam-submit').click();
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('result')).toBeVisible();
}

test('result shows approved explanation for a wrong answer', async ({ page }) => {
  await mockReading(page, { explanations: EXPLAIN });
  await gotoApp(page, { ws: true });
  await submitWrong(page);
  const btn = page.locator('[data-testid="result-explain"][data-q="101"]');
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
  await btn.click();
  await expect(btn).toHaveAttribute('aria-expanded', 'true');
  const body = page.locator('[data-testid="result-explain-body"][data-explain-for="101"]');
  await expect(body).toBeVisible();
  await expect(body).toContainText('Vì sao đúng');
  await expect(body).toContainText('last week');
  // The original question and the correct answer must be visible without
  // switching to the review tab, and the Part 5/6 translation must appear once.
  await expect(body).toContainText('The company ------- a new policy last week.');
  await expect(body).toContainText('Đáp án A');
  await expect(body.locator('p', { hasText: 'Công ty đã thực hiện chính sách mới.' })).toHaveCount(1);
  await btn.click();
  await expect(body).toBeHidden();
});

test('missing explanation shows a muted message', async ({ page }) => {
  await mockReading(page, { explanations: {} });
  await gotoApp(page, { ws: true });
  await submitWrong(page);
  await page.locator('[data-testid="result-explain"][data-q="101"]').click();
  await expect(page.locator('[data-explain-for="101"]')).toContainText('Chưa có giải thích');
});

test('missing explanation file shows the test-level message', async ({ page }) => {
  await mockReading(page, { explanationsMissing: true });
  await gotoApp(page, { ws: true });
  await submitWrong(page);
  await page.locator('[data-testid="result-explain"][data-q="101"]').click();
  await expect(page.locator('[data-explain-for="101"]')).toContainText('Chưa có giải thích cho đề này');
});

test('explanation fetch failure leaves the result usable', async ({ page }) => {
  await mockReading(page, { explanationsError: true });
  await gotoApp(page, { ws: true });
  await submitWrong(page);
  await page.locator('[data-testid="result-explain"][data-q="101"]').click();
  await expect(page.locator('[data-explain-for="101"]')).toContainText('Không tải được');
  await expect(page.getByTestId('result-score')).toContainText('85');
});

test('review sheet opens the explanation drawer and jumps to the evidence page', async ({ page }) => {
  await mockReading(page, {
    explanations: {
      '101': {
        ...EXPLAIN['101'],
        evidence: [{ page: 2, quote: 'The company implemented a new policy last week.' }],
      },
    },
  });
  await gotoApp(page, { ws: true });
  await submitWrong(page);
  await page.getByTestId('result-review').click();
  await page.getByTestId('review-q-101').click();
  const drawer = page.getByTestId('review-explain');
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText('Câu 101');
  await expect(drawer).toContainText('The company implemented');
  await page.getByTestId('review-explain-page').click();
  await expect(page.getByTestId('exam-page-label')).toHaveText('Trang 2 / 28');
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(page.getByTestId('review-q-101')).toBeFocused();
});

test('review drawer settles a fetch that started on the result tab', async ({ page }) => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await mockReading(page, { explanations: EXPLAIN });
  // The result tab starts the fetch right after submit; hold it until the
  // drawer has joined so the regression is deterministic.
  await page.route('**/api/explanations/**', async route => {
    await gate;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ test: 1, questions: EXPLAIN }),
    });
  });
  await gotoApp(page, { ws: true });
  await submitWrong(page);
  await page.locator('[data-testid="result-explain"][data-q="101"]').click();
  await expect(page.locator('[data-explain-for="101"]')).toContainText('Đang tải giải thích');
  await page.getByTestId('result-review').click();
  await page.getByTestId('review-q-101').click();
  const drawer = page.getByTestId('review-explain');
  await expect(drawer).toContainText('Đang tải giải thích');
  release();
  await expect(drawer).toContainText('Vì sao đúng');
  await expect(drawer).toContainText('last week');
});

test('review drawer does not reopen with the previous attempt after a retake', async ({ page }) => {
  let submits = 0;
  await mockReading(page, { explanations: EXPLAIN });
  // Each submit gets a distinct attempt id, like the real server.
  await page.route('**/api/reading/submit', route => {
    submits += 1;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        attempt_id: submits,
        test: 1,
        score: 85,
        total: 100,
        percent: 85,
        wrong: [{ q: 101, your: 'B', correct: 'A' }],
        unanswered: [],
        duration_sec: 120,
      }),
    });
  });
  await gotoApp(page, { ws: true });
  await submitWrong(page);
  await page.getByTestId('result-review').click();
  await page.getByTestId('review-q-101').click();
  await expect(page.getByTestId('review-explain')).toContainText('Vì sao đúng');
  // Retake the same test: the old review tab stays, but its drawer state must
  // not follow the new attempt.
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').first().click();
  await page.getByTestId('exam-start').click();
  await page.locator('[data-testid="sheet"] [data-q="101"][data-a="B"]').click();
  await page.getByTestId('exam-submit').click();
  await page.getByTestId('dialog-confirm').click();
  await expect(page.getByTestId('result')).toBeVisible();
  await page.getByTestId('result-review').click();
  await expect(page.getByTestId('review-view')).toBeVisible();
  await expect(page.getByTestId('review-explain')).toBeHidden();
});

test('retake never reuses the previous attempt explanation', async ({ page }) => {
  let submits = 0;
  await mockReading(page, { explanations: EXPLAIN });
  // Each submit gets a distinct attempt id, like the real server.
  await page.route('**/api/reading/submit', route => {
    submits += 1;
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        ok: true,
        attempt_id: submits,
        test: 1,
        score: 85,
        total: 100,
        percent: 85,
        wrong: [{ q: 101, your: 'B', correct: 'A' }],
        unanswered: [],
        duration_sec: 120,
      }),
    });
  });
  // Attempt 1 has an approved explanation for q101; the retake has none.
  await page.route('**/api/explanations/**', route => {
    const attempt = Number(new URL(route.request().url()).searchParams.get('attempt_id'));
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ test: 1, questions: attempt === 1 ? EXPLAIN : {} }),
    });
  });
  await gotoApp(page, { ws: true });
  await submitWrong(page);
  const firstBody = page.locator('[data-testid="result-explain-body"][data-explain-for="101"]');
  await page.locator('[data-testid="result-explain"][data-q="101"]').click();
  await expect(firstBody).toContainText('Vì sao đúng');
  await expect(firstBody).toContainText('last week');

  // Retake the same test: attempt 2 has no approved explanation for q101.
  await page.getByTestId('activity-exam').click();
  await page.getByTestId('reading-test').first().click();
  await page.getByTestId('exam-start').click();
  await page.locator('[data-testid="sheet"] [data-q="101"][data-a="B"]').click();
  await page.getByTestId('exam-submit').click();
  await page.getByTestId('dialog-confirm').click();
  await expect.poll(() => submits).toBe(2);
  await expect(page.getByTestId('result')).toBeVisible();

  const btn = page.locator('[data-testid="result-explain"][data-q="101"]');
  // A retake starts collapsed: the open row from attempt 1 is not inherited.
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
  await btn.click();
  const body = page.locator('[data-testid="result-explain-body"][data-explain-for="101"]');
  await expect(body).toContainText('Chưa có giải thích cho câu này.');
  await expect(body).not.toContainText('Câu cần thì quá khứ đơn');

  // The review drawer follows the new attempt, not the old approved record.
  await page.getByTestId('result-review').click();
  await page.getByTestId('review-q-101').click();
  const drawer = page.getByTestId('review-explain');
  await expect(drawer).toBeVisible();
  await expect(drawer).toContainText('Chưa có giải thích cho câu này.');
  await expect(drawer).not.toContainText('Câu cần thì quá khứ đơn');
});
