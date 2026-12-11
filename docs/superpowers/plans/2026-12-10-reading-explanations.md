# Lời giải Reading Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thêm lời giải tiếng Việt cho 100 câu Reading đề 01, được AI sinh, máy kiểm bằng trích dẫn/đáp án, người duyệt, và chỉ hiện trong app sau khi đã nộp bài.

**Architecture:** Dữ liệu tĩnh một lần (text layer + explanations JSON) + validator Python + API FastAPI đọc/ghi file + trang duyệt `/review` + tích hợp vanilla JS vào `index.html`. Sinh lời giải là bước build-time; runtime không gọi AI.

**Tech Stack:** Python 3.12, FastAPI, pymupdf, Pillow, unittest (stdlib), HTML/CSS/JS thuần, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-reading-explanations-design.md`

## Global Constraints

- Chỉ dùng dependency đã có trong `requirements.txt`; không thêm thư viện Python/JS mới.
- Không thêm framework frontend; HTML/CSS/JS thuần trong `index.html` và `review.html`.
- Giao diện theo token Dark+ và `docs/UI-UX-RULES.md`; desktop-only; không emoji, gradient, card bo lớn.
- Lời giải tiếng Việt; trích dẫn tiếng Anh nguyên văn. Không bịa câu dẫn chứng.
- Chỉ record `status: "approved"` được API trả cho app; API bắt buộc `attempt_id` hợp lệ.
- Không sửa `data/reading_answers.json`, cách chấm điểm, SRS, schema SQLite.
- Part 5/6 (101–146): `evidence` được rỗng; bắt buộc có `grammar` hoặc `vocab`.
- Part 7 (147–200): `evidence` bắt buộc, 1–3 câu nguyên văn trên đúng trang.
- Text layer v1 không có bbox (không có OCR box); trang duyệt hiện ảnh + trích dẫn, không tô sáng.
- Dữ liệu mới nằm trong `data/reading_text/` và `data/explanations/`, commit như `data/reading_answers.json`.
- Mọi task kết thúc bằng test liên quan xanh và một commit.

## Review Focus

1. **Trích dẫn trải qua hai dòng hoặc dùng `---`/`___` khác nhau** — phải khớp sau chuẩn hoá, không báo lỗi oan. Test ở Task 1.
2. **Câu Part 7 có trang câu hỏi khác trang dẫn chứng** — validator phải cho phép và nút "Trang N" phải nhảy đúng. Test ở Task 1 và Task 6.
3. **Duyệt một record đang approved rồi sửa thành sai** — phải hạ về draft, app ngừng phục vụ, không mất bài sửa. Test ở Task 3.
4. **Fetch lời giải lỗi/backend tắt** — trang Kết quả vẫn hiện điểm, chỉ phần lời giải báo lỗi và có nút thử lại. Test ở Task 5.
5. **`attempt_id` thiếu hoặc của đề khác** — API trả 403, không lộ lời giải. Test ở Task 2.

---

## File Structure

- `verify_explanations.py` — validator, chuẩn hoá trích dẫn, kiểm text layer, CLI.
- `tests/test_verify_explanations.py` — unit test validator (unittest).
- `server.py` — loader, API serve/review, route `/review`.
- `review.html` — trang duyệt nội bộ (độc lập với workspace).
- `tests/15-review-page.spec.mjs` — Playwright cho trang duyệt.
- `index.html` — fetch lời giải, nút Giải thích ở Kết quả, drawer ở Xem lại.
- `tests/helpers.mjs` — mock endpoint lời giải.
- `tests/14-explanations.spec.mjs` — Playwright cho app.
- `data/reading_text/test-01.json` — text 28 trang.
- `data/explanations/test-01.json` — 100 lời giải.
- `verify_backend.py` — check API serve/review.
- `Dockerfile`, `README.md` — copy file mới + hướng dẫn duyệt.

---

### Task 1: Validator + kiểm text layer

**Files:**
- Create: `verify_explanations.py`
- Create: `tests/test_verify_explanations.py`

**Interfaces:**
- Consumes: không.
- Produces:
  - `@dataclass(frozen=True) Issue(q: str, level: str, field: str, message: str)`
  - `normalize_text(s: str) -> str`
  - `page_text(page: dict) -> str`
  - `quote_in_page(page: dict, quote: str) -> bool`
  - `validate_question(q: int, rec: dict, answer_key: dict[str, str], pages: dict[str, dict]) -> list[Issue]`
  - `validate_test(test: int, data: dict, answer_key: dict[str, str], text: dict, questions=None) -> list[Issue]`
  - `validate_text(text: dict, expected_pages: int = 28, questions=range(101, 201)) -> list[Issue]`
  - `main(argv=None) -> int`

- [ ] **Step 1: Write the failing tests**

Create `tests/test_verify_explanations.py`:

```python
import unittest

from verify_explanations import (
    normalize_text, quote_in_page, validate_question, validate_test, validate_text,
)

PAGES = {
    "1": {"width": 1200, "height": 1600, "lines": [
        {"id": "1-1", "text": "The company ------- a new policy last week."},
        {"id": "1-2", "text": "Questions 101-105 refer to the following notice."},
    ]},
    "2": {"width": 1200, "height": 1600, "lines": [
        {"id": "2-1", "text": "The notice informs employees that the parking lot will close for repairs."},
        {"id": "2-2", "text": "147. What is the purpose of the notice?"},
    ]},
}
TEXT = {"test": 1, "pages": PAGES}
KEYS = {"101": "A", "147": "C"}


def rec(q=101, **over):
    base = {
        "status": "draft",
        "answer": "A",
        "ai_answer": "A",
        "question": {"page": 1, "quote": "The company --- a new policy last week."},
        "evidence": [],
        "why_correct": "Câu cần thì quá khứ đơn vì có 'last week'.",
        "why_wrong": {"B": "Sai thì.", "C": "Sai dạng.", "D": "Sai nghĩa."},
        "translation": {
            "question": "Công ty đã thực hiện chính sách mới.",
            "evidence": "Công ty đã thực hiện chính sách mới.",
        },
        "grammar": [{"point": "Thì quá khứ đơn", "note": "last week"}],
        "vocab": [],
    }
    if q == 147:
        base.update({
            "answer": "C", "ai_answer": "C",
            "question": {"page": 2, "quote": "What is the purpose of the notice?"},
            "evidence": [{"page": 2, "quote": "The notice informs employees that the parking lot will close for repairs."}],
            "why_wrong": {"A": "Sai.", "B": "Sai.", "D": "Sai."},
        })
    base.update(over)
    return base


def errors(issues):
    return [i for i in issues if i.level == "error"]


class ValidatorTest(unittest.TestCase):
    def test_blank_markers_normalize(self):
        self.assertEqual(normalize_text("A --- B"), normalize_text("A _____ B"))

    def test_quote_in_page_ignores_case_and_blank_style(self):
        self.assertTrue(quote_in_page(PAGES["1"], "the company _____ a new policy last week."))

    def test_quote_spanning_two_lines_matches(self):
        page = {"lines": [{"text": "The company"}, {"text": "implemented a new policy."}]}
        self.assertTrue(quote_in_page(page, "The company implemented a new policy."))

    def test_part7_question_and_evidence_pages_can_differ(self):
        issues = validate_question(
            147,
            rec(147, evidence=[{"page": 1, "quote": "Questions 101-105 refer to the following notice."}]),
            KEYS, PAGES,
        )
        self.assertEqual(errors(issues), [])

    def test_part5_without_evidence_is_valid(self):
        self.assertEqual(errors(validate_question(101, rec(), KEYS, PAGES)), [])

    def test_part7_without_evidence_is_error(self):
        issues = validate_question(147, rec(147, evidence=[]), KEYS, PAGES)
        self.assertTrue(any(i.field == "evidence" and i.level == "error" for i in issues))

    def test_question_quote_missing_on_page_is_error(self):
        bad = rec(question={"page": 1, "quote": "This sentence is not on the page."})
        self.assertTrue(any(i.field == "question.quote" for i in errors(validate_question(101, bad, KEYS, PAGES))))

    def test_answer_not_in_key_is_error(self):
        bad = rec(answer="B", why_wrong={"A": "Sai.", "C": "Sai.", "D": "Sai."})
        self.assertTrue(any(i.field == "answer" for i in errors(validate_question(101, bad, KEYS, PAGES))))

    def test_ai_answer_mismatch_is_warning_not_error(self):
        issues = validate_question(101, rec(ai_answer="B"), KEYS, PAGES)
        self.assertTrue(any(i.field == "ai_answer" and i.level == "warning" for i in issues))
        self.assertEqual(errors(issues), [])

    def test_missing_question_in_subset_is_error(self):
        data = {"test": 1, "questions": {"101": rec()}}
        issues = validate_test(1, data, KEYS, TEXT, questions=[101, 102])
        self.assertTrue(any(i.q == "102" and i.level == "error" for i in issues))

    def test_text_layer_requires_pages_and_question_numbers(self):
        ok = validate_text(TEXT, expected_pages=2, questions=[101, 147])
        self.assertEqual(errors(ok), [])
        broken = {"test": 1, "pages": {"1": PAGES["1"]}}
        issues = validate_text(broken, expected_pages=2, questions=[101, 147])
        self.assertTrue(any("page 2" in i.message for i in errors(issues)))


if __name__ == "__main__":
    unittest.main()
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `python -m unittest discover -s tests -p "test_verify_explanations.py" -v`
Expected: FAIL / ERROR because `verify_explanations` does not exist.

- [ ] **Step 3: Implement `verify_explanations.py`**

Implement the module with these exact behaviours:

- `normalize_text`: NFC; curly quotes → straight; `–`/`—` → `-`; runs of 2+ `-` or `_` → ` {blank} `; collapse whitespace; lowercase; strip.
- `page_text`: join `line["text"]` with a single space.
- `quote_in_page`: `normalize_text(quote) in normalize_text(page_text(page))`.
- `validate_question`: error for missing/invalid `status`, `answer` not A–D, `answer != answer_key[str(q)]`, bad/missing `question.page`/`question.quote`/quote not found; Part 7 with empty `evidence`; any evidence item with bad page/quote/not found; empty `why_correct`; `why_wrong` keys not exactly the other three letters or empty; missing `translation.question`/`translation.evidence`; both `grammar` and `vocab` empty. Warning for `ai_answer` present and different; `vocab[].word` absent from question quote + evidence when evidence exists; filler openings ("dưới đây", "điều quan trọng là", "trong bài đọc này"); `why_correct` > 3 sentences; each `why_wrong` > 2 sentences; translation identical to the English quote.
- Part helper: 101–130 = 5, 131–146 = 6, 147–200 = 7.
- `validate_test`: check `data["test"]`; require exactly 100 keys 101–200 when `questions is None`; otherwise require the requested keys; run `validate_question` for each.
- `validate_text`: require pages 1..expected_pages; each page has non-empty `lines`, each line non-empty `text`; each requested question number found as a whole token in any page text.
- `main`: argparse `--test N`, `--questions 101-130` (comma/range), `--text-only`, `--json`. Load `data/reading_answers.json`, `data/reading_text/test-XX.json`, `data/explanations/test-XX.json`. Print a table `q | level | field | message` or JSON `{"test": N, "issues": [...]}`. Exit 1 if any error, 0 otherwise. Missing files are errors, not tracebacks.

Placeholders `TODO`, `...`, `(?)`, `lorem` are errors in `why_correct`, `why_wrong`, `translation`, `grammar.note`, `vocab.meaning`; do not scan quotes.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `python -m unittest discover -s tests -p "test_verify_explanations.py" -v`
Expected: PASS.

- [ ] **Step 5: Smoke-test missing data**

Run: `python verify_explanations.py --test 1 --text-only`
Expected: exit 1, message about missing `data/reading_text/test-01.json`, no traceback.

- [ ] **Step 6: Commit**

```bash
git add verify_explanations.py tests/test_verify_explanations.py
git commit -m "feat: validate reading explanations against page text"
```

---

### Task 2: API serve lời giải sau khi nộp

**Files:**
- Modify: `server.py`
- Modify: `verify_backend.py`

**Interfaces:**
- Consumes: `verify_explanations` not needed yet; reads JSON files.
- Produces:
  - `EXPLANATIONS_DIR: Path`, `TEXT_DIR: Path`
  - `load_explanations(test: int) -> dict | None`
  - `load_text_layer(test: int) -> dict | None`
  - `public_explanation(rec: dict) -> dict`
  - `GET /api/explanations/{test}?attempt_id=N` → `{"test": N, "questions": {q: public_record}}`

- [ ] **Step 1: Add failing backend checks**

In `verify_backend.py`, after the attempts-history check, add a temp-fixture block:

```python
import tempfile
from pathlib import Path

with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    (tmp / "explanations").mkdir()
    (tmp / "reading_text").mkdir()
    key = server.ANSWERS["1"]["101"]
    others = [x for x in "ABCD" if x != key]
    approved = {
        "status": "approved", "answer": key, "ai_answer": key,
        "question": {"page": 1, "quote": "The company ------- a new policy last week."},
        "evidence": [],
        "why_correct": "Câu cần thì quá khứ đơn.",
        "why_wrong": {others[0]: "Sai.", others[1]: "Sai.", others[2]: "Sai."},
        "translation": {"question": "Công ty đã thực hiện chính sách mới.", "evidence": "Công ty đã thực hiện chính sách mới."},
        "grammar": [{"point": "Thì quá khứ đơn", "note": "last week"}],
        "vocab": [],
    }
    draft = dict(approved, status="draft")
    (tmp / "explanations" / "test-01.json").write_text(json.dumps({
        "test": 1, "version": 1, "questions": {"101": approved, "102": draft},
    }, ensure_ascii=False), encoding="utf-8")
    (tmp / "reading_text" / "test-01.json").write_text(json.dumps({
        "test": 1, "pages": {"1": {"width": 1200, "height": 1600, "lines": [
            {"id": "1-1", "text": "The company ------- a new policy last week."},
        ]}},
    }, ensure_ascii=False), encoding="utf-8")

    other = client.post("/api/reading/submit", json={"test": 2, "answers": server.ANSWERS["2"], "duration_sec": 10})
    if other.status_code == 200:
        created_ids.append(other.json()["attempt_id"])

    old_exp, old_text = server.EXPLANATIONS_DIR, server.TEXT_DIR
    server.EXPLANATIONS_DIR, server.TEXT_DIR = tmp / "explanations", tmp / "reading_text"
    try:
        r = client.get(f"/api/explanations/1?attempt_id={created_ids[0]}")
        body = r.json()
        check("explanations: approved only", r.status_code == 200 and "101" in body["questions"] and "102" not in body["questions"], str(body))
        r = client.get("/api/explanations/1")
        check("explanations: missing attempt_id -> 403", r.status_code == 403, f"HTTP {r.status_code}")
        r = client.get(f"/api/explanations/1?attempt_id={created_ids[-1]}")
        check("explanations: attempt of another test -> 403", r.status_code == 403, f"HTTP {r.status_code}")
        server.EXPLANATIONS_DIR = tmp / "empty"
        r = client.get(f"/api/explanations/1?attempt_id={created_ids[0]}")
        check("explanations: missing file -> 404", r.status_code == 404, f"HTTP {r.status_code}")
        server.EXPLANATIONS_DIR = tmp / "explanations"
    finally:
        server.EXPLANATIONS_DIR, server.TEXT_DIR = old_exp, old_text
```

Note: `created_ids[0]` must be a test-1 attempt and `created_ids[1]` a test-2 attempt; adjust the earlier fixture creation so both exist, or submit test 2 in this block. Use the existing perfect test-1 attempt for the first; submit a test-2 attempt here and append to `created_ids`.

- [ ] **Step 2: Run the backend checks to verify they fail**

Run: `python verify_backend.py`
Expected: FAIL for the new checks (404 route missing).

- [ ] **Step 3: Implement in `server.py`**

- Add `EXPLANATIONS_DIR = DATA_DIR / "explanations"`, `TEXT_DIR = DATA_DIR / "reading_text"` (no `mkdir`; missing is a valid state).
- `load_explanations(test)` and `load_text_layer(test)` read `test-{test:02d}.json`, return `None` on `FileNotFoundError`, raise on invalid JSON? Return `None` on any `OSError`/`JSONDecodeError` and log a warning.
- `public_explanation(rec)` returns a new dict with only `answer`, `question`, `evidence`, `why_correct`, `why_wrong`, `translation`, `grammar`, `vocab`.
- Route `GET /api/explanations/{test}`:
  - `validate_test(test)` (404 for 1–10).
  - `attempt_id: int | None = None`; if `None` → `HTTPException(403, "Thiếu attempt_id")`.
  - Query `SELECT id, test FROM reading_attempts WHERE id = ?`; missing or `row["test"] != test` → 403.
  - `data = load_explanations(test)`; `None` → 404.
  - Build `questions` from records with `status == "approved"`, applying `public_explanation`.
  - Return `{"test": test, "questions": questions}`.
- Add the route before `/api/state` (any order is fine; it does not conflict with the future review routes because those have extra path segments).

- [ ] **Step 4: Run the backend checks to verify they pass**

Run: `python verify_backend.py`
Expected: all checks PASS, including the four new explanation checks.

- [ ] **Step 5: Commit**

```bash
git add server.py verify_backend.py
git commit -m "feat(api): serve approved reading explanations after submit"
```

---

### Task 3: API duyệt lời giải

**Files:**
- Modify: `server.py`
- Modify: `verify_backend.py`

**Interfaces:**
- Consumes: `verify_explanations.validate_question`, `load_explanations`, `load_text_layer`, `ANSWERS`.
- Produces:
  - `GET /api/explanations/review/summary?test=1` → `{"test":1,"counts":{...},"questions":[{"q":101,"status":"draft","errors":1,"warnings":0}]}`
  - `GET /api/explanations/review/{test}/{q}` → `{"test":1,"q":101,"record":{...},"issues":[...]}`
  - `PUT /api/explanations/review/{test}/{q}` → 200 `{"record":{...},"issues":[...]}` or 422 `{"saved":true,"status":"draft","record":{...},"issues":[...]}`
  - `GET /review` → `review.html`
  - `write_json_atomic(path: Path, data: dict) -> None`
  - `review_merge(rec: dict, payload: dict) -> dict`

- [ ] **Step 1: Add failing review checks**

In `verify_backend.py`, inside the same temp-fixture block after the serve checks:

```python
r = client.get("/api/explanations/review/summary?test=1")
summary = r.json()
check("review summary: counts + list", r.status_code == 200 and summary["counts"]["total"] == 2 and summary["counts"]["approved"] == 1 and len(summary["questions"]) == 2, str(summary))

r = client.get("/api/explanations/review/1/101")
detail = r.json()
check("review detail: record + issues", r.status_code == 200 and detail["record"]["status"] == "approved" and isinstance(detail["issues"], list), str(detail))

bad = dict(approved, status="approved")
bad["question"] = {"page": 1, "quote": "This quote is not on page 1."}
r = client.put("/api/explanations/review/1/101", json=bad)
check("review PUT: invalid approved -> 422 + draft", r.status_code == 422 and r.json()["status"] == "draft", f"HTTP {r.status_code} {r.text}")

r = client.get(f"/api/explanations/1?attempt_id={created_ids[0]}")
check("review PUT: demoted record no longer served", r.status_code == 200 and "101" not in r.json()["questions"], str(r.json()))

fixed = dict(approved, status="draft")
r = client.put("/api/explanations/review/1/101", json=fixed)
check("review PUT: invalid draft saves 200", r.status_code == 200 and r.json()["record"]["status"] == "draft", f"HTTP {r.status_code}")

fixed["question"]["quote"] = "The company ------- a new policy last week."
fixed["status"] = "approved"
r = client.put("/api/explanations/review/1/101", json=fixed)
check("review PUT: valid approved saves 200", r.status_code == 200 and r.json()["record"]["status"] == "approved", f"HTTP {r.status_code}")
```

- [ ] **Step 2: Run the backend checks to verify they fail**

Run: `python verify_backend.py`
Expected: FAIL (review routes missing).

- [ ] **Step 3: Implement in `server.py`**

- Import `verify_explanations as ve`, `JSONResponse`, and `dataclasses.asdict`.
- Serialize issues with `[asdict(i) for i in issues]` in every review response.
- Add `EXPLAIN_LOCK = threading.Lock()`.
- `write_json_atomic(path, data)`: write `path.with_suffix(".tmp")` with `ensure_ascii=False, indent=1`, then `tmp.replace(path)` under `EXPLAIN_LOCK`.
- `review_merge(rec, payload)`: copy `rec`; allow only `status`, `answer`, `question`, `evidence`, `why_correct`, `why_wrong`, `translation`, `grammar`, `vocab`, `notes`; ignore unknown keys; validate `status` in `draft/approved/rejected`.
- `GET /api/explanations/review/summary`:
  - `test: int = 1`; load explanations and text; 404 if either missing.
  - `issues = ve.validate_test(test, data, ANSWERS[str(test)], text)`.
  - Count statuses and issues; return list sorted by q.
- `GET /api/explanations/review/{test}/{q}`:
  - Validate test/q; 404 if file/record missing.
  - `issues = ve.validate_question(q, rec, ANSWERS[str(test)], text["pages"])`.
  - Return record + issues.
- `PUT /api/explanations/review/{test}/{q}`:
  - `payload: dict`; merged = `review_merge`; issues = `ve.validate_question(...)`.
  - If requested status `approved` and any error: set merged["status"] = "draft"; save; return `JSONResponse(422, {"saved": True, "status": "draft", "record": merged, "issues": [...]})`.
  - If approved and no errors: set `merged["review"] = {"by": "local", "at": now_iso()}`; save; 200.
  - If draft/rejected: save; 200.
  - Never write on invalid payload shape (unknown status → 400).
- Add `GET /review` returning `review.html` with `FileResponse`; 404 if missing.
- Route order: define review routes before `GET /api/explanations/{test}` if FastAPI complains, though segments differ.

- [ ] **Step 4: Run the backend checks to verify they pass**

Run: `python verify_backend.py`
Expected: all checks PASS.

- [ ] **Step 5: Commit**

```bash
git add server.py verify_backend.py
git commit -m "feat(api): add explanation review endpoints"
```

---

### Task 4: Trang duyệt `/review`

**Files:**
- Create: `review.html`
- Create: `tests/15-review-page.spec.mjs`

**Interfaces:**
- Consumes: the three review API routes from Task 3.
- Produces: page test IDs `review-app`, `review-list`, `review-q-101`, `review-image`, `review-quote`, `review-why-correct`, `review-save`, `review-approve`, `review-banner`, `review-status`.

- [ ] **Step 1: Write the failing Playwright test**

Create `tests/15-review-page.spec.mjs`:

```js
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
```

- [ ] **Step 2: Run the test to verify it fails**

Restart any running `python server.py` first (Playwright reuses an existing server, and the new
`/review` route is only loaded at startup). Then:

Run: `npx playwright test tests/15-review-page.spec.mjs`
Expected: FAIL with 404 on `/review`.

- [ ] **Step 3: Implement `review.html`**

- Header: `Duyệt lời giải · Reading Test 01`; counts; filter buttons Tất cả / Cần duyệt / Có lỗi / Đã duyệt.
- Left list (`review-list`): 100 rows, each a button `data-testid="review-q-{q}"` with q, status text, error count.
- Right detail: `review-image` (`<img>` at `/api/reading/page/1/{page}`); on image error hide the img,
  show `review-image-error` with a retry button and the `run-server.bat` hint, but keep the form usable; `review-quote`; form fields:
  - answer select; question page number; question quote textarea;
  - `evidence` JSON textarea; `why_correct`; three `why_wrong` textareas; `translation.question`; `translation.evidence`; `grammar` JSON; `vocab` JSON; `notes`.
- Buttons `review-save` (Lưu nháp), `review-approve` (Duyệt), `review-reject` (Từ chối).
- Banner `review-banner`; status `review-status`.
- On load: fetch summary, render list, select the first question with errors (else 101).
- On select: fetch detail, render form, image; show issues.
- On save/approve/reject: PUT with the full editable record and status. On 422, show issues, set status text to "Nháp", keep edits. On 200, update badge.
- Keyboard: Ctrl+S = save draft; ↑/↓ when not in input switches question; Esc focuses the list.
- Dark+ tokens, 13px UI, 11px metadata, no emoji/gradients; monospace for quotes.
- Use `textContent`/`value` (no `innerHTML` with record text) to avoid injection.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx playwright test tests/15-review-page.spec.mjs`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add review.html tests/15-review-page.spec.mjs
git commit -m "feat: add explanation review page"
```

---

### Task 5: Kết quả — nút Giải thích

**Files:**
- Modify: `index.html`
- Modify: `tests/helpers.mjs`
- Create: `tests/14-explanations.spec.mjs`

**Interfaces:**
- Consumes: `GET /api/explanations/{test}?attempt_id=N` from Task 2.
- Produces:
  - `readingExplain: Map<number, {state, data, error, attemptId, promise}>`; `state` is `loading | ready | missing | error`
  - `resultExplainOpen: Set<string>` (key `testId:q`)
  - `readingExplainLoad(testId: number, attemptId: number, force?: boolean) -> Promise`
  - `readingExplainRecord(testId: number, q: string) -> object | null`
  - `readingExplainBodyHtml(rec: object) -> string`
  - test IDs `result-explain` (with `data-q`), `result-explain-body` (with `data-explain-for`).

- [ ] **Step 1: Extend the mock helper and write the failing test**

In `tests/helpers.mjs`, add `explanations`, `explanationsError`, and `explanationsMissing` options to `mockReading`, and a route:

```js
export async function mockReading(page, { submit, explanations, explanationsError } = {}) {
  // ...existing routes...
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
```

Create `tests/14-explanations.spec.mjs`:

```js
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx playwright test tests/14-explanations.spec.mjs`
Expected: FAIL because the result page has no `result-explain` button/body.

- [ ] **Step 3: Implement in `index.html`**

- Add `readingExplain` and `resultExplainOpen` near `readingResults`.
- `readingExplainLoad` fetches `readingApiUrl('/api/explanations/' + testId + '?attempt_id=' + attemptId)` with plain `fetch` (not `readingFetch`) so 404 is distinguishable: 404 → state `missing` with `{test, questions:{}}`; other non-OK → throw; state transitions `loading → ready|missing|error`; on success, if the active tab is a result for this attempt, `refresh()`; return the promise. Avoid duplicate loads unless `force`.
- `readingExplainRecord(testId, q)` returns `data.questions[q]` when ready.
- `readingExplainBodyHtml(rec)` renders sections with `esc`: "Vì sao đúng", "Vì sao sai" (letters sorted A–D), "Dịch" (question + evidence), "Ngữ pháp", "Từ vựng", "Dẫn chứng" only when `rec.evidence.length`.
- Call `readingExplainLoad(snapshot.testId, snapshot.attemptId, true)` in `readingSubmitDone` **after** `readingOpenResult(...)` so the result tab exists and is active for explicit submits.
- In `readingResultShellHtml`, add to each wrong row:
  - a button `data-testid="result-explain" data-ws-action="result-explain" data-q="..." aria-expanded="...">Giải thích</button>`;
  - a sibling `<div data-testid="result-explain-body" data-explain-for="..." hidden>` with: loading text; `missing` → "Chưa có giải thích cho đề này."; error + `result-explain-retry`; no record → "Chưa có giải thích cho câu này."; or `readingExplainBodyHtml(rec)`.
  - open state from `resultExplainOpen.has(testId + ':' + q)`.
- Actions: `result-explain` toggles the Set and updates `hidden`/`aria-expanded` in place; triggers `readingExplainLoad` when opening and data is missing; `result-explain-retry` force-loads and `refresh()`.
- CSS: `.ws-result-wrong-row` gets `flex-wrap: wrap` or the button `margin-left: auto`; `.ws-result-explain` with `padding: 8px 10px; border-top: 1px solid var(--border); background: var(--bg-title);`; `.ws-explain-label` 11px `--muted-strong`; quote uses mono 13px `--text-strong`; no color-only state.

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx playwright test tests/14-explanations.spec.mjs`
Expected: PASS.

- [ ] **Step 5: Run the reading/result suite for regressions**

Run: `npx playwright test tests/07-reading.spec.mjs tests/08-result.spec.mjs`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add index.html tests/helpers.mjs tests/14-explanations.spec.mjs
git commit -m "feat(ws): show explanations on reading results"
```

---

### Task 6: Xem lại — drawer lời giải

**Files:**
- Modify: `index.html`
- Modify: `tests/14-explanations.spec.mjs`

**Interfaces:**
- Consumes: `readingExplainLoad`, `readingExplainRecord`, `readingExplainBodyHtml` from Task 5; `reviewModel`, `reviewPaintPage` existing.
- Produces:
  - `reviewExplain: { testId: number, q: number }`
  - `reviewPickQuestion(q: number) -> void`
  - `paintReviewExplain() -> void`
  - `reviewExplainClose() -> void`
  - test IDs `review-explain`, `review-explain-close`, `review-explain-page`, `review-q-101`.

- [ ] **Step 1: Add the failing test**

Append to `tests/14-explanations.spec.mjs`:

```js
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx playwright test tests/14-explanations.spec.mjs`
Expected: FAIL because `review-q-101`/drawer do not exist.

- [ ] **Step 3: Implement in `index.html`**

- In `readingSheetHtml`, only in `mode === 'review'`, replace the question number span with a button:
  `data-ws-action="review-pick" data-q="{q}" data-testid="review-q-{q}" aria-label="Xem giải thích câu {q}"`; keep `.ws-sheet-no` styling plus button reset (background transparent, border 0, cursor pointer, 28px target).
- In `readingReviewShellHtml`, add after the split:
  `<section class="ws-explain-drawer" data-testid="review-explain" role="region" aria-label="Giải thích câu" hidden></section>`.
- `reviewPickQuestion(q)`:
  - get `reviewModel()`; set `reviewExplain = { testId, q }`;
  - if no data, `readingExplainLoad(testId, snapshot.attemptId).finally(paintReviewExplain)`;
  - `paintReviewExplain()`; focus the drawer heading (tabindex=-1).
- `paintReviewExplain()`:
  - if no `reviewExplain.q` or active review tab mismatch → hide drawer;
  - loading → "Đang tải giải thích…"; `missing` → "Chưa có giải thích cho đề này."; error → message + retry button (`review-explain-retry`); no record → "Chưa có giải thích cho câu này.";
  - else title `Câu {q} · Đáp án {rec.answer} · Bạn chọn {snapshot.answers[q] || '—'}`, body via `readingExplainBodyHtml`;
  - evidence rows get a `review-explain-page` button with `data-page="{page}"` (one per evidence; the first uses the shared testid, or all use `data-testid="review-explain-page"` with `data-page`).
  - show drawer.
- Actions: `review-pick` → `reviewPickQuestion(Number(el.dataset.q))`; `review-explain-close` → close; `review-explain-page` → set `model.view.page = Number(el.dataset.page)`, `reviewPaintPage()`, `paintReviewExplain()`; `review-explain-retry` → force load.
- `reviewExplainClose()`: hide, clear q, focus the last question button.
- In `onDocKeyDown`, after `if (dialogClose) return` (a modal owns the keyboard) and before
  `onReadingKeyDown(e)`, handle Escape when the active tab is review and `reviewExplain.q`: close,
  preventDefault, return.
- CSS: drawer `border-top: 1px solid var(--border); max-height: 45%; overflow: auto; background: var(--bg-sidebar); padding: 10px 12px;`; title 13px 600; sections 13px; quote mono 13px; close button ghost.
- Keep the drawer open when the page changes; repaint after `reviewPaintPage` (call `paintReviewExplain()` at its end, guarded by `reviewExplain.q`).

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx playwright test tests/14-explanations.spec.mjs`
Expected: PASS.

- [ ] **Step 5: Run the full Playwright suite**

Run: `npx playwright test`
Expected: all PASS.

- [ ] **Step 6: Commit**

```bash
git add index.html tests/14-explanations.spec.mjs
git commit -m "feat(ws): show explanations in reading review"
```

---

### Task 7: Text layer đề 01

**Files:**
- Create: `data/reading_text/test-01.json`

**Interfaces:**
- Consumes: `data/page_cache/test-01/01.jpg` … `28.jpg` (already present; if missing, start `python server.py` and fetch `/api/reading/page/1/{n}` for 1..28).
- Produces: the text layer schema from spec §4.2, pages 1–28.

- [ ] **Step 1: Transcribe pages 1–28**

Read each image (`data/page_cache/test-01/NN.jpg`). For each page, produce `lines` in visual order, each `{"id": "<page>-<n>", "text": "<verbatim line>"}`. Keep question numbers and answer choices. Do not add bboxes. Split at visual line breaks; join hyphenated line breaks into the word.

- [ ] **Step 2: Write `data/reading_text/test-01.json`**

```json
{
  "test": 1,
  "pages": {
    "1": { "width": 1200, "height": 1697, "lines": [ { "id": "1-001", "text": "..." } ] }
  }
}
```

Use the actual image height; width is 1200.

- [ ] **Step 3: Validate coverage**

Run: `python verify_explanations.py --test 1 --text-only`
Expected: exit 0; no missing page; each of 101–200 found. Fix transcription and rerun until clean (warnings allowed, errors zero).

- [ ] **Step 4: Commit**

```bash
git add data/reading_text/test-01.json
git commit -m "data: add reading test 01 text layer"
```

---

### Task 8: Lời giải Part 5 (101–130)

**Files:**
- Create: `data/explanations/test-01.json`

**Interfaces:**
- Consumes: text layer (Task 7), `data/reading_answers.json`, spec §4.8.
- Produces: 30 records, `status: "draft"`, keys 101–130.

- [ ] **Step 1: Answer independently, then compare the key**

For each q 101–130: read the page image + text layer and write `ai_answer` and the explanation **before opening** `data/reading_answers.json`. After the block, set `answer` to the key. If `ai_answer != answer`, re-read the page; if the key is right, correct the explanation; if the key looks wrong, stop and report the question instead of inventing.

- [ ] **Step 2: Write the records**

Create `data/explanations/test-01.json` with `{"test":1,"version":1,"questions":{...}}`. Each Part 5 record:
- `status: "draft"`, `answer`, `ai_answer`;
- `question: {page, quote}` — the sentence with the blank exactly as printed (`-------` or `____`);
- `evidence: []`;
- `why_correct` ≤ 3 câu, nêu thì/dạng từ/nghĩa/vị trí;
- `why_wrong` đúng 3 chữ cái còn lại, mỗi mục ≤ 2 câu, nêu lỗi cụ thể;
- `translation.question` and `translation.evidence` tiếng Việt (câu đã điền);
- `grammar` ít nhất 1 mục, hoặc `vocab` ít nhất 1 mục;
- `notes: ""`.

- [ ] **Step 3: Validate the subset**

Run: `python verify_explanations.py --test 1 --questions 101-130`
Expected: 0 errors. Warnings may remain; read them and fix the ones that are real.

- [ ] **Step 4: Commit**

```bash
git add data/explanations/test-01.json
git commit -m "data: add test 01 part 5 explanations"
```

---

### Task 9: Lời giải Part 6 (131–146)

**Files:**
- Modify: `data/explanations/test-01.json`

**Interfaces:**
- Consumes: same as Task 8.
- Produces: 16 records, keys 131–146.

- [ ] **Step 1: Answer independently, then compare the key**

Same procedure as Task 8. For Part 6, read the whole passage page; the blank sits in a sentence. `question.quote` is the sentence/cụm containing the blank; `evidence: []`; explain cohesion/tense/pronoun/reference in `why_correct`.

- [ ] **Step 2: Add the records**

Keep the existing 101–130 records untouched. Each record follows the same schema; `grammar` or `vocab` at least one.

- [ ] **Step 3: Validate the subset**

Run: `python verify_explanations.py --test 1 --questions 131-146`
Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
git add data/explanations/test-01.json
git commit -m "data: add test 01 part 6 explanations"
```

---

### Task 10: Lời giải Part 7 (147–173)

**Files:**
- Modify: `data/explanations/test-01.json`

**Interfaces:**
- Consumes: same as Task 8.
- Produces: 27 records, keys 147–173.

- [ ] **Step 1: Answer independently, then compare the key**

Same procedure. For Part 7, `question.page` is where the question is printed; `evidence[].page` may differ. Quote 1–3 verbatim passage sentences that prove the answer.

- [ ] **Step 2: Add the records**

Each record: `evidence` non-empty; `why_wrong` nêu bẫy (paraphrase, suy luận quá xa, thông tin không có); `translation.question` + `translation.evidence`; `grammar`/`vocab` at least one (vocab thường là từ được paraphrase).

- [ ] **Step 3: Validate the subset**

Run: `python verify_explanations.py --test 1 --questions 147-173`
Expected: 0 errors.

- [ ] **Step 4: Commit**

```bash
git add data/explanations/test-01.json
git commit -m "data: add test 01 part 7 explanations (147-173)"
```

---

### Task 11: Lời giải Part 7 (174–200)

**Files:**
- Modify: `data/explanations/test-01.json`

**Interfaces:**
- Consumes: same as Task 8.
- Produces: 27 records, keys 174–200; the file now has all 100.

- [ ] **Step 1: Answer independently, then compare the key**

Same procedure as Task 10.

- [ ] **Step 2: Add the records**

Same schema and content rules.

- [ ] **Step 3: Validate the full file**

Run: `python verify_explanations.py --test 1`
Expected: 0 errors; warnings reviewed.

- [ ] **Step 4: Commit**

```bash
git add data/explanations/test-01.json
git commit -m "data: add test 01 part 7 explanations (174-200)"
```

---

### Task 12: Đóng gói, tài liệu, chạy thử

**Files:**
- Modify: `Dockerfile`
- Modify: `README.md`

**Interfaces:**
- Consumes: all previous tasks.
- Produces: deployable image with `/review`, documented workflow.

- [ ] **Step 1: Update `Dockerfile`**

```dockerfile
COPY index.html review.html server.py verify_explanations.py ./
COPY data/reading_answers.json ./data/reading_answers.json
COPY data/reading_text ./data/reading_text
COPY data/explanations ./data/explanations
```

Keep the existing `COPY requirements.txt`/pip lines.

- [ ] **Step 2: Update `README.md`**

- Data section: add `data/reading_text/` (text 28 trang/đề) and `data/explanations/` (lời giải đã duyệt).
- New section "Duyệt lời giải": run `python server.py`, open `http://127.0.0.1:8123/review?test=1`, filter **Có lỗi**, approve; only approved records are served.
- Validation: `python verify_explanations.py --test 1`.
- Note: explanations are static and public on GitHub Pages like answers; reading still needs the server.

- [ ] **Step 3: Run all automated checks**

Run:
```bash
python -m unittest discover -s tests -p "test_*.py" -v
python verify_backend.py
npx playwright test
python verify_explanations.py --test 1
```
Expected: all pass; validator 0 errors.

- [ ] **Step 4: Manual pilot**

Start `python server.py`; open `http://127.0.0.1:8123/review?test=1`. Review 100 questions (filter errors first), approve, and record:
- time per question;
- error types found;
- number of records edited before approval.
Open the app, submit test 01 with at least one wrong answer, open **Kết quả** → **Giải thích**, then **Xem lại** → a question number → drawer; check the quote/page jump.

- [ ] **Step 5: Commit**

```bash
git add Dockerfile README.md
git commit -m "docs: document reading explanations and review flow"
```

---

## Execution Notes

- Tasks 8–11 are content tasks: the validator is the test, and the answer key is the ground truth. Do not "fix" a record by changing the answer key.
- Task 7 transcription quality directly controls validator false positives. If a valid quote is flagged, fix the text layer before touching the explanation.
- Do not start Task 8 until Task 7's text-only check is clean.
- The review page writes into the working tree; commit approved data after review, not during.
- If a Part 5/6 explanation needs the completed sentence, put it in `translation`, not `evidence`.
