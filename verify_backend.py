"""Self-check for the reading exam backend.

Run while the app server is stopped:
    python verify_backend.py
"""
from __future__ import annotations

import json
import sqlite3
import sys
import tempfile
from io import BytesIO
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

import server

BASE = Path(__file__).resolve().parent
RESULTS = []

for _stream in (sys.stdout, sys.stderr):
    if hasattr(_stream, "reconfigure"):
        _stream.reconfigure(encoding="utf-8", errors="replace")


def check(name: str, condition: bool, detail: str = "") -> None:
    RESULTS.append((name, bool(condition), detail))
    print(("[PASS] " if condition else "[FAIL] ") + name + ((" — " + detail) if detail else ""))


def cleanup_attempts(ids: list[int]) -> None:
    if not ids:
        return
    with sqlite3.connect(server.DB_PATH) as conn:
        conn.execute(
            "DELETE FROM reading_attempts WHERE id IN (" + ",".join("?" for _ in ids) + ")",
            ids,
        )
        conn.commit()


def main() -> int:
    created_ids: list[int] = []
    with TestClient(server.app) as client:
        # Answer key integrity
        keys_ok = len(server.ANSWERS) == 10
        for t in range(1, 11):
            a = server.ANSWERS.get(str(t), {})
            if not (len(a) == 100 and all(str(q) in a for q in range(101, 201))):
                keys_ok = False
            if any(v not in ("A", "B", "C", "D") for v in a.values()):
                keys_ok = False
        check("answer keys: 10 tests x 100 questions A-D", keys_ok)

        # Health / meta
        health = client.get("/api/health").json()
        check("health: PDF + 10 answer keys", health.get("pdf") and health.get("answers") == 10, str(health))
        meta = client.get("/api/reading/meta").json()
        check(
            "meta: 10 tests, 28 pages, 75 minutes",
            len(meta.get("tests", [])) == 10
            and all(t.get("pages") == 28 for t in meta["tests"])
            and meta.get("time_limit_sec") == 4500,
        )
        check(
            "meta: Part 5/6/7 ranges",
            [p["from"] for p in meta["parts"]] == [101, 131, 147],
            str([(p["name"], p["from"], p["to"]) for p in meta["parts"]]),
        )

        # PDF page rendering
        for test, page in [(1, 1), (5, 14), (10, 28)]:
            r = client.get(f"/api/reading/page/{test}/{page}")
            ok = r.status_code == 200 and r.headers.get("content-type", "").startswith("image/jpeg")
            detail = f"HTTP {r.status_code}, {len(r.content)} bytes"
            if ok:
                img = Image.open(BytesIO(r.content))
                ok = img.size[0] == server.PAGE_WIDTH and img.size[1] > 1000
                detail += f", {img.size[0]}x{img.size[1]}"
            check(f"page render: test {test}, page {page}", ok, detail)

        # Perfect submission
        perfect = server.ANSWERS["1"]
        r = client.post("/api/reading/submit", json={"test": 1, "answers": perfect, "duration_sec": 123})
        data = r.json()
        test1_attempt = data.get("attempt_id")
        created_ids.append(test1_attempt)
        check(
            "submit: perfect = 100/100, Parts 30/16/54",
            r.status_code == 200
            and data["score"] == 100
            and [data["parts"][p]["score"] for p in ("p5", "p6", "p7")] == [30, 16, 54],
            f"score={data.get('score')}",
        )

        # Wrong + unanswered submission
        bad = dict(perfect)
        bad["101"] = "A" if perfect["101"] != "A" else "B"
        bad.pop("102", None)
        r = client.post("/api/reading/submit", json={"test": 1, "answers": bad, "duration_sec": 60})
        data = r.json()
        created_ids.append(data.get("attempt_id"))
        check(
            "submit: 1 wrong + 1 blank = 98, wrong list 2",
            r.status_code == 200 and data["score"] == 98 and len(data["wrong"]) == 2 and data["unanswered"] == [102],
            f"score={data.get('score')}",
        )

        # Attempt history
        r = client.get("/api/reading/attempts?limit=5")
        attempts = r.json().get("attempts", [])
        check(
            "attempts history contains submitted attempts",
            r.status_code == 200 and len(attempts) >= 2,
            f"{len(attempts)} attempt(s)",
        )

        # Explanation serving + review API (temp fixture)
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            (tmp / "explanations").mkdir()
            (tmp / "reading_text").mkdir()
            key = server.ANSWERS["1"]["101"]
            others = [x for x in "ABCD" if x != key]
            approved = {
                "status": "approved",
                "answer": key,
                "ai_answer": key,
                "question": {"page": 1, "quote": "The company ------- a new policy last week."},
                "evidence": [],
                "why_correct": "Câu cần thì quá khứ đơn.",
                "why_wrong": {others[0]: "Sai.", others[1]: "Sai.", others[2]: "Sai."},
                "translation": {
                    "question": "Công ty đã thực hiện chính sách mới.",
                    "evidence": "Công ty đã thực hiện chính sách mới.",
                },
                "grammar": [{"point": "Thì quá khứ đơn", "note": "last week"}],
                "vocab": [],
            }
            draft = dict(approved, status="draft")
            (tmp / "explanations" / "test-01.json").write_text(
                json.dumps(
                    {"test": 1, "version": 1, "questions": {"101": approved, "102": draft}},
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )
            (tmp / "reading_text" / "test-01.json").write_text(
                json.dumps(
                    {
                        "test": 1,
                        "pages": {
                            "1": {
                                "width": 1200,
                                "height": 1600,
                                "lines": [
                                    {"id": "1-1", "text": "The company ------- a new policy last week."},
                                ],
                            }
                        },
                    },
                    ensure_ascii=False,
                ),
                encoding="utf-8",
            )

            other = client.post(
                "/api/reading/submit",
                json={"test": 2, "answers": server.ANSWERS["2"], "duration_sec": 10},
            )
            test2_attempt = other.json().get("attempt_id") if other.status_code == 200 else None
            if test2_attempt:
                created_ids.append(test2_attempt)

            old_exp, old_text = server.EXPLANATIONS_DIR, server.TEXT_DIR
            server.EXPLANATIONS_DIR, server.TEXT_DIR = tmp / "explanations", tmp / "reading_text"
            try:
                r = client.get(f"/api/explanations/1?attempt_id={test1_attempt}")
                body = r.json()
                questions = body.get("questions") if isinstance(body, dict) else None
                if not isinstance(questions, dict):
                    questions = {}
                check(
                    "explanations: approved only",
                    r.status_code == 200 and "101" in questions and "102" not in questions,
                    str(body),
                )
                check(
                    "explanations: public fields only",
                    set(questions.get("101", {}))
                    == {"answer", "question", "evidence", "why_correct", "why_wrong", "translation", "grammar", "vocab"},
                    str(sorted(questions.get("101", {}))),
                )
                r = client.get("/api/explanations/1")
                check("explanations: missing attempt_id -> 403", r.status_code == 403, f"HTTP {r.status_code}")
                r = client.get(f"/api/explanations/1?attempt_id={test2_attempt}")
                check("explanations: attempt of another test -> 403", r.status_code == 403, f"HTTP {r.status_code}")
                server.EXPLANATIONS_DIR = tmp / "empty"
                r = client.get(f"/api/explanations/1?attempt_id={test1_attempt}")
                check("explanations: missing file -> 404", r.status_code == 404, f"HTTP {r.status_code}")

                (tmp / "no-approved").mkdir()
                (tmp / "no-approved" / "test-01.json").write_text(
                    json.dumps(
                        {"test": 1, "version": 1, "questions": {"102": draft}},
                        ensure_ascii=False,
                    ),
                    encoding="utf-8",
                )
                server.EXPLANATIONS_DIR = tmp / "no-approved"
                r = client.get(f"/api/explanations/1?attempt_id={test1_attempt}")
                check(
                    "explanations: no approved -> 200 with empty questions",
                    r.status_code == 200 and r.json().get("questions") == {},
                    f"HTTP {r.status_code} {r.text}",
                )
                server.EXPLANATIONS_DIR = tmp / "explanations"

                # Review API (same fixture: approved q101, draft q102)
                r = client.get("/api/explanations/review/summary?test=1")
                summary = r.json()
                check(
                    "review summary: counts + list",
                    r.status_code == 200
                    and summary.get("counts", {}).get("total") == 2
                    and summary.get("counts", {}).get("approved") == 1
                    and len(summary.get("questions", [])) == 2,
                    str(summary),
                )

                r = client.get("/api/explanations/review/1/101")
                detail = r.json()
                check(
                    "review detail: record + issues",
                    r.status_code == 200
                    and detail.get("record", {}).get("status") == "approved"
                    and isinstance(detail.get("issues"), list),
                    str(detail),
                )

                bad = dict(approved, status="approved")
                bad["question"] = {"page": 1, "quote": "This quote is not on page 1."}
                r = client.put("/api/explanations/review/1/101", json=bad)
                check(
                    "review PUT: invalid approved -> 422 + draft",
                    r.status_code == 422 and r.json().get("status") == "draft",
                    f"HTTP {r.status_code} {r.text}",
                )

                r = client.get(f"/api/explanations/1?attempt_id={test1_attempt}")
                served = r.json().get("questions", {}) if r.status_code == 200 else {}
                check(
                    "review PUT: demoted record no longer served",
                    r.status_code == 200 and "101" not in served,
                    f"HTTP {r.status_code} {r.text}",
                )

                fixed = dict(approved, status="draft")
                fixed["question"] = {"page": 1, "quote": "This quote is not on page 1."}
                r = client.put("/api/explanations/review/1/101", json=fixed)
                check(
                    "review PUT: invalid draft saves 200",
                    r.status_code == 200 and r.json().get("record", {}).get("status") == "draft",
                    f"HTTP {r.status_code} {r.text}",
                )

                fixed["question"] = {"page": 1, "quote": "The company ------- a new policy last week."}
                fixed["why_correct"] = "Câu cần thì quá khứ đơn vì có last week."
                fixed["status"] = "approved"
                r = client.put("/api/explanations/review/1/101", json=fixed)
                check(
                    "review PUT: valid approved saves 200",
                    r.status_code == 200 and r.json().get("record", {}).get("status") == "approved",
                    f"HTTP {r.status_code} {r.text}",
                )

                r = client.get(f"/api/explanations/1?attempt_id={test1_attempt}")
                served = r.json().get("questions", {}) if r.status_code == 200 else {}
                check(
                    "review PUT: approved record served again",
                    r.status_code == 200
                    and served.get("101", {}).get("why_correct") == fixed["why_correct"],
                    f"HTTP {r.status_code} {r.text}",
                )

                # Same-origin guard (spec §4.10): a browser on another origin
                # must not read or write the review API.
                before_guard = client.get("/api/explanations/review/1/101").json().get("record")
                r = client.get(
                    "/api/explanations/review/summary?test=1",
                    headers={"Origin": "https://evil.example"},
                )
                check(
                    "review: cross-origin GET summary -> 403",
                    r.status_code == 403,
                    f"HTTP {r.status_code}",
                )
                r = client.put(
                    "/api/explanations/review/1/101",
                    json=dict(fixed, status="draft"),
                    headers={"Origin": "https://evil.example"},
                )
                after_guard = client.get("/api/explanations/review/1/101").json().get("record")
                check(
                    "review: cross-origin PUT -> 403 and no write",
                    r.status_code == 403 and after_guard == before_guard,
                    f"HTTP {r.status_code}",
                )
                same_origin = {"Origin": "http://testserver"}
                r = client.get(
                    "/api/explanations/review/summary?test=1",
                    headers=same_origin,
                )
                check(
                    "review: same-origin GET summary -> 200",
                    r.status_code == 200,
                    f"HTTP {r.status_code}",
                )
                r = client.put(
                    "/api/explanations/review/1/101",
                    json=fixed,
                    headers=same_origin,
                )
                check(
                    "review: same-origin PUT -> 200",
                    r.status_code == 200
                    and r.json().get("record", {}).get("status") == "approved",
                    f"HTTP {r.status_code} {r.text}",
                )

                before = client.get("/api/explanations/review/1/101").json().get("record")
                r = client.put("/api/explanations/review/1/101", json=dict(fixed, status="pending"))
                after = client.get("/api/explanations/review/1/101").json().get("record")
                check(
                    "review PUT: unknown status -> 400, no write",
                    r.status_code == 400 and after == before,
                    f"HTTP {r.status_code} {r.text}",
                )

                r = client.put("/api/explanations/review/1/101", json=["not", "an", "object"])
                after = client.get("/api/explanations/review/1/101").json().get("record")
                check(
                    "review PUT: non-object payload -> 400, no write",
                    r.status_code == 400 and after == before,
                    f"HTTP {r.status_code} {r.text}",
                )
            finally:
                server.EXPLANATIONS_DIR, server.TEXT_DIR = old_exp, old_text

        # State round-trip
        previous = client.get("/api/state").json().get("state")
        sentinel = {
            "words": {"lc-1-0": {"b": 3, "due": 123456, "last": 999}},
            "stars": ["lc-1-0"],
            "meta": {"streak": 2},
            "prefs": {"newPerDay": 25, "newOrder": "mix"},
        }
        put = client.put("/api/state", json={"state": sentinel})
        got = client.get("/api/state").json().get("state")
        check(
            "state: PUT then GET returns same payload",
            put.status_code == 200 and got == sentinel,
        )
        if previous is None:
            client.delete("/api/state")
        else:
            client.put("/api/state", json={"state": previous})

    cleanup_attempts([i for i in created_ids if i])
    print(f"\n{sum(1 for _, ok, _ in RESULTS if ok)}/{len(RESULTS)} checks passed.")
    return 0 if all(ok for _, ok, _ in RESULTS) else 1


if __name__ == "__main__":
    sys.exit(main())
