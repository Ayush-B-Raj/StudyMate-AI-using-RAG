import axios from "axios";

export interface StudyDocument {
  id: string;
  name: string;
  type: string;
  pages: number;
  chunks: number;
}
export interface Stats {
  ai_questions: number;
  average_quiz_score: number | null;
  quizzes_completed: number;
  study_seconds: number;
}
export interface Source {
  document_id: string;
  document: string;
  page: number;
}
export type Difficulty = "Easy" | "Medium" | "Hard";
export interface GenerateRequest {
  document_ids: string[];
  count: number;
  difficulty: Difficulty;
}
export interface Question {
  question: string;
  options: string[];
}
export interface Quiz {
  quiz_id: string;
  questions: Question[];
}
export interface QuizReview extends Question {
  correct_index: number;
  selected_index: number;
  explanation: string;
  is_correct: boolean;
}
export interface QuizResult {
  quiz_id: string;
  correct: number;
  total: number;
  score: number;
  review: QuizReview[];
}
export interface Flashcard {
  front: string;
  back: string;
}

export const API_URL = "http://127.0.0.1:8000/api";
const API = axios.create({ baseURL: API_URL, timeout: 600000 });

export function apiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const detail = error.response?.data?.detail;
    if (typeof detail === "string") return detail;
    if (error.code === "ECONNABORTED") return "The AI request timed out. Try fewer items.";
    if (!error.response) return "Cannot reach the backend. Check FastAPI and Ollama.";
  }
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}

export async function uploadDocument(file: File) {
  const form = new FormData();
  form.append("file", file);
  return (await API.post<{ document: StudyDocument; message: string }>("/documents/upload", form)).data;
}

export async function getDocuments() {
  return (await API.get<{ documents: StudyDocument[] }>("/documents/")).data.documents;
}

export async function deleteDocument(id: string) {
  return (await API.delete<{ message: string }>("/documents/" + encodeURIComponent(id))).data;
}

export async function askAI(question: string, document_ids?: string[]) {
  return (await API.post<{ answer: string; sources: Source[] }>("/chat/", { question, document_ids })).data;
}

export async function generateQuiz(request: GenerateRequest) {
  return (await API.post<Quiz>("/quiz/generate", request)).data;
}

export async function submitQuiz(quiz_id: string, answers: number[]) {
  return (await API.post<QuizResult>("/quiz/submit", { quiz_id, answers })).data;
}

export async function generateFlashcards(request: GenerateRequest) {
  return (await API.post<{ cards: Flashcard[] }>("/flashcards/generate", request)).data.cards;
}

export async function getStats() {
  return (await API.get<Stats>("/stats", { timeout: 15000 })).data;
}

export async function saveStudyTime(session_id: string, seconds: number) {
  return (await API.post<Stats>("/stats/study-time", { session_id, seconds }, { timeout: 10000 })).data;
}

export default API;
