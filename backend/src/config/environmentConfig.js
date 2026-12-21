/**
 * @AUTHOR: Garima Mittal
 * @FILE: environmentConfig.js
 * @RESPONSIBILITY: Loads and validates backend environment variables for LearnSphere with safe defaults.
 * @DEPENDENCIES: dotenv
 */

const dotenv = require("dotenv");

dotenv.config();

const environmentConfig = Object.freeze({
  nodeEnvironment: process.env.NODE_ENV || "development",
  serverPort: Number(process.env.PORT) || 5000,
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  mongoDbUri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/learnsphere",
  jwtSecret: process.env.JWT_SECRET || "",
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiGenerationModel: process.env.GEMINI_GENERATION_MODEL || "gemini-2.5-flash",
  geminiEmbeddingModel: process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001",
  useAtlasVectorSearch: process.env.USE_ATLAS_VECTOR_SEARCH === "true",
  atlasVectorIndexName: process.env.ATLAS_VECTOR_INDEX_NAME || "learnsphere_chunk_vector_index",
  minSimilarityThreshold: Number(process.env.MIN_SIMILARITY_THRESHOLD) || 0.45,
  maxUploadSizeMb: Number(process.env.MAX_UPLOAD_SIZE_MB) || 10,
});

// Fail fast in production if critical secrets are missing so the server never runs insecurely.
function validateRequiredEnvironmentVariables() {
  if (!environmentConfig.jwtSecret) {
    if (environmentConfig.nodeEnvironment === "production") {
      throw new Error("Missing required environment variable: JWT_SECRET");
    }
    console.warn(
      "[LearnSphere Config Warning] JWT_SECRET is not set. Set JWT_SECRET in backend/.env before issuing tokens."
    );
  }
}

module.exports = {
  environmentConfig,
  validateRequiredEnvironmentVariables,
};
