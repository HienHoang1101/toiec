"""Extract Reading answer keys (questions 101-200) from ĐÁP ÁN.pdf.

The answer key PDF has 4 tests per page in two columns; each test has a
101-200 block. This script groups answer blocks by the printed TEST label
position and writes data/reading_answers.json.

Run:
    python build_reading_answers.py
"""
from __future__ import annotations

import json
import re
from pathlib import Path

import pymupdf

BASE = Path(__file__).resolve().parent
PDF = BASE / "ĐÁP ÁN.pdf"
OUT = BASE / "data" / "reading_answers.json"


def parse() -> dict[str, dict[str, str]]:
    doc = pymupdf.open(PDF)
    result: dict[str, dict[str, str]] = {}
    for page_index in (1, 2, 3):
        page = doc[page_index]
        labels = []
        blocks = []
        for block in page.get_text("blocks"):
            x0, y0, text = block[0], block[1], block[4]
            for match in re.finditer(r"기출 TEST (\d+)", text):
                labels.append((int(match.group(1)), x0, y0))
            for match in re.finditer(r"(\d{3})\s*\(([A-D])\)", text):
                number = int(match.group(1))
                if 101 <= number <= 200:
                    blocks.append((number, match.group(2), x0, y0))
        seen_labels = set()
        for test, lx, ly in labels:
            label_key = (test, round(lx), round(ly))
            if label_key in seen_labels:
                continue
            seen_labels.add(label_key)
            answers = {}
            for number, letter, x, y in blocks:
                if abs(x - lx) < 60 and ly - 5 <= y < ly + 380:
                    answers[number] = letter
            if len(answers) == 100:
                result[str(test)] = {str(q): answers[q] for q in range(101, 201)}
    doc.close()
    return result


def main() -> None:
    answers = parse()
    missing = [t for t in range(1, 11) if str(t) not in answers]
    if missing:
        raise SystemExit(f"Missing answer keys for tests: {missing}")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(answers, ensure_ascii=False, indent=1), encoding="utf-8")
    for t in range(1, 11):
        print(f"Test {t:02d}: {len(answers[str(t)])} answers")
    print("Wrote", OUT)


if __name__ == "__main__":
    main()
