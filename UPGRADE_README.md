# StudyMate AI — complete upgrade

This contains the complete backend and frontend source from your supplied RAG project, with the requested new features integrated.

## Upgrade your working project (recommended)

1. Stop FastAPI and Vite with Ctrl+C.
2. Back up your existing StudyMate-AI folder, especially backend/data.
3. Extract this archive to a temporary folder.
4. Open its StudyMate-AI folder. Copy the backend and frontend folders into your existing StudyMate-AI folder. Merge folders and replace matching source files. Do not delete or replace your existing project folder.
5. Keep your existing backend/.venv, backend/.env, backend/data and frontend/node_modules. This archive deliberately contains no virtual environment, credentials, dependency installation, indexed documents or original uploads.

The original ChromaDB collection name and data paths are unchanged, so existing indexed documents should remain available when running from the existing backend directory.

## Start the backend

Open a PowerShell terminal in your existing StudyMate-AI folder:

```powershell
cd backend
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn app.main:app --reload
```

Ensure the local Ollama application is running. In another terminal, check your installed models:

```powershell
ollama list
```

If the models you used previously are missing:

```powershell
ollama pull qwen2.5:1.5b
ollama pull nomic-embed-text
```

API documentation: http://127.0.0.1:8000/docs

## Start the frontend

In a second PowerShell terminal, starting in the project root:

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173.

If setting up a fresh copy instead, first run `python -m venv .venv` inside backend and then activate it. A fresh copy has an empty library.

## How to test

1. Upload two files containing clearly different topics through My Materials.
2. Open AI Tutor, select one of the files, and ask a question. Sources should be limited to that file.
3. Open Quiz Generator. Check only the file or files you want. Choose 3 or 5 questions and difficulty, and click Generate quiz.
4. Select an answer for every question. Click Submit quiz. You will see the score, answers, and explanations. Answers are graded and stored on the server, not accepted as a client-provided score.
5. Open Flashcards. Select the desired files, select a count and difficulty, and click Generate flashcards. Click the card to switch between question and answer.
6. Open Dashboard. Verify AI questions, Average quiz score, and Study time.
7. Open My Materials and use a document's trash button. Confirm deletion and check it disappears. It will also be removed from the ChromaDB collection, so future generated material and chat cannot retrieve its chunks.
8. Restart frontend and backend. Dashboard statistics and quiz scores should remain.

## Dashboard measurements

- AI questions counts successful chat API responses after this upgrade.
- Average quiz score is the arithmetic mean of submitted quiz percentages, not the number of correct answers across all questions. Each generated quiz can be scored only once. Before taking a quiz, the score appears as "--".
- Study time estimates foreground time spent in AI Tutor, Quiz Generator and Flashcards. It pauses if the tab is hidden, unfocused or idle for two minutes. Time is sent to the backend every 15 seconds and when leaving a study page. An interrupted connection or sudden browser close can lose unsent time.
- Data lives in backend/data/studymate_stats.db, created automatically. No external database service is necessary.
- Previous chat questions and scores are not retroactively available. The app is a local single-student workspace, not a multi-user authentication system.

## Important notes

- Older uploaded documents have ChromaDB identifiers but no stored physical upload filename, so their registry and vector records are removed but the original upload file is retained rather than guessing which file belongs to that document. New uploads record the stored filename and remove the physical file on deletion.
- Quiz and flashcard prompts use only indexed excerpts from the documents selected; for long documents, excerpts are sampled rather than using the full text. AI can still produce imperfect content. The small local model may return fewer valid items; the interface reports the actual count. Try 3 or 5 questions first, and allow several minutes.
- The existing PDF text extraction does not perform OCR on image-only PDFs.
- Generated quiz results are retained for statistics even if source documents are deleted. Unsubmitted quiz and flashcard UI state is maintained during navigation but is not restored after a full browser refresh.
- Frontend calls the original local API at http://127.0.0.1:8000/api. No cloud AI credits are necessary when using local Ollama.

## Changed/new source files

Backend:
- app/main.py
- app/api/routes/documents.py
- app/api/routes/chat.py
- app/api/routes/study_tools.py (new)
- app/services/rag_service.py
- app/services/stats_service.py (new)
- requirements.txt (includes python-docx and langchain-text-splitters)
- tests/test_study_tools.py (new offline test)

Frontend:
- src/App.tsx
- src/pages/AITutor.tsx
- src/pages/StudyTools.tsx (new)
- src/pages/StudyTools.css (new)
- src/services/api.ts
- src/services/useStudyTime.ts (new)
- tsconfig.app.json and tsconfig.node.json (compatible with the original TypeScript 5.7 compiler)

The remaining source and styling were preserved from the uploaded project.

## Verification

Python syntax checks, TypeScript project type checks, and the offline backend API integration test passed in the development environment. The integration test uses mock vector storage and a mock local model, so it does not verify actual Ollama outputs, latency, or ChromaDB persistence. It verifies API wiring, filtering, quiz grading/repeated submission, stats calculation, and deletion behavior with the mocks.

To repeat the offline test from backend:

```powershell
python -m unittest discover -s tests -v
```

To repeat the frontend type check from frontend:

```powershell
npx tsc -b
```
