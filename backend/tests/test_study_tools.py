"""Offline API integration test; uses test doubles, no running Ollama required.

Run from backend: python -m unittest discover -s tests
"""
import json
import os
import tempfile
import unittest
from pathlib import Path
from types import ModuleType, SimpleNamespace
from unittest.mock import patch
import sys

from fastapi.testclient import TestClient

class FakeDocument:
    def __init__(self, page_content, metadata):
        self.page_content, self.metadata = page_content, metadata

class FakeSplitter:
    def __init__(self, **kwargs):
        pass
    def split_documents(self, docs):
        return docs

class FakeVectorStore:
    def __init__(self, **kwargs):
        self.records = {}
    def add_documents(self, documents, ids):
        self.records.update(zip(ids, documents))
    def chosen(self, where):
        allowed = where["document_id"]
        allowed = allowed.get("$in") if isinstance(allowed, dict) else [allowed]
        return [(key, doc) for key, doc in self.records.items() if doc.metadata["document_id"] in allowed]
    def get(self, where, include):
        chosen = self.chosen(where)
        return {"ids": [key for key, _ in chosen],
                "documents": [d.page_content for _, d in chosen],
                "metadatas": [d.metadata for _, d in chosen]}
    def similarity_search_with_score(self, question, k, filter):
        return [(doc, 0.1) for _, doc in self.chosen(filter)][:k]
    def delete(self, where):
        for key, _ in self.chosen(where):
            del self.records[key]

class FakeModel:
    prompts = []
    def __init__(self, **kwargs):
        pass
    def invoke(self, prompt):
        human = prompt[-1][1]
        self.prompts.append(human)
        if "JSON schema example:" not in human:
            return SimpleNamespace(content="Mock answer from selected material.")
        if "quiz items" in human:
            items = [{"question": f"Question {i}?", "options": ["A", "B", "C", "D"],
                      "correct_index": 0, "explanation": "A is the correct answer."} for i in range(3)]
        else:
            items = [{"front": f"Concept {i}", "back": f"Definition {i}"} for i in range(3)]
        return SimpleNamespace(content=json.dumps({"items": items}))

def module(name, **attributes):
    instance = ModuleType(name)
    instance.__dict__.update(attributes)
    return instance

class StudyToolsTest(unittest.TestCase):
    def test_complete_flow(self):
        old_cwd = Path.cwd()
        with tempfile.TemporaryDirectory() as temp:
            os.chdir(temp)
            try:
                mocks = {
                    "langchain_core.documents": module("langchain_core.documents", Document=FakeDocument),
                    "langchain_text_splitters": module("langchain_text_splitters", RecursiveCharacterTextSplitter=FakeSplitter),
                    "langchain_ollama": module("langchain_ollama", OllamaEmbeddings=FakeModel, ChatOllama=FakeModel),
                    "langchain_chroma": module("langchain_chroma", Chroma=FakeVectorStore),
                }
                with patch.dict(sys.modules, mocks), patch.dict(os.environ, {
                    "UPLOAD_DIR": str(Path(temp) / "uploads"),
                    "CHROMA_PATH": str(Path(temp) / "chroma"),
                }):
                    from app.main import app
                    from app.services import stats_service, rag_service
                    with patch.object(stats_service, "DB_PATH", Path(temp) / "stats.db"), TestClient(app) as client:
                        self.assertEqual(client.get("/api/health").status_code, 200)
                        a = client.post("/api/documents/upload", files={"file": ("alpha.txt", b"ALPHA study material")})
                        b = client.post("/api/documents/upload", files={"file": ("beta.txt", b"BETA study material")})
                        self.assertEqual(a.status_code, 200, a.text)
                        self.assertEqual(b.status_code, 200, b.text)
                        aid, bid = a.json()["document"]["id"], b.json()["document"]["id"]
                        self.assertEqual(len(client.get("/api/documents/").json()["documents"]), 2)
                        self.assertEqual(client.post("/api/chat/", json={"question":"Explain", "document_ids":[aid]}).status_code, 200)
                        self.assertIn("ALPHA", FakeModel.prompts[-1])
                        self.assertNotIn("BETA", FakeModel.prompts[-1])
                        config = {"document_ids":[aid], "count":3, "difficulty":"Easy"}
                        quiz_response = client.post("/api/quiz/generate", json=config)
                        self.assertEqual(quiz_response.status_code, 200, quiz_response.text)
                        quiz = quiz_response.json()
                        self.assertEqual(len(quiz["questions"]), 3)
                        self.assertNotIn("correct_index", quiz["questions"][0])
                        self.assertNotIn("BETA", FakeModel.prompts[-1])
                        payload = {"quiz_id":quiz["quiz_id"], "answers":[0,0,0]}
                        self.assertEqual(client.post("/api/quiz/submit", json=payload).json()["score"], 100)
                        self.assertEqual(client.post("/api/quiz/submit", json={**payload,"answers":[1,1,1]}).json()["score"], 100)
                        second = client.post("/api/quiz/generate", json=config).json()
                        self.assertEqual(client.post("/api/quiz/submit", json={"quiz_id":second["quiz_id"],"answers":[1,1,1]}).json()["score"], 0)
                        flashcards = client.post("/api/flashcards/generate", json=config)
                        self.assertEqual(len(flashcards.json()["cards"]), 3)
                        self.assertNotIn("BETA", FakeModel.prompts[-1])
                        self.assertEqual(client.post("/api/quiz/generate", json={**config, "document_ids":[]}).status_code, 422)
                        session = "11111111-1111-4111-8111-111111111111"
                        for seconds in [30, 45, 30]:
                            self.assertEqual(client.post("/api/stats/study-time", json={"session_id":session,"seconds":seconds}).status_code, 200)
                        self.assertEqual(client.get("/api/stats").json(), {
                            "ai_questions":1,"quizzes_completed":2,"average_quiz_score":50.0,"study_seconds":45
                        })
                        alpha_file = rag_service.UPLOAD_DIR / next(
                            x["stored_file"] for x in rag_service.load_document_registry() if x["id"] == aid)
                        self.assertTrue(alpha_file.is_file())
                        self.assertEqual(client.delete(f"/api/documents/{aid}").status_code, 200)
                        self.assertFalse(alpha_file.exists())
                        self.assertFalse(rag_service.vector_store.get(where={"document_id":aid},include=["documents"])["documents"])
                        self.assertEqual(client.get("/api/documents/").json()["documents"][0]["id"], bid)
                        self.assertEqual(client.post("/api/quiz/generate", json=config).status_code, 400)
                        self.assertEqual(client.delete(f"/api/documents/{aid}").status_code, 404)
            finally:
                os.chdir(old_cwd)

if __name__ == "__main__":
    unittest.main()
