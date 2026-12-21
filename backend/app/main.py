from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.api.routes import documents, chat, study_tools

app = FastAPI(title="StudyMate AI", description="AI-powered study material assistant", version="2.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.include_router(documents.router)
app.include_router(chat.router)
app.include_router(study_tools.router)

@app.get("/")
async def home():
    return {"message": "Welcome to StudyMate AI", "status": "Running"}

@app.get("/api/health")
async def health():
    return {"status": "healthy", "application": "StudyMate AI"}
