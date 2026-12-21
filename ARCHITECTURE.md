# LearnSphere — System Architecture (`ARCHITECTURE.md`)

> Deep-dive technical specification covering the document ingestion pipeline, hybrid vector retrieval engine, and defense-in-depth security architecture.  
> **Author:** Garima Mittal

---

## 1. Document Processing & Chunking Pipeline

All uploaded study materials flow through `backend/src/services/documentProcessingService.js` asynchronously after passing Multer and magic-byte validation.

### Pipeline Stages

1. **Private Intake (`Uploaded`):**
   - `privateStorageService.js` validates file size (≤ `MAX_UPLOAD_SIZE_MB`, default `10 MB`), extension (`.pdf`, `.doc`, `.docx`), MIME type, and leading magic bytes:
     - `.pdf`: `%PDF` (`25 50 44 46`)
     - `.docx`: ZIP header (`50 4B 03 04`)
     - `.doc`: OLE Compound File header (`D0 CF 11 E0 A1 B1 1A E1`)
   - Stored in `backend/private_uploads/` under a random UUID filename (`crypto.randomUUID() + extension`).
   - Internal `storedFileName` is never returned in API JSON responses.

2. **Format-Aware Extraction (`Processing`):**
   - **PDF (`.pdf`):** Parsed with `pdf-parse` (`PDFParse`) capturing per-page text segments (`pageNumber`, `text`).
   - **DOCX (`.docx`):** Parsed with `mammoth.extractRawText()`.
   - **Legacy DOC (`.doc`):** Rejected cleanly (`422 LEGACY_DOC_UNSUPPORTED`) with clear instructions to convert to `.docx` or text-based `.pdf`.
   - **Scanned/Image-Only Detection:** `countMeaningfulCharacters()` requires at least **50 alphanumeric characters** (`MINIMUM_MEANINGFUL_CHARACTERS = 50`), preventing OCR-free blank PDFs from polluting vector indices (`422 SCANNED_OR_EMPTY_DOCUMENT`).

3. **Text Cleaning & Overlapping Chunking:**
   - Removes null bytes, collapses redundant spaces/newlines, and builds a continuous offset map preserving `pageStart` and `pageEnd`.
   - **Target Chunk Size:** `900` characters (`TARGET_CHUNK_SIZE_CHARS`).
   - **Chunk Overlap:** `150` characters (`CHUNK_OVERLAP_CHARS`).
   - **Natural Boundary Snapping:** Prefers paragraph breaks (`\n\n`), line breaks (`\n`), sentence endings (`. `, `? `, `! `), or word breaks within the trailing 40% of the chunk window so definitions and formulas are rarely cut mid-thought.

4. **Batched Gemini Embeddings & Idempotent Persistence (`Processed` | `Failed`):**
   - Calls `@google/genai` `embedContent()` in batches of `20` using `GEMINI_EMBEDDING_MODEL` (default `gemini-embedding-001`, falling back to `text-embedding-004` only on `404` model-not-found errors).
   - **Zero-Data-Loss Ordering:** Generates all embeddings *before* deleting old chunks so transient API outages never wipe an existing searchable index.
   - **Idempotency:** Calls `DocumentChunk.deleteMany({ documentId })` immediately prior to `insertMany(...)` so retries/reprocessing never produce duplicate chunks.
   - Concurrency guard `activeProcessingDocumentIds` prevents overlapping background runs for the same document.

---

## 2. Hybrid Course-Scoped Vector Retrieval

Implemented in `backend/src/services/vectorRetrievalService.js`, retrieval strictly enforces tenant/course isolation at the query layer.

```text
Instructor Topic Query
        │
        ▼
generateEmbeddingForText(topic)  ──► Gemini (gemini-embedding-001)
        │
        ▼
countDocuments({ courseId }) == 0? ──(yes)──► insufficient_context
        │ (no)
        ▼
USE_ATLAS_VECTOR_SEARCH === true?
   ├── YES ──► MongoDB Atlas $vectorSearch (filter: { courseId })
   │               └── on error ──► Automatic Fallback ▼
   └── NO  ──► runCosineSimilaritySearchForCourse(courseId)
                   (exact dot-product cosine similarity over course chunks)
        │
        ▼
Filter: similarityScore >= MIN_SIMILARITY_THRESHOLD (default 0.45)
        │
        ├── 0 matches ──► return { status: "insufficient_context" }
        └── >=1 match ──► return top-K grounded chunks with scores & page ranges
```

### Key Properties
- **Zero Cross-Course Leakage:** Both `$vectorSearch` (`filter: { courseId }`) and cosine fallback (`DocumentChunk.find({ courseId })`) scope retrieval strictly to the requested course ID after verifying instructor ownership.
- **Anti-Hallucination Gate:** If no chunk meets `MIN_SIMILARITY_THRESHOLD`, the pipeline returns `insufficient_context` without calling the generation model.
- **Portable Local/Cloud Mode:** Works identically on MongoDB Atlas (`USE_ATLAS_VECTOR_SEARCH=true`) and local MongoDB (`USE_ATLAS_VECTOR_SEARCH=false`).

---

## 3. Defense-in-Depth Security Layers

| Layer | Mechanism | Enforcement File(s) |
| :--- | :--- | :--- |
| **1. Transport & API Hardening** | `helmet()` security headers, strict CORS allowlist (`CLIENT_ORIGIN`), `express-rate-limit` (300/15m global, 40/15m auth), 2 MB JSON body cap. | `backend/src/app.js`, `backend/src/routes/authRoutes.js` |
| **2. Authentication** | `bcryptjs` (salt rounds: 10), `password: { select: false }`, JSON transform strips password hash & `__v`, signed JWT verification. | `userModel.js`, `authenticationMiddleware.js`, `jwtTokenService.js` |
| **3. Authorization (RBAC + Ownership)** | Role middleware (`authorizeRole`) + owner check (`isInstructorCourseOwner` / `verifyCourseOwnership`) ensuring zero cross-instructor access. | `roleAuthorizationMiddleware.js`, `courseOwnershipMiddleware.js` |
| **4. Private File Isolation** | Uploads stored outside static web roots (`backend/private_uploads/`); magic-byte validation; filename sanitization; `resolvePrivateDocumentPath()` blocks `../`, `..\\`, null bytes; downloads gated by ownership or active enrollment with `X-Content-Type-Options: nosniff` & `Cache-Control: private, no-store`. | `privateStorageService.js`, `documentController.js` |
| **5. Prompt-Injection Defense** | `sanitizeChunkTextForXml()` neutralizes embedded `<untrusted_study_material>` / `</untrusted_study_material>` tags before wrapping inside XML data delimiters alongside strict system instructions. | `ragQuizGenerationService.js` |
| **6. LLM Output & Citation Validation** | Gemini Structured JSON `responseSchema` + Zod `validateGeneratedQuizPayload()` checks: non-empty `sourceChunks` subset of retrieved IDs, unique options (no duplicates), `correctAnswer` verbatim in `options`, MCQ ≥ 4 options. | `quizValidationSchema.js`, `ragQuizGenerationService.js` |
| **7. Human-in-the-Loop Governance** | AI quizzes always save as `draft` with `isApproved: false`. Publishing requires `status === "approved"`, every question `isApproved === true`, and parent course `status === "published"`. Editing/regenerating a live quiz resets it to `draft`. | `aiController.js`, `quizController.js` |
| **8. Exam Integrity & Auditability** | `stripAnswerKeyForStudentView()` removes `correctAnswer`, `explanation`, and `sourceChunks` pre-submission. `calculateAndRecordQuizAttempt()` grades exclusively on the backend against MongoDB. All 7 models attach `auditPlugin` (`timestamps: true` + `updatedBy`). | `studentController.js`, `auditPlugin.js` |

---

## 4. Audit Plugin & Data Consistency

Every Mongoose domain model (`User`, `Course`, `Document`, `DocumentChunk`, `Quiz`, `Enrollment`, `QuizAttempt`) registers `backend/src/models/plugins/auditPlugin.js`:
- Enables `{ timestamps: true }` (`createdAt`, `updatedAt`).
- Adds `updatedBy: ObjectId` referencing `"User"`.
- `Quiz` pre-save hook recalculates `totalMarks` automatically from constituent question marks.
- `Enrollment` enforces a unique compound index `{ studentId: 1, courseId: 1 }` preventing race-condition duplicate enrollments (`11000` mapped to `409 ALREADY_ENROLLED`).
