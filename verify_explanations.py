"""Read-only validator for TOEIC reading explanations and page text layers.

The module is intentionally dependency-free (stdlib only) and never writes to
``data/``. It is used by the API review endpoints and by the command line:

    python verify_explanations.py --test 1
    python verify_explanations.py --test 1 --questions 101-130
    python verify_explanations.py --test 1 --text-only
    python verify_explanations.py --test 1 --json
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from dataclasses import asdict, dataclass
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"

EXPECTED_PAGES = 28
VALID_STATUSES = {"draft", "approved", "rejected"}
LETTERS = ("A", "B", "C", "D")
MIN_QUOTE_LEN = 8
PLACEHOLDERS = ("todo", "...", "(?)", "lorem")
FILLER_OPENINGS = ("dưới đây", "điều quan trọng là", "trong bài đọc này")

_BLANK_RE = re.compile(r"[-_]{2,}")
_WHITESPACE_RE = re.compile(r"\s+")
_SENTENCE_END_RE = re.compile(r"[.!?]+(?=\s|$)")


@dataclass(frozen=True)
class Issue:
    q: str
    level: str
    field: str
    message: str


def normalize_text(s: str) -> str:
    """Normalise text for quote matching.

    NFC, curly quotes to straight quotes, en/em dashes to '-', runs of two or
    more '-'/'_' markers to one ``{blank}`` token, whitespace collapsed,
    lower-case, stripped.
    """
    if not isinstance(s, str):
        return ""
    s = unicodedata.normalize("NFC", s)
    s = (
        s.replace("‘", "'")
        .replace("’", "'")
        .replace("‚", "'")
        .replace("‛", "'")
        .replace("“", '"')
        .replace("”", '"')
        .replace("„", '"')
        .replace("‟", '"')
    )
    s = s.replace("–", "-").replace("—", "-")
    s = _BLANK_RE.sub(" {blank} ", s)
    s = _WHITESPACE_RE.sub(" ", s)
    return s.strip().lower()


def page_text(page: dict) -> str:
    """Return the page text as the lines joined by one space."""
    if not isinstance(page, dict):
        return ""
    lines = page.get("lines")
    if not isinstance(lines, list):
        return ""
    texts = [
        line.get("text")
        for line in lines
        if isinstance(line, dict) and isinstance(line.get("text"), str)
    ]
    return " ".join(texts)


def quote_in_page(page: dict, quote: str) -> bool:
    """True when the normalised quote appears in the normalised page text."""
    needle = normalize_text(quote)
    if not needle:
        return False
    return needle in normalize_text(page_text(page))


def _part(q: int) -> int:
    if 101 <= q <= 130:
        return 5
    if 131 <= q <= 146:
        return 6
    return 7


def _valid_page(page) -> bool:
    return (
        isinstance(page, int)
        and not isinstance(page, bool)
        and 1 <= page <= EXPECTED_PAGES
    )


def _only_answer_letter(quote: str) -> bool:
    return quote.strip().upper() in LETTERS


def _sentence_count(text: str) -> int:
    text = text.strip()
    if not text:
        return 0
    count = len(_SENTENCE_END_RE.findall(text))
    return count or 1


def _has_filler_opening(text: str) -> bool:
    opening = normalize_text(text)
    return any(opening.startswith(prefix) for prefix in FILLER_OPENINGS)


def _placeholder_issues(q: str, field: str, text: str) -> list[Issue]:
    lowered = text.lower()
    for token in PLACEHOLDERS:
        if token in lowered:
            return [Issue(q, "error", field, f"placeholder {token!r} in {field}")]
    return []


def _page_issues(
    q: str, field: str, page, pages: dict[str, dict]
) -> list[Issue]:
    """Validate one page reference."""
    if not _valid_page(page):
        return [
            Issue(
                q,
                "error",
                field,
                f"{field} must be an integer 1-{EXPECTED_PAGES}, got {page!r}",
            )
        ]
    if str(page) not in pages:
        return [
            Issue(
                q,
                "error",
                field,
                f"{field} {page} is not in the text layer",
            )
        ]
    return []


def _quote_issues(
    q: str,
    field: str,
    quote,
    page,
    pages: dict[str, dict],
) -> list[Issue]:
    """Validate one quote and that it appears on its page."""
    if not isinstance(quote, str) or not quote.strip():
        return [Issue(q, "error", field, f"{field} must be a non-empty string")]
    if len(quote.strip()) < MIN_QUOTE_LEN:
        return [
            Issue(
                q,
                "error",
                field,
                f"{field} is shorter than {MIN_QUOTE_LEN} characters",
            )
        ]
    if _only_answer_letter(quote):
        return [Issue(q, "error", field, f"{field} only contains an answer letter")]
    if _valid_page(page) and str(page) in pages:
        if not quote_in_page(pages[str(page)], quote):
            return [Issue(q, "error", field, f"{field} not found on page {page}")]
    return []


def validate_question(
    q: int,
    rec: dict,
    answer_key: dict[str, str],
    pages: dict[str, dict],
) -> list[Issue]:
    """Validate one explanation record against the answer key and text layer."""
    qs = str(q)
    issues: list[Issue] = []

    if not isinstance(rec, dict):
        return [Issue(qs, "error", "record", "record must be an object")]
    if not isinstance(answer_key, dict):
        answer_key = {}
    pages = {str(k): v for k, v in pages.items()} if isinstance(pages, dict) else {}

    status = rec.get("status")
    if not isinstance(status, str) or status not in VALID_STATUSES:
        issues.append(
            Issue(
                qs,
                "error",
                "status",
                f"status must be one of draft/approved/rejected, got {status!r}",
            )
        )

    answer = rec.get("answer")
    answer_ok = isinstance(answer, str) and answer in LETTERS
    if not answer_ok:
        issues.append(
            Issue(qs, "error", "answer", f"answer must be one of A, B, C, D, got {answer!r}")
        )
    else:
        key = answer_key.get(qs)
        if key is None:
            issues.append(Issue(qs, "error", "answer", f"no answer key for question {q}"))
        elif answer != key:
            issues.append(
                Issue(qs, "error", "answer", f"answer {answer} does not match key {key}")
            )

    ai_answer = rec.get("ai_answer")
    if answer_ok and isinstance(ai_answer, str) and ai_answer and ai_answer != answer:
        issues.append(
            Issue(
                qs,
                "warning",
                "ai_answer",
                f"ai_answer {ai_answer} differs from answer {answer}",
            )
        )

    question = rec.get("question")
    question_quote = ""
    if not isinstance(question, dict):
        issues.append(
            Issue(
                qs,
                "error",
                "question",
                "question must be an object with page and quote",
            )
        )
    else:
        page = question.get("page")
        page_problems = _page_issues(qs, "question.page", page, pages)
        issues.extend(page_problems)
        quote = question.get("quote")
        quote_problems = _quote_issues(
            qs, "question.quote", quote, page, pages
        )
        issues.extend(quote_problems)
        if isinstance(quote, str) and quote.strip():
            question_quote = quote

    evidence = rec.get("evidence")
    if evidence is None:
        evidence = []
    if not isinstance(evidence, list):
        issues.append(Issue(qs, "error", "evidence", "evidence must be a list"))
        evidence = []

    part = _part(q)
    if part == 7:
        if not evidence:
            issues.append(
                Issue(qs, "error", "evidence", "Part 7 requires at least one evidence item")
            )
        elif len(evidence) > 3:
            issues.append(
                Issue(qs, "error", "evidence", "Part 7 allows at most 3 evidence items")
            )

    evidence_quotes: list[str] = []
    for index, item in enumerate(evidence):
        label = f"evidence[{index}]"
        if not isinstance(item, dict):
            issues.append(
                Issue(qs, "error", label, f"{label} must be an object with page and quote")
            )
            continue
        page = item.get("page")
        issues.extend(_page_issues(qs, f"{label}.page", page, pages))
        quote = item.get("quote")
        issues.extend(_quote_issues(qs, f"{label}.quote", quote, page, pages))
        if isinstance(quote, str) and quote.strip():
            evidence_quotes.append(quote)

    why_correct = rec.get("why_correct")
    if not isinstance(why_correct, str) or not why_correct.strip():
        issues.append(
            Issue(qs, "error", "why_correct", "why_correct must be a non-empty string")
        )
    else:
        issues.extend(_placeholder_issues(qs, "why_correct", why_correct))
        if _has_filler_opening(why_correct):
            issues.append(
                Issue(qs, "warning", "why_correct", "why_correct starts with filler")
            )
        if _sentence_count(why_correct) > 3:
            issues.append(
                Issue(qs, "warning", "why_correct", "why_correct has more than 3 sentences")
            )

    why_wrong = rec.get("why_wrong")
    if not isinstance(why_wrong, dict):
        issues.append(
            Issue(qs, "error", "why_wrong", "why_wrong must be an object keyed A-D")
        )
        why_wrong = {}
    else:
        if answer_ok:
            expected = [letter for letter in LETTERS if letter != answer]
            if set(why_wrong) != set(expected):
                found = ", ".join(str(key) for key in sorted(why_wrong, key=str)) or "nothing"
                issues.append(
                    Issue(
                        qs,
                        "error",
                        "why_wrong",
                        f"why_wrong must have exactly {', '.join(expected)} (got {found})",
                    )
                )
        for letter in LETTERS:
            if letter not in why_wrong:
                continue
            value = why_wrong[letter]
            field = f"why_wrong.{letter}"
            if not isinstance(value, str) or not value.strip():
                issues.append(
                    Issue(qs, "error", field, f"{field} must be a non-empty string")
                )
                continue
            issues.extend(_placeholder_issues(qs, field, value))
            if _has_filler_opening(value):
                issues.append(Issue(qs, "warning", field, f"{field} starts with filler"))
            if _sentence_count(value) > 2:
                issues.append(
                    Issue(qs, "warning", field, f"{field} has more than 2 sentences")
                )

    translation = rec.get("translation")
    translation_question = ""
    translation_evidence = ""
    if not isinstance(translation, dict):
        issues.append(
            Issue(
                qs,
                "error",
                "translation",
                "translation must be an object with question and evidence",
            )
        )
    else:
        tq = translation.get("question")
        if not isinstance(tq, str) or not tq.strip():
            issues.append(
                Issue(
                    qs,
                    "error",
                    "translation.question",
                    "translation.question must be a non-empty string",
                )
            )
        else:
            translation_question = tq
            issues.extend(_placeholder_issues(qs, "translation.question", tq))
        te = translation.get("evidence")
        if not isinstance(te, str) or not te.strip():
            issues.append(
                Issue(
                    qs,
                    "error",
                    "translation.evidence",
                    "translation.evidence must be a non-empty string",
                )
            )
        else:
            translation_evidence = te
            issues.extend(_placeholder_issues(qs, "translation.evidence", te))

    if (
        translation_question
        and question_quote
        and normalize_text(translation_question) == normalize_text(question_quote)
    ):
        issues.append(
            Issue(
                qs,
                "warning",
                "translation.question",
                "translation.question is identical to the English quote",
            )
        )
    english_evidence = " ".join(evidence_quotes)
    if (
        translation_evidence
        and english_evidence
        and normalize_text(translation_evidence) == normalize_text(english_evidence)
    ):
        issues.append(
            Issue(
                qs,
                "warning",
                "translation.evidence",
                "translation.evidence is identical to the English quote",
            )
        )

    grammar = rec.get("grammar")
    vocab = rec.get("vocab")
    if grammar is None:
        grammar = []
    if vocab is None:
        vocab = []
    if not isinstance(grammar, list):
        issues.append(Issue(qs, "error", "grammar", "grammar must be a list"))
        grammar = []
    if not isinstance(vocab, list):
        issues.append(Issue(qs, "error", "vocab", "vocab must be a list"))
        vocab = []
    if not grammar and not vocab:
        issues.append(
            Issue(qs, "error", "grammar", "grammar and vocab cannot both be empty")
        )

    for index, item in enumerate(grammar):
        if isinstance(item, dict) and isinstance(item.get("note"), str):
            issues.extend(
                _placeholder_issues(qs, f"grammar[{index}].note", item["note"])
            )
    for index, item in enumerate(vocab):
        if isinstance(item, dict) and isinstance(item.get("meaning"), str):
            issues.extend(
                _placeholder_issues(qs, f"vocab[{index}].meaning", item["meaning"])
            )

    if evidence:
        haystack = normalize_text(" ".join([question_quote] + evidence_quotes))
        for index, item in enumerate(vocab):
            if not isinstance(item, dict):
                continue
            word = item.get("word")
            if not isinstance(word, str) or not word.strip():
                continue
            if normalize_text(word) not in haystack:
                issues.append(
                    Issue(
                        qs,
                        "warning",
                        f"vocab[{index}].word",
                        f"vocab word {word!r} is not in the question quote or evidence",
                    )
                )

    return issues


def validate_test(
    test: int,
    data: dict,
    answer_key: dict[str, str],
    text: dict,
    questions=None,
) -> list[Issue]:
    """Validate an explanations file (all 100 questions or a requested subset)."""
    issues: list[Issue] = []
    if not isinstance(data, dict):
        return [Issue(str(test), "error", "file", "explanations must be a JSON object")]

    if data.get("test") != test:
        issues.append(
            Issue(
                str(test),
                "error",
                "test",
                f"test field {data.get('test')!r} does not match {test}",
            )
        )

    raw = data.get("questions")
    if not isinstance(raw, dict):
        issues.append(
            Issue(
                str(test),
                "error",
                "questions",
                "questions must be an object keyed by question number",
            )
        )
        return issues
    records = {str(key): value for key, value in raw.items()}

    wanted: list[str] = []
    seen: set[str] = set()
    if questions is None:
        expected = {str(number) for number in range(101, 201)}
        for number in range(101, 201):
            key = str(number)
            wanted.append(key)
            seen.add(key)
            if key not in records:
                issues.append(
                    Issue(key, "error", "question", f"missing question {number}")
                )
        for extra in sorted(set(records) - expected):
            issues.append(
                Issue(extra, "error", "question", f"unexpected question {extra}")
            )
    else:
        for number in questions:
            key = str(number)
            if key in seen:
                continue
            seen.add(key)
            wanted.append(key)
            if key not in records:
                issues.append(
                    Issue(key, "error", "question", f"missing question {number}")
                )

    pages = text.get("pages", {}) if isinstance(text, dict) else {}
    for key in wanted:
        if key not in records:
            continue
        try:
            number = int(key)
        except (TypeError, ValueError):
            continue
        issues.extend(validate_question(number, records[key], answer_key, pages))
    return issues


def validate_text(
    text: dict,
    expected_pages: int = 28,
    questions=range(101, 201),
) -> list[Issue]:
    """Validate the text layer pages and question-number coverage."""
    issues: list[Issue] = []
    if not isinstance(text, dict):
        return [Issue("text", "error", "file", "text layer must be a JSON object")]

    raw_pages = text.get("pages")
    if not isinstance(raw_pages, dict):
        return [Issue("text", "error", "pages", "pages must be an object")]
    pages = {str(key): value for key, value in raw_pages.items()}

    page_texts: list[str] = []
    for number in range(1, expected_pages + 1):
        key = str(number)
        if key not in pages:
            issues.append(Issue(key, "error", "pages", f"missing page {number}"))
            continue
        page = pages[key]
        if not isinstance(page, dict):
            issues.append(
                Issue(key, "error", f"pages.{number}", f"page {number} must be an object")
            )
            continue
        lines = page.get("lines")
        if not isinstance(lines, list) or not lines:
            issues.append(
                Issue(
                    key,
                    "error",
                    f"pages.{number}.lines",
                    f"page {number} has no lines",
                )
            )
            continue
        for index, line in enumerate(lines, 1):
            value = line.get("text") if isinstance(line, dict) else None
            if not isinstance(value, str) or not value.strip():
                issues.append(
                    Issue(
                        key,
                        "error",
                        f"pages.{number}.lines[{index}]",
                        f"page {number} line {index} has no text",
                    )
                )
        page_texts.append(page_text(page))

    if questions is None:
        numbers = range(101, 201)
    elif isinstance(questions, int):
        numbers = [questions]
    else:
        numbers = questions

    blob = " ".join(page_texts)
    checked: set[str] = set()
    for number in numbers:
        key = str(number)
        if key in checked:
            continue
        checked.add(key)
        if not re.search(rf"(?<!\d){re.escape(key)}(?!\d)", blob):
            issues.append(
                Issue(key, "error", "questions", f"question {number} not found in text layer")
            )
    return issues


def _display_path(path: Path) -> str:
    try:
        return path.relative_to(BASE_DIR).as_posix()
    except ValueError:
        return path.as_posix()


def _load_json(path: Path) -> tuple[object | None, str | None]:
    try:
        with path.open(encoding="utf-8") as handle:
            return json.load(handle), None
    except FileNotFoundError:
        return None, f"missing {_display_path(path)}"
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        return None, f"cannot read {_display_path(path)}: {exc}"


def _validate_one(
    test: int,
    questions,
    text_only: bool,
    answers,
    answers_error: str | None,
) -> list[Issue]:
    issues: list[Issue] = []

    text_path = DATA_DIR / "reading_text" / f"test-{test:02d}.json"
    text, text_error = _load_json(text_path)
    if text_error:
        issues.append(Issue("file", "error", "file", text_error))
    if text is not None:
        page_questions = range(101, 201) if questions is None else questions
        issues.extend(validate_text(text, EXPECTED_PAGES, page_questions))

    if text_only:
        return issues

    explanations_path = DATA_DIR / "explanations" / f"test-{test:02d}.json"
    data, explanations_error = _load_json(explanations_path)
    if explanations_error:
        issues.append(Issue("file", "error", "file", explanations_error))
        return issues

    if answers_error:
        issues.append(Issue("file", "error", "file", answers_error))
        return issues
    key = answers.get(str(test)) if isinstance(answers, dict) else None
    if not isinstance(key, dict):
        issues.append(
            Issue(
                "file",
                "error",
                "file",
                f"no answer key for test {test} in data/reading_answers.json",
            )
        )
        return issues

    if text is None:
        return issues

    issues.extend(validate_test(test, data, key, text, questions=questions))
    return issues


def _parse_questions(value: str) -> list[int]:
    result: list[int] = []
    seen: set[int] = set()
    for chunk in value.split(","):
        chunk = chunk.strip()
        if not chunk:
            raise argparse.ArgumentTypeError("empty question selector")
        if "-" in chunk:
            parts = chunk.split("-")
            if len(parts) != 2 or not parts[0].strip() or not parts[1].strip():
                raise argparse.ArgumentTypeError(f"invalid range {chunk!r}")
            try:
                start, end = int(parts[0]), int(parts[1])
            except ValueError:
                raise argparse.ArgumentTypeError(f"invalid range {chunk!r}") from None
            if start > end:
                raise argparse.ArgumentTypeError(f"invalid range {chunk!r}")
            numbers = range(start, end + 1)
        else:
            try:
                numbers = [int(chunk)]
            except ValueError:
                raise argparse.ArgumentTypeError(f"invalid question {chunk!r}") from None
        for number in numbers:
            if not 101 <= number <= 200:
                raise argparse.ArgumentTypeError(
                    f"question {number} is outside the reading range 101-200"
                )
            if number not in seen:
                seen.add(number)
                result.append(number)
    if not result:
        raise argparse.ArgumentTypeError("no questions selected")
    return result


def _discover_tests() -> list[int]:
    directory = DATA_DIR / "explanations"
    if not directory.is_dir():
        return []
    tests: list[int] = []
    for path in directory.glob("test-*.json"):
        match = re.fullmatch(r"test-(\d+)\.json", path.name)
        if match:
            tests.append(int(match.group(1)))
    return sorted(tests)


def _print_table(issues: list[Issue]) -> None:
    rows = [("q", "level", "field", "message")]
    rows.extend((issue.q, issue.level, issue.field, issue.message) for issue in issues)
    widths = [max(len(row[index]) for row in rows) for index in range(4)]
    for row in rows:
        print(
            " | ".join(
                cell.ljust(widths[index]) for index, cell in enumerate(row)
            ).rstrip()
        )


def _summary(issues: list[Issue]) -> str:
    error_count = sum(1 for issue in issues if issue.level == "error")
    warning_count = sum(1 for issue in issues if issue.level == "warning")
    return f"{error_count} error(s), {warning_count} warning(s)"


def main(argv=None) -> int:
    parser = argparse.ArgumentParser(
        description="Validate reading explanations and text layers (read-only)."
    )
    parser.add_argument("--test", type=int, help="Test number, for example 1")
    parser.add_argument(
        "--questions",
        type=_parse_questions,
        help="Question subset, for example 101-130 or 101,103,147-150",
    )
    parser.add_argument(
        "--text-only", action="store_true", help="Validate the text layer only"
    )
    parser.add_argument("--json", action="store_true", help="Print machine-readable JSON")
    args = parser.parse_args(argv)

    if args.test is not None and args.test < 1:
        parser.error("--test must be a positive integer")
    if args.text_only and args.test is None:
        parser.error("--text-only requires --test N")

    if args.test is not None:
        tests = [args.test]
    else:
        tests = _discover_tests()
        if not tests:
            print("no explanation files found in data/explanations", file=sys.stderr)
            return 1

    answers = None
    answers_error = None
    if not args.text_only:
        answers, answers_error = _load_json(DATA_DIR / "reading_answers.json")

    results = [
        (test, _validate_one(test, args.questions, args.text_only, answers, answers_error))
        for test in tests
    ]

    if args.json:
        if len(results) == 1:
            test, issues = results[0]
            payload = {"test": test, "issues": [asdict(issue) for issue in issues]}
        else:
            payload = {
                "tests": [
                    {"test": test, "issues": [asdict(issue) for issue in issues]}
                    for test, issues in results
                ]
            }
        print(json.dumps(payload, ensure_ascii=False, indent=2))
    else:
        for index, (test, issues) in enumerate(results):
            if len(results) > 1:
                if index:
                    print()
                print(f"Test {test}")
            _print_table(issues)
            print(_summary(issues))

    has_errors = any(
        issue.level == "error" for _, issues in results for issue in issues
    )
    return 1 if has_errors else 0


if __name__ == "__main__":
    raise SystemExit(main())
