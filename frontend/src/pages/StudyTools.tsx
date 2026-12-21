import { useState } from "react";
import { BookOpen, ChevronLeft, ChevronRight, ClipboardList, Layers, LoaderCircle, RotateCcw, Sparkles } from "lucide-react";
import { apiError, generateQuiz, submitQuiz, generateFlashcards } from "../services/api";
import type { Difficulty, GenerateRequest, StudyDocument, Quiz, QuizResult, Flashcard } from "../services/api";
import "./StudyTools.css";

interface SettingsProps {
  documents: StudyDocument[];
  kind: "quiz" | "flashcards";
  busy: boolean;
  onGenerate: (request: GenerateRequest) => void;
}

function GeneratorSettings({ documents, kind, busy, onGenerate }: SettingsProps) {
  const [selected, setSelected] = useState<string[]>([]);
  const [count, setCount] = useState(5);
  const [difficulty, setDifficulty] = useState<Difficulty>("Medium");
  const valid = selected.filter(id => documents.some(doc => doc.id === id));
  const all = documents.length > 0 && valid.length === Math.min(20, documents.length);
  const label = kind === "quiz" ? "questions" : "flashcards";

  return (
    <section className="study-panel generator-settings">
      <div className="study-section-header">
        <div><h2>Select study materials</h2><p>AI will use only the documents you check.</p></div>
        <button className="text-btn" type="button" disabled={busy || !documents.length}
          onClick={() => setSelected(all ? [] : documents.slice(0, 20).map(doc => doc.id))}>
          {all ? "Clear selection" : documents.length > 20 ? "Select first 20" : "Select all"}
        </button>
      </div>
      <div className="study-document-list">
        {!documents.length && <div className="empty-state"><BookOpen size={20} /> Upload study materials first.</div>}
        {documents.map(doc => (
          <label className={`study-document ${valid.includes(doc.id) ? "selected" : ""}`} key={doc.id}>
            <input type="checkbox" checked={valid.includes(doc.id)}
              disabled={busy || (!valid.includes(doc.id) && valid.length >= 20)}
              onChange={event => {
                setSelected(event.target.checked ? [...valid, doc.id] : valid.filter(id => id !== doc.id));
              }} />
            <div><strong>{doc.name}</strong><small>{doc.type} · {doc.pages} pages</small></div>
          </label>
        ))}
      </div>
      <p className="selection-count">{valid.length} selected (up to 20)</p>
      <div className="study-controls">
        <label>Number of {label}
          <select value={count} disabled={busy} onChange={event => setCount(Number(event.target.value))}>
            {[3, 5, 10, 15, 20].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        <label>Difficulty
          <select disabled={busy} value={difficulty} onChange={event => setDifficulty(event.target.value as Difficulty)}>
            {["Easy", "Medium", "Hard"].map(level => <option key={level}>{level}</option>)}
          </select>
        </label>
      </div>
      <button className="primary-btn" disabled={!valid.length || busy}
        onClick={() => onGenerate({ document_ids: valid, count, difficulty })}>
        {busy ? <LoaderCircle className="study-spin" size={17} /> : <Sparkles size={17} />}
        {busy ? "Generating with Ollama..." : kind === "quiz" ? "Generate quiz" : "Generate flashcards"}
      </button>
      {busy && <p className="study-hint" role="status">Local generation can take several minutes. Keep this page open.</p>}
      {!busy && <p className="study-hint">For your first attempt, try 3–5 items. The local model may return fewer usable items.</p>}
    </section>
  );
}

export function QuizGenerator({ documents, onCompleted }: { documents: StudyDocument[]; onCompleted: () => void }) {
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [result, setResult] = useState<QuizResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const answered = answers.filter(answer => answer >= 0).length;

  async function generate(request: GenerateRequest) {
    if (quiz && !result && !window.confirm("Replace this unfinished quiz?")) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const next = await generateQuiz(request);
      setQuiz(next);
      setAnswers(next.questions.map(() => -1));
      setResult(null);
      if (next.questions.length < request.count) setNotice(`Ollama returned ${next.questions.length} usable questions instead of ${request.count}.`);
    } catch (err) { setError(apiError(err)); }
    finally { setBusy(false); }
  }

  async function submit() {
    if (!quiz || answered !== quiz.questions.length || sending || result) return;
    setSending(true); setError("");
    try {
      const graded = await submitQuiz(quiz.quiz_id, answers);
      setResult(graded);
      onCompleted();
    } catch (err) { setError(apiError(err)); }
    finally { setSending(false); }
  }

  return (
    <section className="content-page study-page">
      <div className="page-title-row"><div><div className="eyebrow"><ClipboardList size={16} /> PRACTICE</div>
        <h1>Quiz Generator</h1><p>Test your knowledge using your own study materials.</p></div></div>
      <GeneratorSettings documents={documents} kind="quiz" busy={busy || sending} onGenerate={generate} />
      {error && <div className="study-error" role="alert">{error}</div>}
      {notice && <p className="study-hint" role="status">{notice}</p>}
      {quiz && (
        <section className="study-panel quiz-panel">
          <div className="study-section-header">
            <h2>{result ? "Quiz results" : "Your practice quiz"}</h2>
            {!result && <span className="study-hint">{answered} / {quiz.questions.length} answered</span>}
          </div>
          {result ? (
            <div className="quiz-score" role="status">
              <strong>{result.score.toFixed(1)}%</strong>
              <span>{result.correct} of {result.total} correct · Saved to your dashboard</span>
            </div>
          ) : <progress className="study-progress" value={answered} max={quiz.questions.length} />}
          {quiz.questions.map((question, index) => {
            const review = result?.review[index];
            return <fieldset className="quiz-question" key={index}>
              <legend>{index + 1}. {question.question}</legend>
              <div className="quiz-options">
                {question.options.map((option, optionIndex) => {
                  const chosen = answers[index] === optionIndex;
                  const status = review ? review.correct_index === optionIndex ? "correct" :
                    chosen ? "incorrect" : "" : chosen ? "selected" : "";
                  return <label className={`quiz-option ${status}`} key={optionIndex}>
                    <input type="radio" name={"question-" + index} value={optionIndex} checked={chosen}
                      disabled={!!result || busy || sending}
                      onChange={() => setAnswers(previous => previous.map((a, i) => i === index ? optionIndex : a))} />
                    <span>{String.fromCharCode(65 + optionIndex)}. {option}</span>
                    {review?.correct_index === optionIndex && <small>Correct answer</small>}
                    {review && chosen && !review.is_correct && <small>Your answer</small>}
                  </label>;
                })}
              </div>
              {review && <p className="quiz-explanation"><strong>{review.is_correct ? "Correct!" : "Incorrect."}</strong> {review.explanation}</p>}
            </fieldset>;
          })}
          {!result && <button className="primary-btn" disabled={answered !== quiz.questions.length || busy || sending} onClick={submit}>
            {sending ? "Saving result..." : "Submit quiz"}
          </button>}
          {result && <button className="secondary-btn" onClick={() => { setQuiz(null); setResult(null); setAnswers([]); setNotice(""); setError(""); }}>
            <RotateCcw size={16} /> New quiz
          </button>}
        </section>
      )}
    </section>
  );
}

export function Flashcards({ documents }: { documents: StudyDocument[] }) {
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function generate(request: GenerateRequest) {
    setBusy(true); setError(""); setNotice("");
    try {
      const next = await generateFlashcards(request);
      setCards(next); setIndex(0); setFlipped(false);
      if (next.length < request.count) setNotice(`Ollama returned ${next.length} usable flashcards instead of ${request.count}.`);
    } catch (err) { setError(apiError(err)); }
    finally { setBusy(false); }
  }

  function move(next: number) {
    setIndex(next); setFlipped(false);
  }

  return (
    <section className="content-page study-page">
      <div className="page-title-row"><div><div className="eyebrow"><Layers size={16} /> REVISION</div>
        <h1>Flashcards</h1><p>Revise key concepts and test your memory.</p></div></div>
      <GeneratorSettings kind="flashcards" documents={documents} busy={busy} onGenerate={generate} />
      {error && <div className="study-error" role="alert">{error}</div>}
      {notice && <p className="study-hint" role="status">{notice}</p>}
      {cards.length > 0 && (
        <section className="study-panel flashcard-panel">
          <div className="study-section-header"><h2>Your flashcards</h2><span className="study-hint">Card {index + 1} of {cards.length}</span></div>
          <progress className="study-progress" value={index + 1} max={cards.length} />
          <button type="button" className={`revision-card ${flipped ? "flipped" : ""}`}
            onClick={() => setFlipped(!flipped)} aria-label={flipped ? "Show question" : "Reveal answer"}>
            <span>{flipped ? "ANSWER" : "QUESTION"}</span>
            <strong>{flipped ? cards[index].back : cards[index].front}</strong>
            <small>{flipped ? "Click to see the question" : "Click to reveal the answer"}</small>
          </button>
          <div className="flashcard-navigation">
            <button className="secondary-btn" disabled={index === 0 || busy} onClick={() => move(index - 1)}><ChevronLeft size={17} /> Previous</button>
            <button className="secondary-btn" disabled={busy} onClick={() => move(0)}><RotateCcw size={16} /> Restart</button>
            <button className="primary-btn" disabled={index === cards.length - 1 || busy} onClick={() => move(index + 1)}>Next <ChevronRight size={17} /></button>
          </div>
        </section>
      )}
    </section>
  );
}
