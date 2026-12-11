import { test, expect } from '@playwright/test';

const RECORD = {
  status: 'draft',
  answer: 'A',
  question: { page: 1, quote: 'The company ------- a new policy last week.' },
  evidence: [],
  why_correct: 'Câu cần thì quá khứ đơn.',
  why_wrong: { B: 'Sai thì.', C: 'Sai dạng.', D: 'Sai nghĩa.' },
  translation: { question: 'Công ty đã thực hiện chính sách mới.', evidence: 'Công ty đã thực hiện chính sách mới.' },
  grammar: [{ point: 'Thì quá khứ đơn', note: 'last week' }],
  vocab: [],
};

test('review page loads, saves draft, shows validation errors', async ({ page }) => {
  let putBody = null;
  await page.route('**/api/explanations/review/summary**', route => route.fulfill({
    status: 200, contentType: 'application/json',
    body: JSON.stringify({
      test: 1,
      counts: { total: 1, draft: 1, approved: 0, rejected: 0, errors: 1, warnings: 0 },
      questions: [{ q: 101, status: 'draft', errors: 1, warnings: 0 }],
    }),
  }));
  await page.route('**/api/explanations/review/1/101', route => {
    if (route.request().method() === 'PUT') {
      putBody = route.request().postDataJSON();
      const status = putBody.status;
      if (status === 'approved') {
        return route.fulfill({
          status: 422, contentType: 'application/json',
          body: JSON.stringify({
            saved: true, status: 'draft', record: { ...RECORD, ...putBody, status: 'draft' },
            issues: [{ q: '101', level: 'error', field: 'question.quote', message: 'Quote not found' }],
          }),
        });
      }
      return route.fulfill({
        status: 200, contentType: 'application/json',
        body: JSON.stringify({ record: { ...RECORD, ...putBody }, issues: [] }),
      });
    }
    return route.fulfill({
      status: 200, contentType: 'application/json',
      body: JSON.stringify({
        test: 1, q: 101, record: RECORD,
        issues: [{ q: '101', level: 'error', field: 'question.quote', message: 'Quote not found' }],
      }),
    });
  });
  await page.route('**/api/reading/page/**', route => route.fulfill({
    status: 200, contentType: 'image/png',
    body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'),
  }));

  await page.goto('/review?test=1');
  await expect(page.getByTestId('review-app')).toBeVisible();
  await page.getByTestId('review-q-101').click();
  await expect(page.getByTestId('review-quote')).toContainText('new policy');
  await expect(page.getByTestId('review-image')).toBeVisible();
  await page.getByTestId('review-why-correct').fill('Câu cần thì quá khứ đơn.');
  await page.getByTestId('review-save').click();
  await expect.poll(() => putBody && putBody.status).toBe('draft');
  await expect(page.getByTestId('review-status')).toContainText('Nháp');
  await page.getByTestId('review-approve').click();
  await expect(page.getByTestId('review-banner')).toContainText('Quote not found');
  await expect(page.getByTestId('review-status')).toContainText('Nháp');
});
