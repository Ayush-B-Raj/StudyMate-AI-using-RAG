from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from app.services.rag_service import ask_question
from app.services.stats_service import record_question

router = APIRouter(prefix="/api/chat", tags=["AI Assistant"])

class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)
    document_ids: list[str] | None = None

@router.post("/")
def chat(request: ChatRequest):
    try:
        if not request.question.strip():
            raise ValueError("Please enter a question.")
        result = ask_question(request.question.strip(), request.document_ids)
        record_question()
        return result
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception as error:
        raise HTTPException(status_code=500, detail=f"AI assistant error: {error}")
