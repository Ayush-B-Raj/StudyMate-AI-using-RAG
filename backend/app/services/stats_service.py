"""Persistent, local, single-student progress and quiz attempts."""
import json
import sqlite3
import uuid
from contextlib import contextmanager
from pathlib import Path

DB_PATH = Path(__file__).resolve().parents[2] / "data" / "studymate_stats.db"

@contextmanager
def database():
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(DB_PATH, timeout=15)
    connection.row_factory = sqlite3.Row
    try:
        with connection:
            connection.execute("""CREATE TABLE IF NOT EXISTS questions (
                id INTEGER PRIMARY KEY, created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )""")
            connection.execute("""CREATE TABLE IF NOT EXISTS quizzes (
                id TEXT PRIMARY KEY, questions TEXT NOT NULL,
                score REAL, result TEXT, created_at TEXT DEFAULT CURRENT_TIMESTAMP
            )""")
            connection.execute("""CREATE TABLE IF NOT EXISTS study_sessions (
                id TEXT PRIMARY KEY, seconds INTEGER NOT NULL
            )""")
            yield connection
    finally:
        connection.close()

def record_question():
    with database() as con:
        con.execute("INSERT INTO questions DEFAULT VALUES")

def get_stats():
    with database() as con:
        questions = con.execute("SELECT COUNT(*) FROM questions").fetchone()[0]
        completed, average = con.execute(
            "SELECT COUNT(score), AVG(score) FROM quizzes"
        ).fetchone()
        seconds = con.execute(
            "SELECT COALESCE(SUM(seconds),0) FROM study_sessions"
        ).fetchone()[0]
    return {"ai_questions": questions, "quizzes_completed": completed,
            "average_quiz_score": round(average, 1) if average is not None else None,
            "study_seconds": seconds}

def record_study(session_id, seconds):
    # Each browser session reports cumulative time. Duplicate requests are safe.
    with database() as con:
        con.execute("""INSERT INTO study_sessions(id, seconds) VALUES (?, ?)
            ON CONFLICT(id) DO UPDATE SET seconds=MAX(seconds, excluded.seconds)""",
                    (session_id, seconds))

def save_quiz(questions):
    quiz_id = str(uuid.uuid4())
    with database() as con:
        con.execute("INSERT INTO quizzes(id, questions) VALUES (?, ?)",
                    (quiz_id, json.dumps(questions, ensure_ascii=False)))
    return quiz_id

def grade_quiz(quiz_id, answers):
    with database() as con:
        con.execute("BEGIN IMMEDIATE")
        row = con.execute("SELECT * FROM quizzes WHERE id=?", (quiz_id,)).fetchone()
        if not row:
            raise LookupError("Quiz not found. Generate a new quiz.")
        if row["result"] is not None:
            return json.loads(row["result"])
        questions = json.loads(row["questions"])
        if len(answers) != len(questions):
            raise ValueError("Submit one answer for every question.")
        correct = 0
        review = []
        for q, answer in zip(questions, answers):
            if answer not in range(4):
                raise ValueError("Each answer must be an option index from 0 to 3.")
            is_correct = answer == q["correct_index"]
            correct += int(is_correct)
            review.append({**q, "selected_index": answer, "is_correct": is_correct})
        score = round(100 * correct / len(questions), 2)
        result = {"quiz_id": quiz_id, "correct": correct, "total": len(questions),
                  "score": score, "review": review}
        con.execute("UPDATE quizzes SET score=?, result=? WHERE id=?",
                    (score, json.dumps(result, ensure_ascii=False), quiz_id))
        return result
