# StudyMate AI — RAG-Powered Study Assistant

[![Python](https://img.shields.io/badge/Python-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Ollama](https://img.shields.io/badge/Ollama-Local%20AI-black)](https://ollama.com/)
[![ChromaDB](https://img.shields.io/badge/ChromaDB-Vector%20Database-orange)](https://www.trychroma.com/)
[![SQLite](https://img.shields.io/badge/SQLite-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org/)

StudyMate AI is a full-stack, AI-powered learning platform that transforms personal study materials into an interactive learning experience. It uses **Retrieval-Augmented Generation (RAG)** and locally hosted language models to answer questions, generate practice quizzes, create flashcards, and track learning progress.

The application is designed to help students study from their own documents rather than relying solely on general-purpose AI responses. Its local-first architecture allows AI processing and document storage to remain on the user's computer without requiring a paid cloud LLM API.

## Features

| Feature | Description |
| --- | --- |
| AI Tutor | Ask questions about uploaded study materials and receive answers with document and page references. |
| Document Management | Upload, view, and delete PDF, DOCX, and TXT documents. |
| Document-Specific Retrieval | Select a particular document or search across the entire study library. |
| Quiz Generator | Generate multiple-choice quizzes from one or more selected documents with configurable difficulty and question count. |
| Quiz Evaluation | Submit answers, receive a percentage score, and review correct answers and explanations. |
| Flashcards | Generate question-and-answer revision cards from selected documents, flip them, and navigate through the deck. |
| Learning Dashboard | View uploaded document count, successful AI question requests, average quiz score, and active study time. |
| Persistent Progress | Save completed quiz results and learning statistics using SQLite. |
| Local AI | Run generation and embeddings through Ollama without requiring a cloud API key. |

## How It Works

1. A student uploads a study document through the React interface.
2. The FastAPI backend extracts readable text and splits it into overlapping chunks.
3. Ollama generates vector embeddings using `nomic-embed-text`.
4. ChromaDB stores the embeddings, text chunks, and document metadata.
5. When a student asks a question, the system retrieves relevant chunks from the selected study materials.
6. The local language model receives the retrieved context and generates a grounded answer with source references.
7. Quiz and flashcard generation use excerpts sampled only from the selected documents. Quiz results and study activity are recorded in SQLite.

### System Architecture

```mermaid
flowchart TD
    U["Student"] --> F["React + TypeScript"]
    F --> A["FastAPI REST API"]
    A --> D["Document processing"]
    D --> T["Text extraction and chunking"]
    T --> E["Ollama embeddings"]
    E --> V[("ChromaDB")]
    A --> Q["AI Tutor"]
    Q --> R["Relevant chunk retrieval"]
    R --> V
    V --> C["Retrieved context"]
    C --> L["Ollama LLM"]
    A --> G["Quiz and flashcard generation"]
    G --> V
    G --> L
    L --> A
    A --> F
    A --> S[("SQLite progress database")]
```

## Technology Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, CSS, Lucide React, Axios |
| Backend | Python, FastAPI, Uvicorn, Pydantic |
| RAG orchestration | LangChain, recursive character text splitting |
| Language model | Ollama (`qwen2.5:1.5b` by default) |
| Embeddings | Ollama (`nomic-embed-text`) |
| Vector database | ChromaDB |
| Progress database | SQLite |
| Document processing | pypdf, python-docx |

## Project Structure

```text
StudyMate-AI/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── api/
│   │   │   └── routes/
│   │   │       ├── documents.py
│   │   │       ├── chat.py
│   │   │       └── study_tools.py
│   │   └── services/
│   │       ├── rag_service.py
│   │       └── stats_service.py
│   ├── tests/
│   │   └── test_study_tools.py
│   └── requirements.txt
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── AITutor.tsx
│   │   │   └── StudyTools.tsx
│   │   ├── services/
│   │   │   ├── api.ts
│   │   │   └── useStudyTime.ts
│   │   ├── App.tsx
│   │   └── App.css
│   ├── package.json
│   └── vite.config.ts
└── .gitignore
```

The backend creates its local `data/` directory automatically. It contains uploaded documents, the ChromaDB index, document metadata and `studymate_stats.db`.

## Installation and Setup

### Prerequisites

- Git
- Python 3.11 or later (Python 3.11 recommended)
- Node.js and npm
- [Ollama](https://ollama.com/download)

### 1. Clone the repository

```powershell
git clone https://github.com/Ayush-B-Raj/StudyMate-AI-using-RAG.git
cd StudyMate-AI-using-RAG
```

If the repository contains an additional `StudyMate-AI` directory, enter it first. The remaining commands assume that the current directory contains the `backend` and `frontend` folders.

### 2. Prepare Ollama

Install and start Ollama. Download the default language and embedding models:

```powershell
ollama pull qwen2.5:1.5b
ollama pull nomic-embed-text
ollama list
```

The backend expects Ollama at `http://localhost:11434`. If it is not already running, start it with `ollama serve` in a separate terminal.

### 3. Set up the backend

From the project directory, open a PowerShell terminal:

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload
```

- REST API: [http://127.0.0.1:8000](http://127.0.0.1:8000)
- Interactive Swagger documentation: [http://127.0.0.1:8000/docs](http://127.0.0.1:8000/docs)
- Health check: [http://127.0.0.1:8000/api/health](http://127.0.0.1:8000/api/health)

Optional: to use a different installed Ollama language model, set the environment variable in the backend terminal before starting Uvicorn:

```powershell
$env:LLM_MODEL = "llama3.2:3b"
```

Keep the embedding model unchanged for an existing vector index unless you plan to rebuild the index.

### 4. Set up the frontend

Open a second terminal in the project directory:

```powershell
cd frontend
npm install
npm run dev
```

Visit [http://localhost:5173](http://localhost:5173) in your browser.

Keep the frontend, backend and Ollama running while using the application.

## API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check backend availability |
| POST | `/api/documents/upload` | Upload and index a document |
| GET | `/api/documents/` | List indexed study materials |
| DELETE | `/api/documents/{document_id}` | Remove a study document |
| POST | `/api/chat/` | Ask the AI Tutor a question |
| POST | `/api/quiz/generate` | Generate a document-based quiz |
| POST | `/api/quiz/submit` | Grade and save a completed quiz |
| POST | `/api/flashcards/generate` | Generate revision flashcards |
| GET | `/api/stats` | Retrieve dashboard metrics |
| POST | `/api/stats/study-time` | Record active study time |

## How to Use

1. Upload your notes or learning materials from **My Materials**.
2. Open **AI Tutor** and choose a document or search across all documents.
3. Ask questions about your study content.
4. Use **Quiz Generator** to select documents, choose a difficulty, generate questions, and submit your answers.
5. Use **Flashcards** to generate revision cards and reveal their answers.
6. View your accumulated learning statistics on the **Dashboard**.

Quiz scores are calculated on the server. The average quiz score is the mean of completed quiz percentages. Study time estimates active foreground usage of the AI Tutor, Quiz Generator, and Flashcards sections.

<!--
Optional: add your own application screenshots to a screenshots/ folder next to this README.
Then uncomment and update the image links below.

## Screenshots

![Dashboard](screenshots/dashboard.png)
![AI Tutor](screenshots/ai-tutor.png)
![Quiz Generator](screenshots/quiz-generator.png)
![Flashcards](screenshots/flashcards.png)
-->

## Testing

Run the offline API integration test from the backend directory:

```powershell
python -m unittest discover -s tests -v
```

The test uses mock AI and vector-store implementations to verify document selection, quiz scoring, statistics and deletion logic without requiring a running Ollama model.

Run the frontend type check from the frontend directory:

```powershell
npx tsc -b
```

For end-to-end verification, run Ollama and both servers, upload two documents on different subjects, and test selected-document questions, quizzes and flashcards.

## Current Limitations

- Scanned and image-only PDFs require OCR, which is not yet implemented.
- AI-generated study content may be imperfect. Small local models may take longer or generate fewer valid items than requested.
- Large documents are sampled during quiz and flashcard generation rather than included in full.
- Earlier uploads created before the file-mapping upgrade may retain their original physical files when deleted; their registry and vector records are still removed.
- The current implementation is a local single-student workspace without user authentication. It is not intended for public deployment without additional security and access controls.

## Future Enhancements

- Persistent AI Tutor conversation history
- Quiz history and detailed performance analytics
- Saved flashcard decks and spaced repetition
- AI-generated document summaries
- OCR support for scanned PDFs and images
- User accounts and personalized study profiles
- Mobile-friendly installable web application (PWA) and secure deployment

## Developer

**Ayush B Raj**

MCA | Python | Artificial Intelligence | Machine Learning | Full-Stack Development

[GitHub — Ayush-B-Raj](https://github.com/Ayush-B-Raj)

---

Built to explore the practical application of Retrieval-Augmented Generation, local language models, vector search, and full-stack development in education.
