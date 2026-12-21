# LEARNSPHERE — Implementation Plan (`IMPLEMENTATION_PLAN.md`)

> Milestone-by-milestone execution plan and Git commit tracker. Every milestone ends with verification and a dedicated Git commit.

---

## Milestone 0 — Plan & Constitution First
- **Deliverables:** `.gitignore` (with `backend/private_uploads/`), `CONTEXT.md`, `IMPLEMENTATION_PLAN.md`
- **Verification:** Clean Git working tree after commit; await user approval before writing application code.
- **Commit:** `docs: initialize CONTEXT.md and IMPLEMENTATION_PLAN.md`
- **Status:** Completed (`4f80077`)

---

## Milestone 1 — Project Scaffolding, Audit Plugin, Security & Auth/RBAC
- **Backend:** Initialize `backend/package.json`, `.env.example`, `server.js`, `src/app.js` (`helmet`, `cors`, `express-rate-limit`), MongoDB config, `auditPlugin.js`, `User` model, JWT auth service & controller (`/register`, `/login`, `/logout`, `/me`), `authenticateUser` & `authorizeRole` middleware, Zod auth validators, central error handler.
- **Frontend:** Initialize Vite + React + Tailwind CSS in `frontend/`, `.env.example`, design tokens (`Inter`, `#4F46E5`, `#F8FAFC`), `AuthContext`, Axios client with interceptor, protected role-based routes, `LoginPage.jsx` (with 1-Click Demo Persona Switcher), `RegisterPage.jsx`, dashboard shells.
- **Verification:** Backend starts cleanly; frontend builds cleanly (`npm run build`); auth routes and RBAC checks verified.
- **Commit:** `feat(auth): scaffold project, auditPlugin, and JWT auth with RBAC`
- **Status:** Completed

---

## Milestone 2 — Instructor Course Management & Private Document Uploads
- **Backend:** `Course` & `Document` models (with `auditPlugin`), `courseController.js`, `courseRoutes.js`, ownership middleware, `privateStorageService.js` (Multer disk storage to `backend/private_uploads/`), magic-byte/MIME/extension/size validation, filename sanitization, `documentController.js`, authenticated `GET /api/documents/:id/download` route, cascading delete (physical file + `DocumentChunk` records).
- **Frontend:** Instructor Course List, Create/Edit Course modal/page, Publish/Unpublish toggle, Course Detail page with drag-and-drop Document Uploader, upload progress bar, status badges, and delete confirmation modal.
- **Verification:** Course CRUD, ownership blocking, invalid file rejection, private upload isolation, and authenticated download tested.
- **Commit:** `feat(courses): implement course CRUD and secure private document uploads`
- **Status:** Completed

---

## Milestone 3 — Document Processing & Gemini Embedding Pipeline
- **Backend:** `DocumentChunk` model (with `auditPlugin`), `documentProcessingService.js` (`pdf-parse` with page tracking, `mammoth` for DOCX, safe `.doc` handling, scanned-PDF detection < 50 chars, text cleaning, overlapping ~900-char chunking with ~150-char overlap, idempotent re-processing), `vectorRetrievalService.js` embedding generation via `@google/genai`, async pipeline updating `Uploaded -> Processing -> Processed | Failed`.
- **Frontend:** Live status polling in Instructor Course Detail page, error detail display for scanned/legacy files, chunk count badge, retry trigger.
- **Verification:** Text extraction, page preservation, overlapping chunking, idempotency, scanned-PDF rejection, and Gemini embedding integration verified.
- **Commit:** `feat(rag): add document text extraction, chunking, and Gemini embeddings`
- **Status:** Completed

---

## Milestone 4 — Grounded RAG Quiz Generator & Prompt-Injection Guardrails
- **Backend:** `Quiz` model (with `auditPlugin`), hybrid retrieval in `vectorRetrievalService.js` (Atlas `$vectorSearch` primary + exact cosine-similarity fallback, `courseId` filter, relevance threshold), `ragQuizGenerationService.js` (XML `<untrusted_study_material>` delimiters, strict system instruction, `@google/genai` `gemini-helium` with `responseSchema`), `quizValidationSchema.js` (Zod verification of `sourceChunks`, `correctAnswer` in `options`, no duplicate options), `POST /api/ai/generate-quiz` and `POST /api/ai/regenerate-question`.
- **Frontend:** Instructor AI Quiz Generator page (course, topic focus, question count 3–15, difficulty, type, marks per question) with loading state and clear `insufficient_context` feedback.
- **Verification:** Retrieval scoping, insufficient-context refusal, XML prompt-injection defense, Zod citation checks, and draft-only save verified.
- **Commit:** `feat(ai): implement grounded RAG quiz generator with security guardrails`
- **Status:** Completed

---

## Milestone 5 — Instructor Review, Editing & Quiz Publishing
- **Backend:** `quizController.js` & `quizRoutes.js` for `GET /api/quizzes/:id` (with populated source chunk excerpts & document names), `PUT /api/quizzes/:id/questions/:questionId`, `DELETE /api/quizzes/:id/questions/:questionId`, `POST /api/quizzes/:id/approve`, `POST /api/quizzes/:id/publish` (requires published parent course + all questions approved).
- **Frontend:** Instructor Quiz Review workspace showing each question alongside source document name, page range, and highlighted supporting chunk excerpt; inline edit form; single-question RAG regenerate; delete; individual/bulk approve; Publish Quiz button with guardrail hints.
- **Verification:** Unapproved/draft quizzes cannot be published or seen by students; edits and regeneration persist cleanly.
- **Commit:** `feat(instructor): add quiz review, source citations, and approval workflow`
- **Status:** Completed

---

## Milestone 6 — Student Portal, Quiz Attempt Engine & Dashboards
- **Backend:** `Enrollment` & `QuizAttempt` models (with `auditPlugin`), `studentController.js`, `studentRoutes.js`, `stripAnswerKeyForStudentView` guardrail, `calculateAndRecordQuizAttempt` backend grader, instructor analytics endpoint, student progress endpoint.
- **Frontend:** Student Dashboard (KPI cards, progress bars, pending quizzes, Recharts charts), Course Catalogue (search/filter/one-click enroll), Enrolled Course Workspace (materials viewer/downloader + available quizzes + completed attempts), Quiz Attempt Engine (navigation, MCQ/True-False, progress bar, submit confirmation modal, post-submission results breakdown), Instructor Dashboard (KPI cards + Recharts charts + recent activity).
- **Verification:** Answer key absent from student pre-submission network response; backend grading accurate; duplicate enrollment prevented; frontend production build passes.
- **Commit:** `feat(student): build course catalog, quiz engine, and analytics dashboards`
- **Status:** Completed

---

## Milestone 7 — Seed Data, Automated Security/API Tests & Enterprise Docs
- **Backend:** `backend/src/scripts/seed.js` (1 instructor, 2 students, 3 courses: Operating Systems, DBMS, Computer Networks, with sample chunks, approved/published quizzes, enrollments, and attempts); automated backend tests (`backend/tests/`) covering RBAC, answer-key stripping, prompt-injection/citation validation, chunking, and cosine similarity.
- **Docs:** `README.md` (badges, Problem -> Solution table, 3 Mermaid diagrams: `flowchart TD`, `stateDiagram-v2`, `erDiagram`, Demo Personas table, Evaluator Edge-Case Scenarios, Quickstart & test output), `ARCHITECTURE.md`, `ROUTES.md`, `ENVIRONMENT.md` (including Atlas Vector Search JSON index).
- **Verification:** Automated test suite passes; final frontend build succeeds; seed script runs idempotently.
- **Commit:** `docs(release): add seed script, automated guardrail tests, and enterprise documentation`
- **Status:** Completed
