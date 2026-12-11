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
