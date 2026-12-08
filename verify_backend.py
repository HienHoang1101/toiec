"""Self-check for the reading exam backend.

Run while the app server is stopped:
    python verify_backend.py
"""
from __future__ import annotations

import json
import sqlite3
import sys
from io import BytesIO
from pathlib import Path

from fastapi.testclient import TestClient
from PIL import Image

import server

BASE = Path(__file__).resolve().parent
RESULTS = []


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
        created_ids.append(data.get("attempt_id"))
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
