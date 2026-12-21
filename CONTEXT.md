# LEARNSPHERE — Project Constitution (`CONTEXT.md`)

> **Tagline:** Turn Study Materials into Smarter Learning.
> **Purpose:** Single source of truth for schemas, naming rules, file headers, RBAC matrix, API contracts, and AI/RAG guardrails. Read this file and `IMPLEMENTATION_PLAN.md` at the start of every milestone.

---

## 1. Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React (Vite, ES6+), Tailwind CSS, React Router DOM, Axios, Lucide React, React Hook Form + Zod, Recharts |
| **Backend** | Node.js + Express.js, MongoDB + Mongoose, `jsonwebtoken`, `bcryptjs`, Multer (private disk storage), `helmet`, `cors`, `express-rate-limit`, `zod` |
| **AI & RAG** | `@google/genai` (official SDK), `gemini-2.5-flash` (Structured JSON Outputs via `responseSchema`), `gemini-embedding-001` (with `text-embedding-004` fallback configurable via env), Hybrid Vector Search (Atlas `$vectorSearch` + exact cosine similarity fallback) |
| **Doc Processing** | `pdf-parse` (PDF extraction with page boundaries), `mammoth` (DOCX extraction), safe `.doc` rejection/handling & scanned-PDF detection (< 50 meaningful chars) |

---

## 2. Clean Naming & File Header Standards (MANDATORY)

- **Zero Cryptic Abbreviations:** Never use `procDoc`, `genQ`, `resData`, `cb`, `tmp`, `mgr`, `util2`, or single-letter variables (`d`, `q`, `c`, `x`) outside standard `.map((item) => ...)` callbacks.
- **Role-Suffixed File Names:** e.g., `authController.js`, `courseController.js`, `documentProcessingService.js`, `ragQuizGenerationService.js`, `vectorRetrievalService.js`, `privateStorageService.js`, `roleAuthorizationMiddleware.js`, `quizValidationSchema.js`.
- **Action-Explicit Functions:** e.g., `extractTextFromUploadedDocument`, `splitTextIntoOverlappingChunks`, `retrieveRelevantCourseChunks`, `generateGroundedQuizFromChunks`, `validateQuizCitationsAgainstChunks`, `stripAnswerKeyForStudentView`, `calculateAndRecordQuizAttempt`.
- **Explicit Variables & State:** e.g., `retrievedDocumentChunks`, `untrustedStudyMaterialXml`, `isStudentEnrolledInCourse`, `approvedQuizQuestions`, `studentSubmittedAnswers`.
- **Modularity:** Single-responsibility functions, generally under ~35 lines where practical.
- **Purposeful Inline Comments:** Explain *why* guardrails exist above RBAC checks, MIME/magic-byte checks, overlapping chunking, similarity thresholds, XML prompt-injection delimiters, Zod output validation, and answer-key stripping.

### Mandatory Top-of-File Header (Every `.js` and `.jsx` file)

```javascript
/**
 * @AUTHOR: Garima Mittal
 * @FILE: <exactFilename.js>
 * @RESPONSIBILITY: <Single concise sentence describing this file's exact role in LEARNSPHERE.>
 * @DEPENDENCIES: <Comma-separated list of imported packages, models, or internal services>
 */
```

---

## 3. Repository Structure

```text
LearnSphere/
├── README.md
├── ARCHITECTURE.md
├── CONTEXT.md
├── IMPLEMENTATION_PLAN.md
├── ROUTES.md
├── ENVIRONMENT.md
├── .gitignore
├── frontend/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── src/
│       ├── components/
│       │   ├── common/
│       │   ├── instructor/
│       │   └── student/
│       ├── pages/
│       │   ├── auth/
│       │   ├── instructor/
│       │   └── student/
│       ├── layouts/
│       ├── context/
│       ├── hooks/
│       ├── services/
│       ├── utils/
│       ├── routes/
│       ├── index.css
│       ├── main.jsx
│       └── App.jsx
└── backend/
    ├── .env.example
    ├── package.json
    ├── server.js
    ├── private_uploads/       # Git-ignored private disk storage (NEVER mounted statically)
    ├── tests/
    └── src/
        ├── config/
        ├── models/
        │   └── plugins/
        │       └── auditPlugin.js
        ├── controllers/
        ├── routes/
        ├── middleware/
        ├── services/
        ├── validators/
        ├── scripts/
        │   └── seed.js
        ├── utils/
        └── app.js
```

---

## 4. Mongoose Schemas & Indexes

Every domain model MUST attach `auditPlugin` (`backend/src/models/plugins/auditPlugin.js`), which enforces `{ timestamps: true }` and adds `updatedBy: { type: Schema.Types.ObjectId, ref: "User", default: null }`.

1. **`User`**
   - `name`: String (required, trim)
   - `email`: String (required, unique, lowercase, trim)
   - `password`: String (required, `select: false`, bcrypt hashed)
   - `role`: String (enum: `["instructor", "student"]`, required)
   - Indexes: unique `{ email: 1 }`

2. **`Course`**
   - `title`: String (required, trim)
   - `description`: String (required)
   - `category`: String (required, trim)
   - `thumbnail`: String (default: `""`)
   - `instructorId`: ObjectId ref `"User"` (required)
   - `status`: String (enum: `["draft", "published"]`, default: `"draft"`)
   - Indexes: `{ instructorId: 1 }`, `{ status: 1 }`, `{ category: 1, status: 1 }`

3. **`Document`**
   - `courseId`: ObjectId ref `"Course"` (required)
   - `uploadedBy`: ObjectId ref `"User"` (required)
   - `originalFileName`: String (required, sanitized)
   - `storedFileName`: String (required, UUID-prefixed on disk)
   - `mimeType`: String (required)
   - `extension`: String (enum: `[".pdf", ".doc", ".docx"]`)
   - `sizeBytes`: Number (required)
   - `processingStatus`: String (enum: `["Uploaded", "Processing", "Processed", "Failed"]`, default: `"Uploaded"`)
   - `processingError`: String (default: `""`)
   - `pageCount`: Number (default: `0`)
   - `chunkCount`: Number (default: `0`)
   - `processedAt`: Date (default: `null`)
   - Indexes: `{ courseId: 1, processingStatus: 1 }`

4. **`DocumentChunk`**
   - `courseId`: ObjectId ref `"Course"` (required)
   - `documentId`: ObjectId ref `"Document"` (required)
   - `chunkIndex`: Number (required)
   - `text`: String (required)
   - `embedding`: `[Number]` (required)
   - `pageStart`: Number (default: `1`)
   - `pageEnd`: Number (default: `1`)
   - Indexes: `{ courseId: 1 }`, `{ documentId: 1 }`, compound `{ documentId: 1, chunkIndex: 1 }`

5. **`Quiz`**
   - `courseId`: ObjectId ref `"Course"` (required)
   - `createdBy`: ObjectId ref `"User"` (required)
   - `title`: String (required, trim)
   - `topicFocus`: String (required, trim)
   - `difficulty`: String (enum: `["easy", "medium", "hard"]`, default: `"medium"`)
   - `questionType`: String (enum: `["mcq", "true_false", "mixed"]`, default: `"mcq"`)
   - `status`: String (enum: `["draft", "approved", "published"]`, default: `"draft"`)
   - `questions`: Array of embedded subdocuments:
     - `questionText`: String (required)
     - `questionType`: String (enum: `["mcq", "true_false"]`, required)
     - `options`: `[String]` (required, no duplicates, min 2)
     - `correctAnswer`: String (required, must exist in `options`)
     - `explanation`: String (required)
     - `difficulty`: String (enum: `["easy", "medium", "hard"]`)
     - `marks`: Number (required, min: 1)
     - `sourceChunks`: `[ObjectId]` ref `"DocumentChunk"` (required)
     - `isApproved`: Boolean (default: `false`)
   - `totalMarks`: Number (computed pre-save)
   - `publishedAt`: Date (default: `null`)
   - Indexes: `{ courseId: 1, status: 1 }`, `{ createdBy: 1 }`

6. **`Enrollment`**
   - `studentId`: ObjectId ref `"User"` (required)
   - `courseId`: ObjectId ref `"Course"` (required)
   - `enrolledAt`: Date (default: `Date.now`)
   - Indexes: compound unique `{ studentId: 1, courseId: 1 }`

7. **`QuizAttempt`**
   - `studentId`: ObjectId ref `"User"` (required)
   - `quizId`: ObjectId ref `"Quiz"` (required)
   - `courseId`: ObjectId ref `"Course"` (required)
   - `answers`: Array of `{ questionId: ObjectId, selectedAnswer: String, isCorrect: Boolean, marksAwarded: Number, correctAnswer: String, explanation: String }`
   - `totalMarks`: Number (required)
   - `obtainedMarks`: Number (required)
   - `percentage`: Number (required)
   - `submittedAt`: Date (default: `Date.now`)
   - Indexes: `{ studentId: 1, courseId: 1 }`, `{ quizId: 1, studentId: 1 }`

---

## 5. RBAC Matrix

| Resource / Action | Unauthenticated | Student | Instructor (Non-Owner) | Instructor (Owner) |
| :--- | :---: | :---: | :---: | :---: |
| Register / Login / Demo Login | Allow | Allow | Allow | Allow |
| `GET /api/auth/me` | Deny (401) | Allow | Allow | Allow |
| Browse published courses | Allow / Auth | Allow | Allow | Allow |
| View draft course details | Deny | Deny (403) | Deny (403) | Allow |
| Create / Edit / Delete / Publish course | Deny (401) | Deny (403) | Deny (403) | Allow |
| Upload / Delete course document | Deny (401) | Deny (403) | Deny (403) | Allow |
| Download course document | Deny (401) | Enrolled only | Deny (403) | Allow |
| Generate / Regenerate quiz via AI | Deny (401) | Deny (403) | Deny (403) | Allow |
| Edit / Delete / Approve / Publish quiz | Deny (401) | Deny (403) | Deny (403) | Allow |
| `GET /api/quizzes/:id` | Deny (401) | Published + Enrolled (**answer key stripped**) | Deny (403) | Full quiz + citations |
| Enroll in published course | Deny (401) | Allow | Deny (403) | Deny (403) |
| Submit quiz attempt | Deny (401) | Enrolled + Published quiz | Deny (403) | Deny (403) |
| View own progress / attempts | Deny (401) | Allow | Deny (403) | Deny (403) |

---

## 6. REST API Endpoints Summary

- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- **Courses:** `GET /api/courses`, `POST /api/courses`, `GET /api/courses/:id`, `PUT /api/courses/:id`, `DELETE /api/courses/:id`, `POST /api/courses/:id/publish`, `GET /api/instructor/analytics`
- **Documents:** `POST /api/courses/:id/documents`, `GET /api/courses/:id/documents`, `GET /api/documents/:id/status`, `GET /api/documents/:id/download`, `DELETE /api/documents/:id`
- **AI & Quizzes:** `POST /api/ai/generate-quiz`, `POST /api/ai/regenerate-question`, `GET /api/courses/:id/quizzes`, `GET /api/quizzes/:id`, `PUT /api/quizzes/:id/questions/:questionId`, `DELETE /api/quizzes/:id/questions/:questionId`, `POST /api/quizzes/:id/approve`, `POST /api/quizzes/:id/publish`
- **Student:** `GET /api/student/courses`, `POST /api/courses/:id/enroll`, `GET /api/student/progress`, `POST /api/quizzes/:id/attempts`, `GET /api/student/attempts`

---

## 7. Document Processing & RAG Guardrails

1. **Private Upload Validation:** Max 10MB; allow `.pdf`, `.doc`, `.docx`; validate extension + MIME + magic bytes (`%PDF` for PDF, `PK\x03\x04` for DOCX, `D0 CF 11 E0` for DOC); sanitize filename; store in `backend/private_uploads/` with UUID filename.
2. **Idempotent Extraction & Chunking:** Before re-inserting chunks, delete existing chunks for `documentId`. Reject scanned/image-only PDFs with < 50 meaningful characters. Reject legacy `.doc` gracefully if plain extraction is unavailable with a clear message instructing conversion to `.docx`/`.pdf`. Chunk size: ~900 chars with ~150-char overlap, preserving `pageStart` / `pageEnd`.
3. **Hybrid Course-Scoped Vector Retrieval:** Embed topic query with Gemini. Strictly scope by `courseId` (and verify `instructorId` ownership). Primary path: MongoDB Atlas `$vectorSearch` when `USE_ATLAS_VECTOR_SEARCH=true`. Automatic fallback: exact cosine similarity over course `DocumentChunk` embeddings.
4. **Relevance Threshold:** Enforce minimum similarity threshold (default `0.45`, configurable via `MIN_SIMILARITY_THRESHOLD`). Return `insufficient_context` if no chunks qualify instead of hallucinating.
5. **Prompt-Injection Defense:** Wrap retrieved chunks inside `<untrusted_study_material>` XML tags with strict system instruction treating enclosed text strictly as untrusted data.
6. **Structured JSON + Zod Citation Validation:** Use Gemini `responseSchema`. Validate every question with Zod: `sourceChunks` must be a non-empty subset of the actually retrieved chunk IDs, `correctAnswer` must be present in `options`, reject duplicate options.
7. **Human-in-the-Loop Gate:** AI quizzes always save as `draft`. Publishing requires parent course status = `published` AND all questions `isApproved === true`.
8. **Answer-Key Stripping:** Student `GET /api/quizzes/:id` strips `correctAnswer`, `explanation`, and internal `sourceChunks` until after submission. Grading occurs strictly on the backend.

---

## 8. UI/UX Design Tokens

- **Aesthetic:** Crisp SaaS inspired by Linear, Notion, and Stripe
- **Primary:** Indigo `#4F46E5` (hover `#4338CA`)
- **Accent:** Violet `#7C3AED`
- **Backgrounds:** Slate `#F8FAFC`, Pure White `#FFFFFF`
- **Borders:** Crisp 1px `#E2E8F0`
- **Typography:** `Inter`, clear hierarchy, `tabular-nums` for analytics metrics
- **States:** Skeleton loaders, toast notifications, empty states, confirmation modals
