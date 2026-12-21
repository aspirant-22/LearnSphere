# LearnSphere — Environment & Atlas Vector Search Setup (`ENVIRONMENT.md`)

> Complete configuration guide for local development, cloud deployment, Gemini AI API keys, and MongoDB Atlas Vector Search indexing.  
> **Author:** Garima Mittal

---

## 1. Backend Environment Variables (`backend/.env`)

Copy `backend/.env.example` to `backend/.env` and configure the following variables:

| Variable | Required | Default | Local Example | Production / Cloud Guidance |
| :--- | :---: | :--- | :--- | :--- |
| `NODE_ENV` | Yes | `development` | `development` | Set to `production` to fail fast if `JWT_SECRET` is missing. |
| `PORT` | No | `5000` | `5000` | Match your cloud host's injected port (e.g., Render, Railway, Fly.io). |
| `CLIENT_ORIGIN` | Yes | `http://localhost:5173` | `http://localhost:5173` | Comma-separated allowlist of deployed frontend origins (no trailing slash). |
| `MONGODB_URI` | Yes | `mongodb://127.0.0.1:27017/learnsphere` | `mongodb://127.0.0.1:27017/learnsphere` | Use your MongoDB Atlas SRV connection string (`mongodb+srv://...`). |
| `JWT_SECRET` | Yes | *(empty)* | `long_random_32_plus_char_secret` | Generate via `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`. |
| `JWT_EXPIRES_IN` | No | `7d` | `7d` | Adjust token lifetime to match institutional security policy. |
| `GEMINI_API_KEY` | Yes (AI) | *(empty)* | `AIzaSy...` | Required for document embeddings and quiz generation. Never commit to Git. |
| `GEMINI_GENERATION_MODEL` | No | `gemini-helium` | `gemini-helium` | Generation model supporting Structured JSON Outputs (`responseSchema`). |
| `GEMINI_EMBEDDING_MODEL` | No | `gemini-embedding-001` | `gemini-embedding-001` | Produces **3072-dimensional** vectors (auto-falls back to `text-embedding-004` on 404). |
| `USE_ATLAS_VECTOR_SEARCH` | No | `false` | `false` | Set to `true` only after creating the Atlas Vector Search index below. |
| `ATLAS_VECTOR_INDEX_NAME` | No | `learnsphere_chunk_vector_index` | `learnsphere_chunk_vector_index` | Must exactly match the index name configured in MongoDB Atlas. |
| `MIN_SIMILARITY_THRESHOLD` | No | `0.45` | `0.45` | Minimum cosine/vector score required before generating quiz questions. |
| `MAX_UPLOAD_SIZE_MB` | No | `10` | `10` | Maximum permitted file size per uploaded `.pdf`, `.doc`, or `.docx`. |

---

## 2. Frontend Environment Variables (`frontend/.env`)

Copy `frontend/.env.example` to `frontend/.env`:

| Variable | Required | Default | Local Example | Production / Cloud Guidance |
| :--- | :---: | :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Yes | `http://localhost:5000/api` | `http://localhost:5000/api` | Set to your deployed backend API base URL including `/api`. |

> **Security Note:** Never place `GEMINI_API_KEY`, `JWT_SECRET`, or `MONGODB_URI` in `frontend/.env` — all `VITE_*` variables are publicly bundled into client JavaScript.

---

## 3. Gemini API Setup

1. Create an API key in [Google AI Studio](https://aistudio.google.com/).
2. Add the key to `backend/.env` as `GEMINI_API_KEY`.
3. LearnSphere uses the official `@google/genai` SDK (`^3.12.0`):
   - **Embeddings:** `gemini-embedding-001` (3072 dimensions).
   - **Quiz Generation:** `GEMINI_GENERATION_MODEL` with `responseMimeType: "application/json"`, strict `responseSchema`, and `temperature: 0.2`.

---

## 4. MongoDB Atlas Vector Search JSON Index Definition (`3072` Dimensions)

When deploying to **MongoDB Atlas** with `USE_ATLAS_VECTOR_SEARCH=true`, create a Vector Search Index on the **`documentchunks`** collection with the exact name **`learnsphere_chunk_vector_index`** using the JSON definition below:

```json
{
  "fields": [
    {
      "type": "vector",
      "path": "embedding",
      "numDimensions": 3072,
      "similarity": "cosine"
    },
    {
      "type": "filter",
      "path": "courseId"
    }
  ]
}
```

### Why the `courseId` Filter Field Is Mandatory
LearnSphere scopes every `$vectorSearch` aggregation with `filter: { courseId: courseObjectId }`. Indexing `courseId` as a `filter` field guarantees:
1. Fast pre-filtering inside the HNSW vector index.
2. Strict zero-leakage isolation so chunks from Course A can never appear during quiz generation for Course B.

> **Local MongoDB Fallback:** When `USE_ATLAS_VECTOR_SEARCH=false` (or if Atlas Vector Search returns an index error), `vectorRetrievalService.js` transparently falls back to exact cosine similarity over course-scoped `DocumentChunk` records.
