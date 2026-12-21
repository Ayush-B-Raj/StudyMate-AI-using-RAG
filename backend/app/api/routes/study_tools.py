from typing import Literal
from uuid import UUID
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from app.services.rag_service import generate_study_content
from app.services.stats_service import get_stats, grade_quiz, save_quiz, record_study

router = APIRouter(prefix="/api", tags=["Study Tools"])

class GenerateRequest(BaseModel):
    document_ids: list[str] = Field(min_length=1, max_length=20)
    count: int = Field(default=5, ge=1, le=20)
    difficulty: Literal["Easy", "Medium", "Hard"] = "Medium"

class QuizSubmit(BaseModel):
    quiz_id: UUID
    answers: list[int] = Field(min_length=1, max_length=20)

class StudyTimeRequest(BaseModel):
    session_id: UUID
    seconds: int = Field(ge=0, le=86400)

@router.post("/quiz/generate")
def generate_quiz(req: GenerateRequest):
    try:
        questions = generate_study_content(req.document_ids, req.count, "quiz", req.difficulty)
        quiz_id = save_quiz(questions)
        return {"quiz_id": quiz_id, "questions": [
            {"question": q["question"], "options": q["options"]} for q in questions
        ]}
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Quiz generation failed: {error}")

@router.post("/quiz/submit")
def submit_quiz(req: QuizSubmit):
    try:
        return grade_quiz(str(req.quiz_id), req.answers)
    except LookupError as error:
        raise HTTPException(status_code=404, detail=str(error))
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))

@router.post("/flashcards/generate")
def generate_flashcards(req: GenerateRequest):
    try:
        return {"cards": generate_study_content(req.document_ids, req.count, "flashcards", req.difficulty)}
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"Flashcard generation failed: {error}")

@router.get("/stats")
def stats():
    return get_stats()

@router.post("/stats/study-time")
def study_time(req: StudyTimeRequest):
    record_study(str(req.session_id), req.seconds)
    return get_stats()
