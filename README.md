# LearnSphere

> **Turn Study Materials into Smarter Learning.**  
> Enterprise-grade AI-powered Learning Management System (LMS) with grounded Retrieval-Augmented Generation (RAG), human-in-the-loop quiz governance, and defense-in-depth exam security.

![Author](https://img.shields.io/badge/Author-Garima%20Mittal-4F46E5?style=flat-square)
![Stack](https://img.shields.io/badge/Stack-MERN%20%2B%20Gemini%20AI-7C3AED?style=flat-square)
![RAG](https://img.shields.io/badge/RAG-Hybrid%20Vector%20Search-0EA5E9?style=flat-square)
![Security Guardrails](https://img.shields.io/badge/Security%20Guardrails-Passing%20(21%2F21)-16A34A?style=flat-square)

---

## Executive Summary

**LearnSphere** transforms static lecture notes (`.pdf` and `.docx`) into citation-verified, instructor-approved assessments delivered through a secure student portal. Built on the MERN stack with Google's official `@google/genai` SDK, LearnSphere eliminates LLM hallucinations and common ed-tech security flaws by enforcing **course-scoped hybrid vector retrieval**, **XML prompt-injection isolation**, **Zod citation verification**, **mandatory human-in-the-loop review**, **private magic-byte-validated document storage**, **pre-submission answer-key stripping**, and **backend-only grading**.

---

## Problem Statement ➔ LearnSphere Solution Mapping

| Industry / Academic Problem | LearnSphere Architectural Solution |
| :--- | :--- |
| **Hallucinated AI Quiz Questions** | Hybrid course-scoped RAG (`$vectorSearch` + exact cosine similarity fallback) with `MIN_SIMILARITY_THRESHOLD=0.45` refuses off-topic prompts with `insufficient_context`. |
| **Unverifiable AI Content** | Every question carries `sourceChunks` ObjectIds validated by Zod against retrieved chunks, displayed beside source document names and page ranges during instructor review. |
| **Prompt Injection in Uploaded PDFs** | Untrusted study material is wrapped inside `<untrusted_study_material>` XML delimiters with regex tag neutralization and strict system instructions treating text solely as data. |
| **Unreviewed Questions Going Live** | AI quizzes always persist as `draft` with `isApproved: false`. Publishing enforces a 3-gate FSM check (approved status, all questions approved, parent course `published`). |
| **Answer-Key Leakage in DevTools** | `stripAnswerKeyForStudentView` removes `correctAnswer`, `explanation`, and `sourceChunks` from every pre-submission student payload. |
| **Client-Side Score Tampering** | `submitQuizAttemptSchema` strips unknown fields and `calculateAndRecordQuizAttempt` grades exclusively against MongoDB's authoritative `Quiz` document. |
| **Unsafe File Uploads & Public URLs** | Files are stored outside static web roots in `backend/private_uploads/` with UUID filenames, MIME/extension/magic-byte verification, path-traversal guards, and enrollment-gated downloads. |
| **Scanned/Legacy Document Failures** | Extraction rejects scanned/image-only PDFs (< 50 alphanumeric chars) and legacy binary `.doc` files with clear actionable error states instead of indexing noise. |

---

## Core Feature Deep Dive

- **Role-Based Access Control & Ownership Isolation:** Stateless JWT authentication (`bcryptjs` hashed passwords with `select: false`) enforced by `authenticateUser`, `authorizeRole`, and `verifyCourseOwnership`.
- **Private Document Pipeline:** Drag-and-drop uploads with Multer disk storage, `%PDF` / `PK\x03\x04` / `D0 CF 11 E0` magic-byte checks, background extraction via `pdf-parse` and `mammoth`, ~900-char overlapping chunks (~150-char overlap) with `pageStart`/`pageEnd`, and idempotent re-processing.
- **Grounded Gemini AI Quiz Generator:** Structured JSON Outputs (`responseSchema`) via `@google/genai` with configurable topic focus, question count (3–15), difficulty (`easy`/`medium`/`hard`), type (`mcq`/`true_false`/`mixed`), and marks per question.
- **Instructor Review & Publishing Workspace:** Side-by-side source citation excerpts, inline question editing (auto-resets live quizzes to `draft`), single-question RAG regeneration, bulk/individual approval, and guarded publishing.
- **Student Portal & Analytics Dashboards:** Searchable course catalog, duplicate-safe enrollment (`409 ALREADY_ENROLLED`), distraction-free quiz attempt engine, post-submission review with explanations, and live **Recharts** analytics for both roles.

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

```bash
# 1. Install dependencies
npm --prefix backend install
npm --prefix frontend install

# 2. Configure environment variables
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Add your MONGODB_URI, JWT_SECRET, and GEMINI_API_KEY in backend/.env

# 3. Seed realistic demo data (idempotent)
npm --prefix backend run seed

# 4. Run automated security & guardrail tests
npm --prefix backend test

# 5. Start backend API (port 5000) and frontend dev server (port 5173)
npm --prefix backend run dev
npm --prefix frontend run dev

# 6. Production frontend build check
npm --prefix frontend run build
```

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
