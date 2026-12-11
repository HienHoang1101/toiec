"""TOEIC study backend: Reading exam + SRS progress store.

Run:
    python server.py
Then open http://127.0.0.1:8123
"""
from __future__ import annotations

import json
import sqlite3
import sys
import threading
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, Optional

import pymupdf
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from PIL import Image
from pydantic import BaseModel

BASE = Path(__file__).resolve().parent
DATA_DIR = BASE / "data"
CACHE_DIR = DATA_DIR / "page_cache"
DB_PATH = DATA_DIR / "toeic.db"
PDF_PATH = BASE / "READING ETS 2026.pdf"
ANSWERS_PATH = DATA_DIR / "reading_answers.json"
EXPLANATIONS_DIR = DATA_DIR / "explanations"
TEXT_DIR = DATA_DIR / "reading_text"

PAGES_PER_TEST = 28          # useful pages: PDF page 2..29 for each test
PDF_PAGES_PER_TEST = 30      # every test block is 30 PDF pages
PAGE_WIDTH = 1200
TIME_LIMIT_SEC = 75 * 60

PARTS = [
    {"id": "p5", "name": "Part 5", "from": 101, "to": 130},
    {"id": "p6", "name": "Part 6", "from": 131, "to": 146},
    {"id": "p7", "name": "Part 7", "from": 147, "to": 200},
]

DATA_DIR.mkdir(exist_ok=True)
CACHE_DIR.mkdir(exist_ok=True)

if ANSWERS_PATH.exists():
    ANSWERS: Dict[str, Dict[str, str]] = json.loads(ANSWERS_PATH.read_text(encoding="utf-8"))
else:
    ANSWERS = {}

DOC: Optional[pymupdf.Document] = None
DOC_LOCK = threading.Lock()
if PDF_PATH.exists():
    DOC = pymupdf.open(PDF_PATH)


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    with closing(connect()) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS app_state (
                id INTEGER PRIMARY KEY CHECK (id = 1),
                json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS reading_attempts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                test INTEGER NOT NULL,
                answers TEXT NOT NULL,
                score INTEGER NOT NULL,
                total INTEGER NOT NULL,
                parts TEXT NOT NULL,
                duration_sec INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL
            )
            """
        )
        conn.commit()


init_db()

app = FastAPI(title="TOEIC 2026 Study API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class StatePayload(BaseModel):
    state: dict


class SubmitPayload(BaseModel):
    test: int
    answers: Dict[str, str] = {}
    duration_sec: int = 0


def validate_test(test: int) -> None:
    if test < 1 or test > 10:
        raise HTTPException(status_code=404, detail="Test không hợp lệ (1-10)")


def part_breakdown(correct: Dict[str, str], submitted: Dict[str, str]) -> Dict[str, dict]:
    result = {}
    for part in PARTS:
        total = part["to"] - part["from"] + 1
        right = 0
        for q in range(part["from"], part["to"] + 1):
            if submitted.get(str(q)) == correct.get(str(q)):
                right += 1
        result[part["id"]] = {
            "name": part["name"],
            "from": part["from"],
            "to": part["to"],
            "score": right,
            "total": total,
        }
    return result


PUBLIC_FIELDS = (
    "answer",
    "question",
    "evidence",
    "why_correct",
    "why_wrong",
    "translation",
    "grammar",
    "vocab",
)


def _load_json(path: Path) -> Optional[dict]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except FileNotFoundError:
        return None
    except (OSError, UnicodeDecodeError, json.JSONDecodeError) as exc:
        print(f"Cảnh báo: không đọc được {path}: {exc}", file=sys.stderr)
        return None
    if not isinstance(data, dict):
        print(f"Cảnh báo: {path} không phải JSON object", file=sys.stderr)
        return None
    return data


def load_explanations(test: int) -> Optional[dict]:
    return _load_json(EXPLANATIONS_DIR / f"test-{test:02d}.json")


def load_text_layer(test: int) -> Optional[dict]:
    return _load_json(TEXT_DIR / f"test-{test:02d}.json")


def public_explanation(rec: dict) -> dict:
    return {field: rec.get(field) for field in PUBLIC_FIELDS}


@app.get("/api/health")
def health():
    return {
        "ok": True,
        "pdf": DOC is not None,
        "answers": len(ANSWERS),
        "tests": 10,
        "pages_per_test": PAGES_PER_TEST,
        "time_limit_sec": TIME_LIMIT_SEC,
    }


@app.get("/api/reading/meta")
def reading_meta():
    if DOC is None:
        raise HTTPException(status_code=503, detail="Không tìm thấy file READING ETS 2026.pdf")
    return {
        "tests": [
            {
                "id": i,
                "title": f"Test {i:02d}",
                "pages": PAGES_PER_TEST,
                "questions": 100,
                "first_question": 101,
                "last_question": 200,
            }
            for i in range(1, 11)
        ],
        "parts": PARTS,
        "time_limit_sec": TIME_LIMIT_SEC,
        "page_width": PAGE_WIDTH,
    }


@app.get("/api/reading/page/{test}/{page}")
def reading_page(test: int, page: int):
    validate_test(test)
    if page < 1 or page > PAGES_PER_TEST:
        raise HTTPException(status_code=404, detail=f"Trang không hợp lệ (1-{PAGES_PER_TEST})")
    if DOC is None:
        raise HTTPException(status_code=503, detail="Không tìm thấy file READING ETS 2026.pdf")

    out_dir = CACHE_DIR / f"test-{test:02d}"
    out_dir.mkdir(parents=True, exist_ok=True)
    out = out_dir / f"{page:02d}.jpg"

    if not out.exists():
        with DOC_LOCK:
            pdf_index = 1 + (test - 1) * PDF_PAGES_PER_TEST + (page - 1)
            pg = DOC[pdf_index]
            zoom = PAGE_WIDTH / pg.rect.width
            pix = pg.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=False)
            img = Image.frombytes("RGB", (pix.width, pix.height), pix.samples)
            tmp = out.with_suffix(".tmp")
            img.save(tmp, "JPEG", quality=82, optimize=True)
            tmp.replace(out)

    return FileResponse(
        out,
        media_type="image/jpeg",
        headers={"Cache-Control": "public, max-age=31536000, immutable"},
    )


@app.post("/api/reading/submit")
def reading_submit(payload: SubmitPayload):
    validate_test(payload.test)
    correct = ANSWERS.get(str(payload.test))
    if not correct:
        raise HTTPException(status_code=503, detail="Chưa có đáp án cho đề này")

    submitted: Dict[str, str] = {}
    for q in range(101, 201):
        a = str(payload.answers.get(str(q), "")).strip().upper()
        if a in ("A", "B", "C", "D"):
            submitted[str(q)] = a

    wrong = []
    unanswered = []
    for q in range(101, 201):
        key = str(q)
        given = submitted.get(key)
        if given is None:
            unanswered.append(q)
            wrong.append({"q": q, "your": None, "correct": correct.get(key)})
        elif given != correct.get(key):
            wrong.append({"q": q, "your": given, "correct": correct.get(key)})

    score = 100 - len(wrong)
    parts = part_breakdown(correct, submitted)
    created_at = now_iso()

    with closing(connect()) as conn:
        cur = conn.execute(
            "INSERT INTO reading_attempts (test, answers, score, total, parts, duration_sec, created_at) VALUES (?,?,?,?,?,?,?)",
            (
                payload.test,
                json.dumps(submitted, ensure_ascii=False),
                score,
                100,
                json.dumps(parts, ensure_ascii=False),
                max(0, int(payload.duration_sec)),
                created_at,
            ),
        )
        conn.commit()
        attempt_id = cur.lastrowid

    return {
        "ok": True,
        "attempt_id": attempt_id,
        "test": payload.test,
        "score": score,
        "total": 100,
        "percent": score,
        "wrong": wrong,
        "unanswered": unanswered,
        "correct": correct,
        "parts": parts,
        "duration_sec": max(0, int(payload.duration_sec)),
        "created_at": created_at,
    }


@app.get("/api/reading/attempts")
def reading_attempts(limit: int = 10):
    limit = max(1, min(50, limit))
    with closing(connect()) as conn:
        rows = conn.execute(
            "SELECT id, test, score, total, parts, duration_sec, created_at FROM reading_attempts ORDER BY id DESC LIMIT ?",
            (limit,),
        ).fetchall()
    out = []
    for row in rows:
        out.append(
            {
                "id": row["id"],
                "test": row["test"],
                "score": row["score"],
                "total": row["total"],
                "parts": json.loads(row["parts"]),
                "duration_sec": row["duration_sec"],
                "created_at": row["created_at"],
            }
        )
    return {"attempts": out}


@app.get("/api/explanations/{test}")
def reading_explanations(test: int, attempt_id: Optional[int] = None):
    validate_test(test)
    if attempt_id is None:
        raise HTTPException(status_code=403, detail="Thiếu attempt_id")

    with closing(connect()) as conn:
        row = conn.execute(
            "SELECT id, test FROM reading_attempts WHERE id = ?", (attempt_id,)
        ).fetchone()
    if row is None or row["test"] != test:
        raise HTTPException(status_code=403, detail="attempt_id không hợp lệ")

    data = load_explanations(test)
    if data is None:
        raise HTTPException(status_code=404, detail="Chưa có lời giải cho đề này")

    records = data.get("questions")
    questions: Dict[str, dict] = {}
    if isinstance(records, dict):
        for q, rec in records.items():
            if isinstance(rec, dict) and rec.get("status") == "approved":
                questions[str(q)] = public_explanation(rec)
    return {"test": test, "questions": questions}


@app.get("/api/state")
def get_state():
    with closing(connect()) as conn:
        row = conn.execute("SELECT json, updated_at FROM app_state WHERE id = 1").fetchone()
    if not row:
        return {"state": None, "updated_at": None}
    return {"state": json.loads(row["json"]), "updated_at": row["updated_at"]}


@app.put("/api/state")
def put_state(payload: StatePayload):
    updated_at = now_iso()
    with closing(connect()) as conn:
        conn.execute(
            "INSERT INTO app_state (id, json, updated_at) VALUES (1, ?, ?) "
            "ON CONFLICT(id) DO UPDATE SET json = excluded.json, updated_at = excluded.updated_at",
            (json.dumps(payload.state, ensure_ascii=False), updated_at),
        )
        conn.commit()
    return {"ok": True, "updated_at": updated_at}


@app.delete("/api/state")
def delete_state():
    with closing(connect()) as conn:
        conn.execute("DELETE FROM app_state WHERE id = 1")
        conn.commit()
    return {"ok": True}


@app.get("/favicon.ico")
def favicon():
    return Response(status_code=204)


@app.get("/")
@app.get("/index.html")
def index():
    path = BASE / "index.html"
    if not path.exists():
        raise HTTPException(status_code=404, detail="index.html not found")
    return FileResponse(path, media_type="text/html")


if __name__ == "__main__":
    print("TOEIC study app: http://127.0.0.1:8123")
    print("Reading PDF:", "found" if DOC is not None else "NOT FOUND")
    print("Answer keys:", len(ANSWERS), "tests")
    uvicorn.run(app, host="127.0.0.1", port=8123, log_level="info")
