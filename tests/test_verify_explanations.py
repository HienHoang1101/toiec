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

    def test_part7_with_four_evidence_items_is_error(self):
        quote = {"page": 2, "quote": "The notice informs employees that the parking lot will close for repairs."}
        issues = validate_question(147, rec(147, evidence=[quote] * 4), KEYS, PAGES)
        self.assertEqual([i.field for i in errors(issues)], ["evidence"])

    def test_question_quote_missing_on_page_is_error(self):
        bad = rec(question={"page": 1, "quote": "This sentence is not on the page."})
        self.assertTrue(any(i.field == "question.quote" for i in errors(validate_question(101, bad, KEYS, PAGES))))

    def test_non_string_status_is_error_not_crash(self):
        for status in ([], {}):
            with self.subTest(status=status):
                issues = validate_question(101, rec(status=status), KEYS, PAGES)
                self.assertEqual([i.field for i in errors(issues)], ["status"])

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
