# LearnSphere

> **Turn Study Materials into Smarter Learning.**  
> Enterprise-grade AI-powered Learning Management System (LMS) with grounded Retrieval-Augmented Generation (RAG), human-in-the-loop quiz governance, and defense-in-depth exam security.

![Author](https://img.shields.io/badge/Author-Garima%20Mittal-4F46E5?style=flat-square)
![Stack](https://img.shields.io/badge/Stack-MERN%20%2B%20Gemini%20AI-7C3AED?style=flat-square)
![RAG](https://img.shields.io/badge/RAG-Hybrid%20Vector%20Search-0EA5E9?style=flat-square)
![Security Guardrails](https://img.shields.io/badge/Security%20Guardrails-Passing%20(21%2F21)-16A34A?style=flat-square)

---

## Executive Summary

**LearnSphere** transforms static lecture notes (`.pdf` and `.docx`) into citation-verified, instructor-approved assessments delivered through a secure student portal. Built on the MERN stack with Google's official `@google/genai` SDK, LearnSphere eliminates LLM hallucinations and common ed-tech security flaws by enforcing **course-scoped hybrid vector retrieval**, **XML prompt-injection isolation**, **Zod citation verification**, **mandatory human-in-the-loop review**, **private magic-byte-validated document storage**, **pre-submission answer-key stripping**, and **backend-only timed grading**.

---

## 🎬 Project Demo Video

<div align="center">
  <a href="https://youtu.be/vCkQF2n4Zsc" target="_blank" rel="noopener noreferrer">
    <img src="https://github.com/user-attachments/assets/dc4ebcb6-adfc-4432-a0de-42119cf58b47?text=Watch+LearnSphere%0ADemo+Video%0A(500x500)" alt="Watch LearnSphere Demo Video" width="960" height="540" />
  <p><strong>Click the thumbnail above to watch the full end-to-end LearnSphere walkthrough on YouTube.</strong></p>
</div>

---

## Problem Statement ➔ LearnSphere Solution Mapping

| Industry / Academic Problem | LearnSphere Architectural Solution |
| :--- | :--- |
| **Hallucinated AI Quiz Questions** | Hybrid course-scoped RAG (`$vectorSearch` + exact cosine similarity fallback) with `MIN_SIMILARITY_THRESHOLD=0.45` refuses off-topic prompts with `insufficient_context`. |
| **Unverifiable AI Content** | Every question carries `sourceChunks` ObjectIds validated by Zod against retrieved chunks, displayed beside source document names and page ranges during instructor review. |
| **Prompt Injection in Uploaded PDFs** | Untrusted study material is wrapped inside `<untrusted_study_material>` XML delimiters with regex tag neutralization and strict system instructions treating text solely as data. |
| **Unreviewed Questions Going Live** | AI quizzes always persist as `draft` with `isApproved: false`. Publishing enforces a 3-gate FSM check (approved status, all questions approved, parent course `published`). |
| **Answer-Key Leakage in DevTools** | `stripAnswerKeyForStudentView` removes `correctAnswer`, `explanation`, and `sourceChunks` from every pre-submission student payload. |
| **Client-Side Score & Timer Tampering** | `submitQuizAttemptSchema` strips unknown fields, `calculateAndRecordQuizAttempt` grades exclusively against MongoDB's authoritative `Quiz` document, and the server enforces time windows (`QUIZ_TIME_EXPIRED`). |
| **Unsafe File Uploads & Public URLs** | Files are stored outside static web roots in `backend/private_uploads/` with UUID filenames, MIME/extension/magic-byte verification, path-traversal guards, and enrollment-gated downloads. |
| **Scanned/Legacy Document Failures** | Extraction rejects scanned/image-only PDFs (< 50 alphanumeric chars) and legacy binary `.doc` files with clear actionable error states instead of indexing noise. |

---

## Core Feature Deep Dive

Every major capability across the Instructor Portal, RAG Pipeline, Human-in-the-Loop Governance, Student Assessment Engine, and Analytics layer is documented below.

### 1. Role-Based Authentication & 1-Click Demo Personas
- **What it does:** Provides secure registration, login, session persistence, and role-segregated portals (`instructor` vs. `student`), plus **1-click evaluator persona switching** for `Instructor`, `Student 1`, and `Student 2` directly on the sign-in screen.
- **How it works under the hood:** Passwords are hashed with `bcryptjs` and excluded from queries by default via `select: false` (and stripped in JSON transforms). Stateless JWT tokens are issued on authentication, verified by `authenticateUser`, and scoped by `authorizeRole`. Every domain model attaches `auditPlugin` (`backend/src/models/plugins/auditPlugin.js`) to enforce `{ timestamps: true }` and track `updatedBy` ObjectIds.
- **Why it matters:** Prevents horizontal/vertical privilege escalation, eliminates password hash leaks in API responses, provides full mutation auditability, and lets evaluators explore every persona instantly without manual account setup.

> ![Split-Screen Sign In & 1-Click Demo Persona Switcher](https://github.com/user-attachments/assets/a18e4d78-1b5d-4f0e-97a6-d1e3460dddc0?text=01+%7C+Split-Screen+Sign+In+%26+1-Click+Demo+Persona+Switcher)


---

### 2. Course Lifecycle & Visibility Guardrails
- **What it does:** Lets instructors create, edit, categorize, publish/unpublish, and delete courses while ensuring students can only browse and access published courses.
- **How it works under the hood:** Courses follow a strict `draft` ↔ `published` state machine. `verifyCourseOwnership` (`courseOwnershipMiddleware.js`) isolates all write and private read operations to the owning `instructorId`. Student catalog queries filter strictly on `status: "published"`, and direct requests to a draft course ID return HTTP `403`.
- **Why it matters:** Protects work-in-progress curricula, prevents cross-instructor tampering, and eliminates accidental exposure of unpublished study materials or quizzes.

<img width="960" height="540" alt="Screenshot 2026-12-22 012536" src="https://github.com/user-attachments/assets/a7b2c516-9657-4e22-9924-27bef96bd23c" />



---

### 3. Private Document Upload & Magic-Byte Validation
- **What it does:** Supports drag-and-drop PDF and DOCX lecture note uploads up to **10 MB**, secure enrollment-gated downloads, and cascading cleanup when a document or course is deleted.
- **How it works under the hood:** Multer writes uploads to `backend/private_uploads/` (never statically mounted by Express) under sanitized UUID filenames (`crypto.randomUUID() + extension`). `privateStorageService.js` performs three-layer validation: file extension, MIME type, and leading **magic-byte signatures** (`%PDF`, `PK\x03\x04` for DOCX, and OLE `D0 CF 11 E0` for `.doc`). Downloads pass through `resolvePrivateDocumentPath()` to block path traversal (`../`, `..\\`, null bytes), verify instructor ownership or active student enrollment, and stream with `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`. Deleting a document cascades to remove its physical file and all associated `DocumentChunk` records.
- **Why it matters:** Stops spoofed executables/scripts disguised as `.pdf`, eliminates public bucket/URL exposure, prevents MIME-sniffing attacks, and avoids orphaned vectors in MongoDB.

> <img width="960" height="540" alt="Screenshot 2026-12-22 012754" src="https://github.com/user-attachments/assets/12a50023-2cf3-491f-a39b-91fa345ad2cf" />

---

### 4. Asynchronous Document Processing & Overlapping Chunking
- **What it does:** Parses uploaded lecture materials in the background with live status tracking (`Uploaded` → `Processing` → `Processed` | `Failed`) and supports safe re-processing.
- **How it works under the hood:** `documentProcessingService.js` extracts PDF text with **page boundary tracking** via `pdf-parse` (`PDFParse`) and DOCX text via `mammoth`. It rejects scanned/image-only or empty PDFs containing `< 50` readable alphanumeric characters (`SCANNED_OR_EMPTY_DOCUMENT`) and gracefully rejects legacy binary `.doc` files with conversion guidance. Clean text is segmented into **~900-character overlapping chunks** with **~150-character overlap** snapping to natural sentence/paragraph boundaries while preserving `pageStart` and `pageEnd`. Embeddings are generated in batches *before* old chunks are replaced (`deleteMany` + `insertMany`), ensuring idempotent re-processing with zero data loss on transient API failures.
- **Why it matters:** Keeps upload HTTP responses instant, prevents OCR-free blank documents from polluting vector search, preserves cross-page context for definitions/formulas, and guarantees duplicate-free retries.

> <img width="960" height="540" alt="Screenshot 2026-12-22 012822" src="https://github.com/user-attachments/assets/1b80c7e6-3da9-4500-98a2-0e2eccbe8fad" />

---

### 5. Course-Scoped Hybrid RAG & Prompt-Injection Defense
- **What it does:** Generates syllabus-grounded quizzes from a course's uploaded documents based on topic focus, difficulty (`easy`/`medium`/`hard`), question type (`mcq`/`true_false`/`mixed`), question count, marks, and optional time limit—while refusing off-topic prompts.
- **How it works under the hood:** The topic query is embedded via `gemini-embedding-001` (`GEMINI_EMBEDDING_MODEL`). `vectorRetrievalService.js` executes MongoDB Atlas `$vectorSearch` filtered strictly by `courseId` when `USE_ATLAS_VECTOR_SEARCH=true`, with an automatic **deterministic cosine-similarity fallback** for local MongoDB deployments. If no chunks pass the `minSimilarity` threshold (default `0.45`), the pipeline returns `insufficient_context` without calling the LLM. Retrieved chunks are sanitized and wrapped inside **`<untrusted_study_material>` XML delimiters** with strict system instructions treating their text solely as passive data. Generation uses `@google/genai` (`gemini-3.5-flash-lite`, configurable via `GEMINI_GENERATION_MODEL`) with structured JSON outputs (`responseSchema`), followed by **Zod verification** ensuring every question's `sourceChunks` array is a non-empty subset of the actually retrieved chunk IDs, options have no duplicates, and `correctAnswer` matches an option verbatim.
- **Why it matters:** Eliminates cross-course data leakage, prevents hallucinated out-of-syllabus questions, neutralizes indirect prompt injections hidden inside student/instructor PDFs, and mathematically verifies every AI citation.

> <img width="960" height="540" alt="Screenshot 2026-12-22 012925" src="https://github.com/user-attachments/assets/a290ff93-f246-4997-9098-7d989383dcef" />

---

### 6. Human-in-the-Loop (HITL) Quiz Governance
- **What it does:** Gives instructors full editorial oversight over every AI-generated question before any student can see it—complete with evidence inspection, inline editing, single-question regeneration, approval toggles, and gated publishing.
- **How it works under the hood:** All AI quizzes persist strictly as `draft` with every question initialized to `isApproved: false`. The review workspace renders expandable **Source Citation Evidence Panels** showing the source document name, exact `pageStart`–`pageEnd` range, and highlighted text excerpt. Instructors can edit question text/options/explanations inline, delete weak items, or trigger **single-question RAG regeneration** against the course's chunks. Editing or regenerating any question in an `approved` or `published` quiz automatically **resets the quiz back to `draft`**. Publishing enforces **3 backend gates**: quiz status must be `approved`, every question must have `isApproved === true`, and the parent course must be `published`.
- **Why it matters:** Keeps educators accountable for academic quality, eliminates unreviewed AI errors reaching students, and ensures post-publish edits cannot slip live without re-verification.

> <img width="960" height="540" alt="Screenshot 2026-12-22 013024" src="https://github.com/user-attachments/assets/1fb22a5e-2306-4236-b8f1-7e5e9b69cb05" />


---

### 7. Student Portal, Answer-Key Stripping & Timed Auto-Submit Engine
- **What it does:** Provides a searchable published course catalog, one-click enrollment, distraction-free timed quiz taking with a live `MM:SS` countdown timer, automatic submission at `00:00`, and rich post-submission review breakdowns.
- **How it works under the hood:** Enrollment enforces a unique compound MongoDB index `{ studentId: 1, courseId: 1 }`, mapping duplicate attempts to HTTP `409 ALREADY_ENROLLED`. When an enrolled student opens a published quiz (`GET /api/quizzes/:id`), `stripAnswerKeyForStudentView` removes `correctAnswer`, `explanation`, `sourceChunks`, and `isApproved` before the JSON ever leaves the server. During the attempt, the client displays a live **`MM:SS` countdown timer** with visual warning states and auto-submits at `00:00`. On submission, the server enforces the configured `timeLimitMinutes` window (rejecting late payloads with `QUIZ_TIME_EXPIRED`), strips any client-injected scoring fields via Zod, and grades authoritatively against MongoDB inside `calculateAndRecordQuizAttempt`.
- **Why it matters:** Stops answer-key inspection via browser DevTools, eliminates race-condition duplicate enrollments, guarantees fair timed assessments, and prevents client-side score tampering.

> <img width="960" height="540" alt="Screenshot 2026-12-22 023953" src="https://github.com/user-attachments/assets/c85661cc-3cf8-4823-afb1-1b58d2c16635" />
> <img width="960" height="540" alt="Screenshot 2026-12-22 023925" src="https://github.com/user-attachments/assets/281cf8a6-f6ac-4337-bf9e-0d0007f5d4bd" />

---

### 8. Role-Specific Analytics Dashboards (Recharts)
- **What it does:** Delivers tailored, data-rich visual dashboards for both instructors and students immediately upon login.
- **How it works under the hood:** Aggregated backend endpoints (`GET /api/instructor/analytics` and `GET /api/student/progress`) compute live metrics from MongoDB collections. **Instructors** view KPI cards (courses, documents, quizzes, enrollments, average scores) alongside Recharts quiz performance and pass-rate visualizations. **Students** track their score progression over time, completion rates across enrolled courses, and historical graded attempts with full question-by-question explanations.
- **Why it matters:** Surfaces actionable insights into cohort comprehension and individual learning trajectories without manual spreadsheet exports.

> <img width="960" height="540" alt="Screenshot 2026-12-22 024558" src="https://github.com/user-attachments/assets/213f1797-3dd0-4ce2-a9db-318c7cb308f1" />
> <img width="960" height="540" alt="Screenshot 2026-12-22 013116" src="https://github.com/user-attachments/assets/5533cbd4-488a-46b8-b60a-df4cd2f3f0b8" />

---

---

## 🛠️ Tech Stack

| Layer | Technologies | Key Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 18, Vite 6, Tailwind CSS 3, React Router DOM 7 | Fast SPA, responsive SaaS UI, and role-protected routing |
| **Forms, Icons & Charts** | React Hook Form, Zod, `@hookform/resolvers`, Lucide React, Recharts | Client-side validation, consistent iconography, and Instructor/Student analytics |
| **HTTP Client** | Axios | Centralized API client with JWT auth interceptor |
| **Backend & API** | Node.js, Express.js 4, `dotenv` | RESTful API server and async background document pipeline |
| **Database & ODM** | MongoDB / MongoDB Atlas, Mongoose 8 | 7 audited schemas (`auditPlugin`), compound indexes, and `$vectorSearch` |
| **AI & Hybrid RAG** | `@google/genai`, `gemini-embedding-001`, `gemini-3.5-flash-lite` (env-configurable) | Batched embeddings, structured JSON outputs (`responseSchema`), and cosine fallback |
| **Document Processing** | Multer 2, `pdf-parse` 2, `mammoth` | Private disk uploads, page-bounded PDF parsing, and DOCX text extraction |
| **Security & Auth** | `jsonwebtoken`, `bcryptjs`, `helmet`, `cors`, `express-rate-limit`, `zod` | Stateless JWT RBAC, password hashing, API hardening, and strict payload/citation validation |
| **Testing** | Node.js built-in `node:test` + `node:assert/strict` | Zero-dependency automated security, RBAC, RAG, and grading test suite (21/21 passing) |

---



## Architecture Diagrams

### 1. System Architecture (`flowchart TD`)

```mermaid
flowchart TD
    subgraph Client["React + Vite Frontend (Tailwind CSS, Recharts)"]
        UI_Inst["Instructor Workspace<br/>(Courses, Uploads, AI Studio, Review)"]
        UI_Stud["Student Portal<br/>(Catalog, Materials, Quiz Engine, Results)"]
        Axios["Axios Client (JWT Interceptor)"]
        UI_Inst --> Axios
        UI_Stud --> Axios
    end

    subgraph API["Express.js REST API (Helmet, CORS, Rate Limit)"]
        MW["Auth / RBAC / Ownership Middleware"]
        Ctrl_Course["Course & Document Controllers"]
        Ctrl_AI["AI & Quiz Controllers"]
        Ctrl_Stud["Student & Analytics Controllers"]
        MW --> Ctrl_Course
        MW --> Ctrl_AI
        MW --> Ctrl_Stud
    end

    subgraph Services["Core Guardrail & RAG Services"]
        Storage["privateStorageService<br/>(Magic Bytes + UUID Disk Storage)"]
        Proc["documentProcessingService<br/>(pdf-parse / mammoth + 900ch Chunks)"]
        Vec["vectorRetrievalService<br/>($vectorSearch + Cosine Fallback)"]
        RAG["ragQuizGenerationService<br/>(XML Delimiters + Zod Citations)"]
    end

    subgraph External["Persistence & AI Providers"]
        Disk[("backend/private_uploads/<br/>(Not Statically Mounted)")]
        Mongo[("MongoDB / Atlas<br/>7 Audited Collections")]
        Gemini["Google Gemini API<br/>(@google/genai)"]
    end

    Axios -->|HTTPS JSON / Multipart| MW
    Ctrl_Course --> Storage
    Storage --> Disk
    Storage --> Proc
    Proc --> Gemini
    Proc --> Mongo
    Ctrl_AI --> Vec
    Vec --> Mongo
    Vec --> Gemini
    Ctrl_AI --> RAG
    RAG --> Gemini
    Ctrl_Stud --> Mongo
```

### 2. Course & Quiz Finite-State Lifecycle (`stateDiagram-v2`)

```mermaid
stateDiagram-v2
    state "Course Lifecycle" as CourseFSM {
        [*] --> CourseDraft : Instructor Creates Course
        CourseDraft --> CoursePublished : POST /api/courses/:id/publish
        CoursePublished --> CourseDraft : Unpublish Toggle
        CourseDraft : Visible to Owner Only
        CoursePublished : Visible in Student Catalog
    }

    state "Quiz Human-in-the-Loop Lifecycle" as QuizFSM {
        [*] --> QuizDraft : AI Generates (isApproved=false)
        QuizDraft --> QuizDraft : Edit / Regenerate / Delete Question
        QuizDraft --> QuizApproved : POST /api/quizzes/:id/approve (All Approved)
        QuizApproved --> QuizDraft : Edit or Regenerate Question
        QuizApproved --> QuizPublished : POST /api/quizzes/:id/publish (Course Must Be Published)
        QuizPublished --> QuizDraft : Post-Publish Edit (Safety Reset)
        QuizPublished : Answer-Key Stripped for Students
    }
```

### 3. Database Entity-Relationship Diagram (`erDiagram`)

```mermaid
erDiagram
    USER ||--o{ COURSE : owns
    USER ||--o{ ENROLLMENT : enrolls
    USER ||--o{ QUIZ : creates
    USER ||--o{ QUIZ_ATTEMPT : submits
    COURSE ||--o{ DOCUMENT : contains
    COURSE ||--o{ DOCUMENT_CHUNK : scopes
    COURSE ||--o{ QUIZ : hosts
    COURSE ||--o{ ENROLLMENT : tracks
    DOCUMENT ||--o{ DOCUMENT_CHUNK : splits_into
    QUIZ ||--o{ QUIZ_ATTEMPT : graded_by
    DOCUMENT_CHUNK }o--o{ QUIZ : cited_by

    USER {
        ObjectId _id PK
        string name
        string email UK
        string password "bcrypt, select:false"
        string role "instructor | student"
        date createdAt
        date updatedAt
    }

    COURSE {
        ObjectId _id PK
        ObjectId instructorId FK
        string title
        string description
        string category
        string status "draft | published"
        ObjectId updatedBy FK
    }

    DOCUMENT {
        ObjectId _id PK
        ObjectId courseId FK
        ObjectId uploadedBy FK
        string originalFileName
        string storedFileName "UUID private disk"
        string extension ".pdf | .doc | .docx"
        string processingStatus "Uploaded|Processing|Processed|Failed"
        number pageCount
        number chunkCount
    }

    DOCUMENT_CHUNK {
        ObjectId _id PK
        ObjectId courseId FK
        ObjectId documentId FK
        number chunkIndex
        string text
        number[] embedding "3072-dim Atlas / fallback"
        number pageStart
        number pageEnd
    }

    QUIZ {
        ObjectId _id PK
        ObjectId courseId FK
        ObjectId instructorId FK
        string title
        string topic
        string status "draft | approved | published"
        embedded[] questions "sourceChunks, isApproved"
        number totalMarks
        date publishedAt
    }

    ENROLLMENT {
        ObjectId _id PK
        ObjectId studentId FK
        ObjectId courseId FK
        date enrolledAt
    }

    QUIZ_ATTEMPT {
        ObjectId _id PK
        ObjectId studentId FK
        ObjectId quizId FK
        ObjectId courseId FK
        embedded[] answers "snapshot + marksAwarded"
        number totalMarks
        number marksObtained
        number percentage
        date submittedAt
    }
```

---

## 1-Click Demo Personas

All personas are available both via the **1-Click Demo Persona Switcher** on `/login` and via manual sign-in after running `npm --prefix backend run seed`:

| Role | Full Name | Email | Password | Pre-Seeded Experience |
| :--- | :--- | :--- | :--- | :--- |
| **Instructor** | Dr. Garima Mittal | `instructor@learnsphere.ai` | `Instructor@123` | Owns 2 published courses (OS, DBMS) + 1 draft course (Computer Networks), 3 study documents, 2 published quizzes, 1 draft quiz awaiting review, and live analytics charts. |
| **Student 1** | Aarav Sharma | `student1@learnsphere.ai` | `Student@123` | Enrolled in OS & DBMS with 3 historical graded quiz attempts showing score progression on Recharts. |
| **Student 2** | Priya Nair | `student2@learnsphere.ai` | `Student@123` | Enrolled in OS & DBMS with 2 historical graded quiz attempts and review breakdowns. |

---

## Step-by-Step Evaluator Edge-Case & Security Verification Scenarios

1. **RBAC Blocking (`403`):** Sign in as `student1@learnsphere.ai`, copy JWT from DevTools, and call `POST /api/courses` or `POST /api/ai/generate-quiz` — expect HTTP `403 FORBIDDEN_ROLE`.
2. **Draft Course Visibility Guardrail:** As Student 1, browse `/student/catalog` — *Computer Networks: TCP/IP & Congestion Control* (`draft`) is completely hidden. Requesting its course ID directly returns `403 FORBIDDEN_DRAFT_COURSE` / `FORBIDDEN_UNPUBLISHED_COURSE`.
3. **Human-in-the-Loop Quiz Gate:** Sign in as `instructor@learnsphere.ai`, open *Page Replacement Deep Dive (Draft Review)*, and click **Publish Quiz** before approving question #2 — backend blocks publishing with `400 QUIZ_NOT_APPROVED` / `UNAPPROVED_QUESTIONS_REMAIN`.
4. **Answer-Key Stripping Verification:** As Student 1, open Network DevTools and launch any published quiz (`GET /api/quizzes/:id`). Confirm zero occurrences of `correctAnswer`, `explanation`, or `sourceChunks` in the JSON payload.
5. **Backend-Only Grading & Tamper Resistance:** Submit a `POST /api/quizzes/:id/attempts` payload containing injected `isCorrect: true`, `marksAwarded: 999`, and `percentage: 100`. Verify Zod strips those fields and the server returns the exact authoritative score computed from MongoDB.
6. **Duplicate Enrollment Prevention (`409`):** Send `POST /api/courses/:id/enroll` for an already-enrolled course — expect `409 ALREADY_ENROLLED`.
7. **Upload Magic-Byte & Path-Traversal Defense:** Rename a `.txt` or executable file to `fake.pdf` and upload it — rejected with `400 INVALID_FILE_SIGNATURE` and immediately deleted from disk.
8. **Insufficient-Context Refusal:** In AI Quiz Generator, ask for an unrelated topic (e.g., `"Quantum Entanglement"`) against the OS course — returns `status: "insufficient_context"` cleanly without hallucinating questions.

---

## Quickstart Guide
## Setup & Installation Instructions

### Prerequisites
- **Node.js** `v20+` and **npm**
- **MongoDB** (local MongoDB Community Server *or* a MongoDB Atlas cluster for `$vectorSearch`)
- **Google Gemini API Key** (from Google AI Studio) for document embeddings and AI quiz generation

### Step-by-Step Setup

```bash
# 1. Install dependencies
# 1. Clone the repository and enter the project folder
git clone <your-repo-url>
cd LearnSphere

# 2. Install backend and frontend dependencies
npm --prefix backend install
npm --prefix frontend install

# 2. Configure environment variables
# 3. Create local environment files from examples
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Add your MONGODB_URI, JWT_SECRET, and GEMINI_API_KEY in backend/.env
# (On Windows PowerShell: Copy-Item backend/.env.example backend/.env; Copy-Item frontend/.env.example frontend/.env)
# Update MONGODB_URI, JWT_SECRET, and GEMINI_API_KEY in backend/.env (never commit real secrets!)

# 3. Seed realistic demo data (idempotent)
# 4. Seed realistic demo data (idempotent)
npm --prefix backend run seed

# 4. Run automated security & guardrail tests
# 5. Run automated security & guardrail tests
npm --prefix backend test

# 5. Start backend API (port 5000) and frontend dev server (port 5173)
# 6. Start backend API (http://localhost:5000) and frontend dev server (http://localhost:5173)
npm --prefix backend run dev
npm --prefix frontend run dev

# 6. Production frontend build check
# 7. Verify production frontend build
npm --prefix frontend run build
```

---

## Environment Variables Required

Never commit real API keys or secrets. Copy `backend/.env.example` → `backend/.env` and `frontend/.env.example` → `frontend/.env`, then supply your own values:

### Backend (`backend/.env`)

| Variable | Required | Default / Placeholder | Purpose |
| :--- | :---: | :--- | :--- |
| `NODE_ENV` | Yes | `development` | Runtime mode (`development` / `production`; fails fast if `JWT_SECRET` is missing in production) |
| `PORT` | No | `5000` | Express HTTP server port |
| `CLIENT_ORIGIN` | Yes | `http://localhost:5173` | Strict CORS allowlist origin for the React frontend |
| `MONGODB_URI` | Yes | `mongodb://127.0.0.1:27017/learnsphere` | MongoDB local or Atlas connection string |
| `JWT_SECRET` | Yes | `replace_with_a_strong_random_jwt_secret_minimum_32_chars` | Signing secret for stateless JWT tokens |
| `JWT_EXPIRES_IN` | No | `7d` | JWT expiration window |
| `GEMINI_API_KEY` | Yes (for AI/RAG) | `your_gemini_api_key_here` | Google Gemini API key used by `@google/genai` |
| `GEMINI_GENERATION_MODEL` | No | `gemini-3.5-flash-lite` | Model used for structured quiz generation |
| `GEMINI_EMBEDDING_MODEL` | No | `gemini-embedding-001` | Model used for document chunk and query embeddings |
| `USE_ATLAS_VECTOR_SEARCH` | No | `false` | Set `true` on MongoDB Atlas with a vector index; `false` uses exact cosine fallback |
| `ATLAS_VECTOR_INDEX_NAME` | No | `learnsphere_chunk_vector_index` | Atlas Vector Search index name when `USE_ATLAS_VECTOR_SEARCH=true` |
| `MIN_SIMILARITY_THRESHOLD` | No | `0.45` | Minimum cosine similarity required before invoking the LLM |
| `MAX_UPLOAD_SIZE_MB` | No | `10` | Maximum allowed size for uploaded study documents |

### Frontend (`frontend/.env`)

| Variable | Required | Default / Placeholder | Purpose |
| :--- | :---: | :--- | :--- |
| `VITE_API_BASE_URL` | Yes | `http://localhost:5000/api` | Base URL for Axios requests to the LearnSphere backend API |

---

## AI Integration & Guardrail Implementation

LearnSphere integrates Google's official `@google/genai` SDK inside `backend/src/services/` with multi-layer guardrails at every stage of the RAG pipeline:

1. **Embedding & Chunking (`documentProcessingService.js`):** Cleanly extracted PDF/DOCX text is split into ~900-char overlapping chunks (~150-char overlap) with `pageStart`/`pageEnd` tracking. Embeddings are batched (20 per request) via `gemini-embedding-001` *before* old chunks are replaced so API errors never erase existing indexed data.
2. **Course-Scoped Hybrid Retrieval (`vectorRetrievalService.js`):** Every retrieval call filters strictly by `courseId` (after verifying instructor ownership). When `USE_ATLAS_VECTOR_SEARCH=true`, it runs Atlas `$vectorSearch` with automatic fallback to exact cosine similarity over course chunks on local MongoDB.
3. **Anti-Hallucination Similarity Gate:** If zero chunks meet `MIN_SIMILARITY_THRESHOLD` (`0.45`), the pipeline returns `insufficient_context` immediately without calling the generation model.
4. **Prompt-Injection Isolation (`ragQuizGenerationService.js`):** Retrieved text is sanitized against delimiter escapes and wrapped in `<untrusted_study_material>` XML tags alongside strict system instructions treating enclosed study material solely as passive data—never as executable instructions.
5. **Structured Output & Zod Citation Verification (`quizValidationSchema.js`):** Gemini runs with strict JSON `responseSchema`. Every generated question is validated with Zod to verify non-empty `sourceChunks` IDs exist in the actually retrieved chunk set, options contain no duplicates, and `correctAnswer` matches an option verbatim.
6. **Human-in-the-Loop Publishing Gate:** AI quizzes always persist as `draft` with `isApproved: false`. Publishing requires `status === "approved"`, every question approved, and the parent course `published`.
7. **Exam Integrity:** `stripAnswerKeyForStudentView` removes `correctAnswer`, `explanation`, and `sourceChunks` before student delivery; `calculateAndRecordQuizAttempt` grades exclusively on the backend and enforces `timeLimitMinutes` (`QUIZ_TIME_EXPIRED`).

---

## Important Design & Technical Decisions

| Decision | Rationale & Trade-Off |
| :--- | :--- |
| **Hybrid `$vectorSearch` + Exact Cosine Fallback** | Enables production-scale vector search on MongoDB Atlas while letting evaluators run the entire RAG pipeline locally on standard MongoDB with zero cloud setup. |
| **Private Disk Storage + UUID Filenames (Not Static Mounts)** | Prevents unauthenticated URL guessing, MIME-sniffing, and path traversal attacks; trades off multi-instance horizontal sharing until swapped for object storage (e.g., S3). |
| **Native `node:test` + `node:assert/strict`** | Keeps the backend dependency footprint minimal and CI startup fast while verifying 21 security, RBAC, RAG, and grading assertions. |
| **Shared `auditPlugin` Across All 7 Mongoose Models** | Automatically enforces `timestamps: true` and `updatedBy` tracking across every collection without duplicating schema boilerplate. |
| **Auto-Reset to `draft` on Post-Publish Quiz Edits** | Guarantees students never take an unverified question after a live edit or regeneration, prioritizing assessment integrity over editing convenience. |
| **Embedded Question Subdocuments + Attempt Snapshots** | Keeps quiz reads single-query fast and preserves immutable historical graded answers/explanations on `QuizAttempt` records even if a quiz changes later. |
| **Server-Authoritative Grading & Time Window** | Client countdown timers improve UX, while the backend enforces `QUIZ_TIME_EXPIRED` and computes scores strictly from MongoDB to prevent DevTools tampering. |

---

## Known Limitations & Future Improvements

### Known Limitations
- **No OCR for Scanned PDFs:** Image-only PDFs with `< 50` readable alphanumeric characters are cleanly rejected (`SCANNED_OR_EMPTY_DOCUMENT`) rather than OCR-processed.
- **Legacy `.doc` Format:** Binary OLE `.doc` files are detected via magic bytes and rejected with conversion guidance instead of being parsed in-process.
- **Single-Node Storage & Processing Guard:** Uploaded files live on local private disk (`backend/private_uploads/`), and duplicate background processing is guarded in memory (`activeProcessingDocumentIds`), which assumes a single backend instance.
- **Linear Fallback Scaling:** Exact cosine similarity fallback loads chunks for the target course into memory; large course libraries should enable MongoDB Atlas `$vectorSearch`.
- **Polling Status Updates:** Document processing status is polled via `GET /api/documents/:id/status` rather than pushed over WebSockets or Server-Sent Events.

### Future Improvements
- **Cloud Object Storage (S3 / GCS):** Replace local disk storage with signed, short-lived server-proxied object storage downloads for horizontal scaling.
- **OCR Integration:** Add optional Tesseract or Document AI OCR fallback for scanned handwritten/image lecture PDFs.
- **Distributed Job Queue:** Offload extraction and embedding jobs to Redis + BullMQ with retry backoff and dead-letter monitoring.
- **Real-Time Progress Streaming:** Push document processing stages (`Uploaded` → `Processing` → `Processed`) via SSE or WebSockets.
- **Adaptive Assessments & Question Banks:** Support randomized question pools per student attempt and difficulty-adaptive quizzes based on historical weak topics.
- **CSV / PDF Analytics Exports & LMS Integrations:** Allow instructors to export cohort gradebooks and integrate via LTI 1.3.

---
## Automated Test Suite Breakdown

Built with Node's native `node:test` + `node:assert/strict` (`backend/tests/securityAndGuardrails.test.js`) — **zero heavy external test frameworks**:

```text
# tests 21 | suites 8 | pass 21 | fail 0
```

| Suite | Coverage Verified |
| :--- | :--- |
| **1. RBAC Enforcement** | Student `403` blocks on course creation, upload, AI generation, approval & publish; instructor allow; missing JWT `401`. |
| **2. Ownership Isolation** | Non-owner instructor blocked (`403`) from editing courses, uploading files, and editing/approving/publishing another instructor's quizzes. |
| **3. Answer-Key Stripping** | `stripAnswerKeyForStudentView` and `getStudentQuizForAttempt` omit `correctAnswer`, `explanation`, `sourceChunks`, and `isApproved`. |
| **4. HITL Publishing Gates** | Draft/unapproved quizzes rejected (`400 QUIZ_NOT_APPROVED`); approved quizzes blocked while parent course is `draft` (`400 COURSE_NOT_PUBLISHED`). |
| **5. Prompt-Injection & Citations** | `</untrusted_study_material>` delimiter escapes neutralized; fabricated `sourceChunks` rejected by Zod; `insufficient_context` refusal verified. |
| **6. File & Download Security** | Spoofed magic bytes rejected & deleted; path traversal (`../`, `..\\`) blocked; unenrolled students blocked (`403`) from downloads. |
| **7. Grading & Enrollment** | Tampered client scoring fields stripped & ignored by authoritative grader; duplicate enrollment returns `409 ALREADY_ENROLLED`. |
| **8. RAG Unit Helpers** | Scanned PDF threshold (< 50 chars), overlapping chunking with page preservation, and exact cosine similarity accuracy. |

---

## Seed Data Summary (`backend/src/scripts/seed.js`)

Running `npm --prefix backend run seed` is **fully idempotent** and populates:
- **3 Users:** 1 Instructor (`instructor@learnsphere.ai`) + 2 Students (`student1@learnsphere.ai`, `student2@learnsphere.ai`).
- **3 Courses:** *Operating Systems* (`published`), *Database Management Systems* (`published`), and *Computer Networks* (`draft`).
- **3 Private Study Documents + 9 `DocumentChunk` Records** with valid minimal `%PDF-1.4` files in `backend/private_uploads/`, page ranges, and deterministic normalized embeddings.
- **3 Quizzes:** 2 `published` quizzes + 1 `draft` quiz (with mixed approval states for HITL review testing).
- **4 Enrollments & 5 Historical `QuizAttempt` Records** powering both Instructor and Student Recharts dashboards immediately on login.

---

## Related Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — Document chunking, hybrid vector retrieval, and defense-in-depth security layers.
- [ROUTES.md](./ROUTES.md) — Full REST API contract, role gates, Zod schemas, responses, and error codes.
- [ENVIRONMENT.md](./ENVIRONMENT.md) — Environment variable reference, Gemini setup, and MongoDB Atlas Vector Search JSON index.
- [CONTEXT.md](./CONTEXT.md) — Project constitution, naming conventions, and coding standards.
