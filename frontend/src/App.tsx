
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  GraduationCap,
  LayoutDashboard,
  BookOpen,
  MessageCircle,
  ClipboardList,
  Layers,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  Plus,
  Upload,
  FileText,
  Brain,
  Target,
  Clock,
  ArrowUpRight,
  MoreHorizontal,
  Trash2,
  ChevronRight,
  Menu,
  X,
  Sparkles,
  BookMarked,
} from "lucide-react";

import "./App.css";
import AITutor from "./pages/AITutor";
import { uploadDocument, getDocuments, deleteDocument, getStats, apiError } from "./services/api";
import type { StudyDocument, Stats } from "./services/api";
import { QuizGenerator, Flashcards } from "./pages/StudyTools";
import { useStudyTime } from "./services/useStudyTime";

type Page =
  | "Dashboard"
  | "My Materials"
  | "AI Tutor"
  | "Quiz Generator"
  | "Flashcards"
  | "Settings";

type Material = {
  id: string;
  chunks: number;
  name: string;
  subject: string;
  pages: number;
  color: string;
  date: string;
};

const navigation: {
  name: Page;
  icon: typeof LayoutDashboard;
}[] = [
  { name: "Dashboard", icon: LayoutDashboard },
  { name: "My Materials", icon: BookOpen },
  { name: "AI Tutor", icon: MessageCircle },
  { name: "Quiz Generator", icon: ClipboardList },
  { name: "Flashcards", icon: Layers },
];

function App() {
  const [dark, setDark] = useState(true);
  const [page, setPage] = useState<Page>("Dashboard");
  const [materials, setMaterials] = useState<Material[]>([]);
  const [search, setSearch] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [stats, setStats] = useState<Stats | null>(null);
  const [statsError, setStatsError] = useState("");
  const [documentError, setDocumentError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [documentNotice, setDocumentNotice] = useState("");

  // Prevent a slower statistics request from overwriting a newer count.
  const updateStats = useCallback((next: Stats) => {
    setStats(previous => {
      if (!previous) return next;
      return {
        ai_questions: Math.max(previous.ai_questions, next.ai_questions),
        study_seconds: Math.max(previous.study_seconds, next.study_seconds),
        quizzes_completed: Math.max(previous.quizzes_completed, next.quizzes_completed),
        average_quiz_score: next.quizzes_completed >= previous.quizzes_completed
          ? next.average_quiz_score : previous.average_quiz_score,
      };
    });
    setStatsError("");
  }, []);

  const refreshStats = useCallback(() => {
    void getStats().then(updateStats).catch(error => setStatsError(apiError(error)));
  }, [updateStats]);

  useStudyTime(["AI Tutor", "Quiz Generator", "Flashcards"].includes(page), updateStats);

  useEffect(() => {
    if (page === "Dashboard") refreshStats();
  }, [page, refreshStats]);

  const fileInput = useRef<HTMLInputElement>(null);

  // Load real documents from the backend
  useEffect(() => {
    const loadDocuments = async () => {
      try {
        const documents = await getDocuments();

        const loadedMaterials: Material[] = documents.slice().reverse().map(
          (doc: StudyDocument) => ({
            id: doc.id,
            chunks: doc.chunks,
            name: doc.name,
            subject: doc.type || "Study Material",
            pages: doc.pages || 0,
            color: "purple",
            date: "Uploaded",
          })
        );

        setMaterials(loadedMaterials);
      } catch (error) {
        setDocumentError(apiError(error));
      } finally {
        setLoadingDocuments(false);
      }
    };

    loadDocuments();
  }, []);

  // Upload documents to FastAPI
  const uploadFiles = async (files: FileList | null) => {
    if (!files || files.length === 0 || uploading || deleting || loadingDocuments) return;

    setUploading(true);

    let successfulUploads = 0;
    const errors: string[] = [];

    try {
      for (const file of Array.from(files)) {
        try {
          const response = await uploadDocument(file);

          const doc = response.document;

          const newMaterial: Material = {
            id: doc.id,
            chunks: doc.chunks,
            name: doc.name || file.name,
            subject: doc.type || "Study Material",
            pages: doc.pages || 0,
            color: "purple",
            date: "Just now",
          };

          setMaterials((previous) => [
            newMaterial,
            ...previous,
          ]);

          successfulUploads++;
        } catch (error) {
          console.error(
            `Failed to upload ${file.name}:`,
            error
          );

          errors.push(file.name + ": " + apiError(error));
        }
      }

      setPage("My Materials");

      if (successfulUploads > 0 && errors.length === 0) {
        alert(
          `${successfulUploads} document(s) uploaded successfully!`
        );
      } else if (successfulUploads > 0) {
        alert(
          `${successfulUploads} uploaded successfully. Failed: ${errors.join(", ")}`
        );
      } else {
        alert(
          `Upload failed. Please check your backend server. Failed: ${errors.join(", ")}`
        );
      }
    } finally {
      setUploading(false);

      // Allow selecting the same file again
      if (fileInput.current) {
        fileInput.current.value = "";
      }
    }
  };

  const removeMaterial = async (material: Material) => {
    if (deleting || uploading || !window.confirm(`Delete "${material.name}" from StudyMate AI?`)) return;
    setDeleting(material.id);
    setDocumentError("");
    setDocumentNotice("");
    try {
      const response = await deleteDocument(material.id);
      setMaterials(previous => previous.filter(item => item.id !== material.id));
      setDocumentNotice(response.message);
    } catch (error) {
      setDocumentError(apiError(error));
    } finally {
      setDeleting(null);
    }
  };

  const studyDocuments: StudyDocument[] = materials.map(material => ({
    id: material.id, name: material.name, type: material.subject,
    pages: material.pages, chunks: material.chunks,
  }));
  const duration = stats
    ? `${Math.floor(stats.study_seconds / 3600)}h ${Math.floor((stats.study_seconds % 3600) / 60)}m`
      + (stats.study_seconds < 60 ? ` ${stats.study_seconds}s` : "")
    : "--";

  // Search documents
  const filteredMaterials = materials.filter((material) =>
    material.name.toLowerCase().includes(search.toLowerCase()) ||
    material.subject.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className={`app ${dark ? "dark" : "light"}`}>
      {mobileMenu && (
        <div
          className="mobile-overlay"
          onClick={() => setMobileMenu(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`sidebar ${
          mobileMenu ? "sidebar-open" : ""
        }`}
      >
        <div className="brand">
          <div className="brand-icon">
            <GraduationCap size={25} />
          </div>

          <div>
            <h2>
              StudyMate <span>AI</span>
            </h2>
            <p>Your learning companion</p>
          </div>

          <button
            className="mobile-close icon-btn"
            onClick={() => setMobileMenu(false)}
          >
            <X size={19} />
          </button>
        </div>

        <div className="nav-label">MENU</div>

        <nav className="navigation">
          {navigation.map(({ name, icon: Icon }) => (
            <button
              key={name}
              className={`nav-item ${
                page === name ? "active" : ""
              }`}
              onClick={() => {
                setPage(name);
                setMobileMenu(false);
              }}
            >
              <Icon size={19} />
              <span>{name}</span>

              {name === "AI Tutor" && (
                <span className="new-badge">AI</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-spacer" />

        <div className="sidebar-tip">
          <div className="tip-icon">
            <Sparkles size={19} />
          </div>

          <h3>Study smarter with AI</h3>

          <p>
            Upload your notes and let AI help you understand faster.
          </p>

          <button
            onClick={() => fileInput.current?.click()}
            disabled={uploading || !!deleting || loadingDocuments}
          >
            {uploading ? "Processing..." : "Upload materials"}
            <ArrowUpRight size={15} />
          </button>
        </div>

        <button
          className={`nav-item settings-link ${
            page === "Settings" ? "active" : ""
          }`}
          onClick={() => {
            setPage("Settings");
            setMobileMenu(false);
          }}
        >
          <Settings size={19} />
          <span>Settings</span>
        </button>

        <div className="profile">
          <div className="avatar">S</div>

          <div className="profile-info">
            <strong>Student</strong>
            <span>Free account</span>
          </div>

          <MoreHorizontal size={19} />
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-btn mobile-menu"
              onClick={() => setMobileMenu(true)}
            >
              <Menu size={21} />
            </button>

            <div className="breadcrumb">
              Workspace
              <ChevronRight size={14} />
              <strong>{page}</strong>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="search-box">
              <Search size={17} />

              <input
                placeholder="Search materials..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);

                  if (e.target.value) {
                    setPage("My Materials");
                  }
                }}
              />

              <kbd>⌘ K</kbd>
            </div>

            <button
              className="icon-btn theme-btn"
              title="Toggle theme"
              onClick={() => setDark(!dark)}
            >
              {dark ? (
                <Sun size={19} />
              ) : (
                <Moon size={19} />
              )}
            </button>

            <button
              className="icon-btn notification-btn"
              title="Notifications"
            >
              <Bell size={19} />
              <i />
            </button>
          </div>
        </header>

        <div className="page-container">
          {documentError && <div className="study-error" role="alert">{documentError}</div>}
          {documentNotice && page === "My Materials" && <div className="study-hint" role="status">{documentNotice}</div>}
          {loadingDocuments && <p className="study-hint">Loading study documents...</p>}
          {/* Dashboard */}
          {page === "Dashboard" && (
            <>
              <section className="welcome-section">
                <div>
                  <div className="eyebrow">
                    <Sparkles size={14} />
                    YOUR PERSONAL STUDY SPACE
                  </div>

                  <h1>
                    Good morning, <span>Student!</span>
                  </h1>

                  <p>
                    Ready to learn something new today? Let's make it productive.
                  </p>
                </div>

                <button
                  className="primary-btn"
                  onClick={() => fileInput.current?.click()}
                  disabled={uploading || !!deleting || loadingDocuments}
                >
                  <Plus size={18} />
                  {uploading ? "Processing..." : "Add material"}
                </button>
              </section>

              <section className="stats-grid">
                <StatCard
                  icon={<BookOpen />}
                  label="Study materials"
                  value={loadingDocuments ? "--" : String(materials.length)}
                  detail="Uploaded documents"
                  color="purple"
                />

                <StatCard
                  icon={<Brain />}
                  label="AI questions"
                  value={stats ? String(stats.ai_questions) : "--"}
                  detail="Questions answered"
                  color="blue"
                />

                <StatCard
                  icon={<Target />}
                  label="Average quiz score"
                  value={stats?.average_quiz_score != null ? stats.average_quiz_score.toFixed(1) + "%" : "--"}
                  detail={stats ? `${stats.quizzes_completed} completed` : "Loading"}
                  color="green"
                />

                <StatCard
                  icon={<Clock />}
                  label="Study time"
                  value={duration}
                  detail="Active learning time"
                  color="orange"
                />
              </section>

              {statsError && <div className="study-error" role="alert">{statsError} <button className="text-btn" onClick={refreshStats}>Retry</button></div>}
              <section className="hero-card">
                <div className="hero-content">
                  <div className="hero-tag">
                    <Sparkles size={14} />
                    AI POWERED LEARNING
                  </div>

                  <h2>
                    Your study materials.
                    <br />
                    Your personal AI tutor.
                  </h2>

                  <p>
                    Ask questions, understand difficult concepts and prepare
                    for exams with the help of AI.
                  </p>

                  <button
                    className="hero-btn"
                    onClick={() => setPage("AI Tutor")}
                  >
                    Start learning
                    <ArrowUpRight size={17} />
                  </button>
                </div>

                <div className="hero-illustration">
                  <div className="orbit orbit-one" />
                  <div className="orbit orbit-two" />

                  <div className="hero-book">
                    <BookMarked size={65} />
                  </div>

                  <div className="floating-icon float-one">
                    <Brain size={22} />
                  </div>

                  <div className="floating-icon float-two">
                    <Sparkles size={20} />
                  </div>

                  <div className="floating-icon float-three">
                    <FileText size={21} />
                  </div>
                </div>
              </section>

              <section className="quick-section">
                <div className="section-heading">
                  <div>
                    <h2>Quick actions</h2>
                    <p>What would you like to do today?</p>
                  </div>
                </div>

                <div className="quick-grid">
                  <QuickAction
                    icon={<Upload />}
                    title="Upload materials"
                    description="Add PDFs and notes"
                    color="purple"
                    onClick={() => fileInput.current?.click()}
                  />

                  <QuickAction
                    icon={<MessageCircle />}
                    title="Ask AI Tutor"
                    description="Get answers from your notes"
                    color="blue"
                    onClick={() => setPage("AI Tutor")}
                  />

                  <QuickAction
                    icon={<ClipboardList />}
                    title="Generate quiz"
                    description="Test your knowledge"
                    color="green"
                    onClick={() => setPage("Quiz Generator")}
                  />

                  <QuickAction
                    icon={<Layers />}
                    title="Create flashcards"
                    description="Remember key concepts"
                    color="orange"
                    onClick={() => setPage("Flashcards")}
                  />
                </div>
              </section>

              <section className="materials-section">
                <div className="section-heading">
                  <div>
                    <h2>Recent materials</h2>
                    <p>Your recently uploaded documents</p>
                  </div>

                  <button
                    className="text-btn"
                    onClick={() => setPage("My Materials")}
                  >
                    View all
                    <ArrowUpRight size={15} />
                  </button>
                </div>

                <MaterialList
                  materials={filteredMaterials.slice(0, 3)}
                />
              </section>
            </>
          )}

          {/* My Materials */}
          {page === "My Materials" && (
            <section className="content-page">
              <div className="page-title-row">
                <div>
                  <div className="eyebrow">YOUR LIBRARY</div>

                  <h1>My Materials</h1>

                  <p>
                    Manage all your study documents in one place.
                  </p>
                </div>

                <button
                  className="primary-btn"
                  onClick={() => fileInput.current?.click()}
                  disabled={uploading || !!deleting || loadingDocuments}
                >
                  <Plus size={18} />
                  {uploading ? "Processing..." : "Upload material"}
                </button>
              </div>

              <div className="library-summary">
                <BookOpen size={21} />

                <div>
                  <strong>{materials.length} documents</strong>
                  <span>Your personal study library</span>
                </div>
              </div>

              <MaterialList materials={filteredMaterials} onDelete={removeMaterial} deleting={deleting} disabled={uploading} />
            </section>
          )}

          {/* AI Tutor */}
          {page === "AI Tutor" && <AITutor onAnswered={refreshStats} />}

          {/* Quiz Generator */}
          <div hidden={page !== "Quiz Generator"}>
            <QuizGenerator documents={studyDocuments} onCompleted={refreshStats} />
          </div>

          {/* Flashcards */}
          <div hidden={page !== "Flashcards"}>
            <Flashcards documents={studyDocuments} />
          </div>

          {/* Settings */}
          {page === "Settings" && (
            <section className="content-page">
              <div className="eyebrow">PREFERENCES</div>

              <h1>Settings</h1>

              <p className="page-description">
                Personalize your StudyMate experience.
              </p>

              <div className="settings-card">
                <div>
                  <strong>Appearance</strong>
                  <p>Choose your preferred interface theme.</p>
                </div>

                <button
                  className="secondary-btn"
                  onClick={() => setDark(!dark)}
                >
                  {dark ? <Sun size={17} /> : <Moon size={17} />}
                  {dark ? "Switch to light" : "Switch to dark"}
                </button>
              </div>
            </section>
          )}
        </div>
      </main>

      {/* Hidden file input */}
      <input
        ref={fileInput}
        type="file"
        accept=".pdf,.docx,.txt"
        multiple
        hidden
        disabled={uploading || !!deleting || loadingDocuments}
        onChange={(e) => uploadFiles(e.target.files)}
      />
    </div>
  );
}

// Statistics card
function StatCard({
  icon,
  label,
  value,
  detail,
  color,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
  color: string;
}) {
  return (
    <div className="stat-card">
      <div className={`stat-icon ${color}`}>{icon}</div>

      <span className="stat-label">{label}</span>

      <div className="stat-bottom">
        <strong>{value}</strong>
        <span>{detail}</span>
      </div>
    </div>
  );
}

// Quick action card
function QuickAction({
  icon,
  title,
  description,
  color,
  onClick,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  color: string;
  onClick: () => void;
}) {
  return (
    <button className="quick-card" onClick={onClick}>
      <div className={`quick-icon ${color}`}>{icon}</div>

      <div>
        <strong>{title}</strong>
        <span>{description}</span>
      </div>

      <ArrowUpRight className="quick-arrow" size={17} />
    </button>
  );
}

// Document list
function MaterialList({
  materials,
  onDelete,
  deleting,
  disabled = false,
}: {
  materials: Material[];
  onDelete?: (material: Material) => void;
  deleting?: string | null;
  disabled?: boolean;
}) {
  return (
    <div className="material-list">
      {materials.map((material) => (
        <div
          className="material-row"
          key={material.id}
        >
          <div className={`file-icon ${material.color}`}>
            <FileText size={22} />
          </div>

          <div className="material-info">
            <strong>{material.name}</strong>

            <span>
              {material.subject} ·{" "}
              {material.pages
                ? `${material.pages} pages`
                : "Not processed yet"}
            </span>
          </div>

          <span className="material-date">
            {material.date}
          </span>

          {onDelete && (
            <button className="icon-btn material-menu delete-btn"
              disabled={disabled || !!deleting}
              title={`Delete ${material.name}`}
              aria-label={`Delete ${material.name}`}
              onClick={() => onDelete(material)}>
              {deleting === material.id ? "…" : <Trash2 size={17} />}
            </button>
          )}
        </div>
      ))}

      {materials.length === 0 && (
        <div className="empty-state">
          No materials found. Upload your first study document.
        </div>
      )}
    </div>
  );
}

export default App;
