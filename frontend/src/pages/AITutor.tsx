
import { useEffect, useState } from "react";
import {
  Bot,
  Send,
  User,
  FileText,
  Sparkles,
  LoaderCircle,
  BookOpen,
  MessageSquare,
} from "lucide-react";

import { askAI, getDocuments, apiError } from "../services/api";
import "./AITutor.css";

interface StudyDocument {
  id: string;
  name: string;
  type: string;
  pages: number;
  chunks: number;
}

interface Source {
  document_id: string;
  document: string;
  page: number;
}

interface Message {
  role: "user" | "assistant";
  content: string;
  sources?: Source[];
}

export default function AITutor({ onAnswered }: { onAnswered: () => void }) {
  const [documents, setDocuments] = useState<StudyDocument[]>([]);
  const [selectedDocument, setSelectedDocument] = useState("all");
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [messages, setMessages] = useState<Message[]>([
    {
      role: "assistant",
      content:
        "Hello! I'm your StudyMate AI tutor. Upload your study materials and ask me anything about them. I'll help you understand difficult topics and prepare for exams.",
    },
  ]);

  useEffect(() => {
    getDocuments()
      .then(setDocuments)
      .catch(() => {
        setError("Could not load documents. Check your backend server.");
      });
  }, []);

  const sendMessage = async () => {
    const text = question.trim();

    if (!text || loading) return;

    setError("");
    setQuestion("");

    setMessages((previous) => [
      ...previous,
      { role: "user", content: text },
    ]);

    setLoading(true);

    try {
      const response = await askAI(text, selectedDocument === "all" ? undefined : [selectedDocument]);
      onAnswered();

      setMessages((previous) => [
        ...previous,
        {
          role: "assistant",
          content: response.answer,
          sources: response.sources || [],
        },
      ]);
    } catch (err: unknown) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ai-tutor-page">
      <div className="tutor-heading">
        <div>
          <div className="tutor-eyebrow">
            <Sparkles size={15} /> YOUR PERSONAL AI TUTOR
          </div>
          <h1>AI Tutor</h1>
          <p>Learn smarter with your own study materials.</p>
        </div>

        <div className="tutor-status">
          <span className="status-dot" />
          AI Assistant
        </div>
      </div>

      <div className="tutor-workspace">
        <aside className="tutor-sidebar">
          <div className="tutor-sidebar-title">
            <BookOpen size={18} />
            <span>Your Materials</span>
          </div>

          <button
            className={`document-option ${
              selectedDocument === "all" ? "active" : ""
            }`}
            onClick={() => setSelectedDocument("all")}
          >
            <FileText size={17} />
            <span>All Documents</span>
          </button>

          {documents.map((document) => (
            <button
              key={document.id}
              className={`document-option ${
                selectedDocument === document.id ? "active" : ""
              }`}
              onClick={() => setSelectedDocument(document.id)}
            >
              <FileText size={17} />
              <span>{document.name}</span>
            </button>
          ))}

          <div className="document-count">
            <BookOpen size={15} />
            {documents.length} documents uploaded
          </div>
        </aside>

        <section className="chat-panel">
          <div className="chat-header">
            <div className="chat-header-icon">
              <Bot size={22} />
            </div>

            <div>
              <h3>StudyMate Assistant</h3>
              <p>Powered by Ollama · Document-based RAG</p>
            </div>
          </div>

          <div className="chat-messages">
            {messages.map((message, index) => (
              <div
                key={index}
                className={`message-row ${message.role}`}
              >
                <div className="message-avatar">
                  {message.role === "assistant" ? (
                    <Bot size={18} />
                  ) : (
                    <User size={18} />
                  )}
                </div>

                <div className="message-content">
                  <div className="message-author">
                    {message.role === "assistant"
                      ? "StudyMate AI"
                      : "You"}
                  </div>

                  <div className="message-bubble">
                    {message.content}
                  </div>

                  {message.sources && message.sources.length > 0 && (
                    <div className="message-sources">
                      <strong>
                        <FileText size={14} /> Sources
                      </strong>

                      {message.sources.map((source, sourceIndex) => (
                        <div key={sourceIndex} className="source-item">
                          <span>{source.document}</span>
                          <span>Page {source.page}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div className="message-row assistant">
                <div className="message-avatar">
                  <Bot size={18} />
                </div>

                <div className="message-content">
                  <div className="message-author">StudyMate AI</div>
                  <div className="typing-indicator">
                    <LoaderCircle className="spin" size={17} />
                    Thinking about your question...
                  </div>
                </div>
              </div>
            )}

            <div />
          </div>

          {error && (
            <div className="tutor-error">
              {error}
            </div>
          )}

          <div className="chat-input-area">
            <div className="chat-input-box">
              <textarea
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ask anything about your study materials..."
                rows={2}
                onKeyDown={(event) => {
                  if (
                    event.key === "Enter" &&
                    !event.shiftKey
                  ) {
                    event.preventDefault();
                    sendMessage();
                  }
                }}
              />

              <button
                className="send-button"
                onClick={sendMessage}
                disabled={!question.trim() || loading}
                aria-label="Send message"
              >
                <Send size={18} />
              </button>
            </div>

            <p className="input-hint">
              <MessageSquare size={13} />
              Press Enter to send · Shift + Enter for a new line
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
