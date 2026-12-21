/**
 * @AUTHOR: Garima Mittal
 * @FILE: vectorRetrievalService.js
 * @RESPONSIBILITY: Generates Gemini vector embeddings via @google/genai and performs course-scoped hybrid vector retrieval (Atlas $vectorSearch with exact cosine similarity fallback).
 * @DEPENDENCIES: @google/genai, mongoose, environmentConfig, DocumentChunk, apiError
 */

const mongoose = require("mongoose");
const { GoogleGenAI } = require("@google/genai");
const { environmentConfig } = require("../config/environmentConfig");
const DocumentChunk = require("../models/documentChunkModel");
const ApiError = require("../utils/apiError");

const EMBEDDING_BATCH_SIZE = 20;
const FALLBACK_EMBEDDING_MODELS = ["gemini-embedding-001", "text-embedding-004"];
const DEFAULT_RETRIEVAL_TOP_K = 10;

let cachedGeminiClient = null;
let cachedGeminiApiKey = "";

function getGeminiClient() {
  const configuredApiKey = (environmentConfig.geminiApiKey || "").trim();
  if (!configuredApiKey) {
    throw new ApiError(
      500,
      "GEMINI_API_KEY is missing. Configure it in backend/.env before processing documents or generating quizzes.",
      "GEMINI_API_KEY_MISSING"
    );
  }

  if (!cachedGeminiClient || cachedGeminiApiKey !== configuredApiKey) {
    cachedGeminiClient = new GoogleGenAI({ apiKey: configuredApiKey });
    cachedGeminiApiKey = configuredApiKey;
  }

  return cachedGeminiClient;
}

function getCandidateEmbeddingModels() {
  const configuredModel = (environmentConfig.geminiEmbeddingModel || "").trim();
  const modelList = [];

  if (configuredModel) {
    modelList.push(configuredModel);
  }

  for (const fallbackModel of FALLBACK_EMBEDDING_MODELS) {
    if (!modelList.includes(fallbackModel)) {
      modelList.push(fallbackModel);
    }
  }

  return modelList;
}

function isModelNotFoundError(error) {
  const message = String(error?.message || "").toLowerCase();
  const status = error?.status || error?.statusCode;
  return (
    status === 404 ||
    message.includes("not found") ||
    message.includes("is not supported for embedcontent")
  );
}

function extractEmbeddingVectors(embeddingResponse) {
  if (Array.isArray(embeddingResponse?.embeddings)) {
    return embeddingResponse.embeddings.map((embeddingItem) => embeddingItem?.values || []);
  }
  if (Array.isArray(embeddingResponse?.embedding?.values)) {
    return [embeddingResponse.embedding.values];
  }
  return [];
}

async function callEmbedContentWithFallback(geminiClient, contentsPayload, preferredModel) {
  const candidateModels = preferredModel
    ? [preferredModel, ...getCandidateEmbeddingModels().filter((model) => model !== preferredModel)]
    : getCandidateEmbeddingModels();

  let lastError = null;
  for (const modelName of candidateModels) {
    try {
      const embeddingResponse = await geminiClient.models.embedContent({
        model: modelName,
        contents: contentsPayload,
      });

      const vectors = extractEmbeddingVectors(embeddingResponse);
      if (vectors.length > 0 && vectors.every((vector) => Array.isArray(vector) && vector.length > 0)) {
        return { vectors, modelUsed: modelName };
      }

      throw new Error(`Gemini embedding model "${modelName}" returned empty vectors.`);
    } catch (embedError) {
      lastError = embedError;
      if (!isModelNotFoundError(embedError)) {
        throw embedError;
      }
    }
  }

  throw lastError || new Error("Unable to generate embeddings with any configured Gemini model.");
}

async function generateEmbeddingForText(inputText, preferredModel = "") {
  const normalizedText = String(inputText || "").trim();
  if (!normalizedText) {
    throw new ApiError(400, "Cannot generate an embedding for empty text.", "EMPTY_EMBEDDING_INPUT");
  }

  const geminiClient = getGeminiClient();
  const { vectors } = await callEmbedContentWithFallback(
    geminiClient,
    normalizedText,
    preferredModel
  );
  return vectors[0];
}

async function generateEmbeddingsForTexts(textList, options = {}) {
  if (!Array.isArray(textList) || textList.length === 0) {
    return [];
  }

  const batchSize = options.batchSize || EMBEDDING_BATCH_SIZE;
  const geminiClient = getGeminiClient();
  const allEmbeddings = [];
  let activeModel = options.preferredModel || "";

  for (let startIndex = 0; startIndex < textList.length; startIndex += batchSize) {
    const textBatch = textList
      .slice(startIndex, startIndex + batchSize)
      .map((entry) => String(entry || "").trim());

    try {
      const batchResult = await callEmbedContentWithFallback(
        geminiClient,
        textBatch,
        activeModel
      );
      activeModel = batchResult.modelUsed;

      if (batchResult.vectors.length !== textBatch.length) {
        throw new Error(
          `Expected ${textBatch.length} embeddings in batch response, received ${batchResult.vectors.length}.`
        );
      }

      allEmbeddings.push(...batchResult.vectors);
    } catch (batchError) {
      // Fallback to sequential embedding calls if a batch request fails unexpectedly.
      if (isModelNotFoundError(batchError)) {
        throw batchError;
      }

      for (const singleText of textBatch) {
        const singleResult = await callEmbedContentWithFallback(
          geminiClient,
          singleText,
          activeModel
        );
        activeModel = singleResult.modelUsed;
        allEmbeddings.push(singleResult.vectors[0]);
      }
    }
  }

  return allEmbeddings;
}

function computeCosineSimilarity(vectorA, vectorB) {
  if (
    !Array.isArray(vectorA) ||
    !Array.isArray(vectorB) ||
    vectorA.length === 0 ||
    vectorA.length !== vectorB.length
  ) {
    return 0;
  }

  let dotProduct = 0;
  let magnitudeASquared = 0;
  let magnitudeBSquared = 0;

  for (let index = 0; index < vectorA.length; index += 1) {
    const valueA = vectorA[index];
    const valueB = vectorB[index];
    dotProduct += valueA * valueB;
    magnitudeASquared += valueA * valueA;
    magnitudeBSquared += valueB * valueB;
  }

  const denominator = Math.sqrt(magnitudeASquared) * Math.sqrt(magnitudeBSquared);
  if (denominator === 0) {
    return 0;
  }

  return dotProduct / denominator;
}

async function runAtlasVectorSearchForCourse(courseObjectId, queryEmbedding, topK) {
  const numCandidates = Math.max(topK * 10, 50);

  // Strictly scope $vectorSearch by courseId inside the vector index filter so cross-course chunks can never leak.
  const searchResults = await DocumentChunk.aggregate([
    {
      $vectorSearch: {
        index: environmentConfig.atlasVectorIndexName,
        path: "embedding",
        queryVector: queryEmbedding,
        numCandidates,
        limit: topK,
        filter: { courseId: courseObjectId },
      },
    },
    {
      $project: {
        _id: 1,
        courseId: 1,
        documentId: 1,
        chunkIndex: 1,
        text: 1,
        pageStart: 1,
        pageEnd: 1,
        similarityScore: { $meta: "vectorSearchScore" },
      },
    },
  ]);

  return searchResults.map((chunkDocument) => ({
    _id: chunkDocument._id,
    courseId: chunkDocument.courseId,
    documentId: chunkDocument.documentId,
    chunkIndex: chunkDocument.chunkIndex,
    text: chunkDocument.text,
    pageStart: chunkDocument.pageStart || 1,
    pageEnd: chunkDocument.pageEnd || 1,
    similarityScore: Number(chunkDocument.similarityScore || 0),
  }));
}

async function runCosineSimilaritySearchForCourse(courseObjectId, queryEmbedding, topK) {
  // Explicitly filter by courseId so retrieval never reads chunks belonging to any other course.
  const courseChunkRecords = await DocumentChunk.find({ courseId: courseObjectId })
    .select("_id courseId documentId chunkIndex text pageStart pageEnd embedding")
    .lean();

  if (courseChunkRecords.length === 0) {
    return { rankedChunks: [], totalCourseChunks: 0 };
  }

  const scoredChunks = courseChunkRecords
    .map((chunkDocument) => ({
      _id: chunkDocument._id,
      courseId: chunkDocument.courseId,
      documentId: chunkDocument.documentId,
      chunkIndex: chunkDocument.chunkIndex,
      text: chunkDocument.text,
      pageStart: chunkDocument.pageStart || 1,
      pageEnd: chunkDocument.pageEnd || 1,
      similarityScore: computeCosineSimilarity(queryEmbedding, chunkDocument.embedding),
    }))
    .sort((chunkA, chunkB) => chunkB.similarityScore - chunkA.similarityScore);

  return {
    rankedChunks: scoredChunks.slice(0, topK),
    totalCourseChunks: courseChunkRecords.length,
  };
}

function buildInsufficientContextResult({
  retrievalMethod,
  threshold,
  totalCourseChunks,
  highestSimilarity,
  reason,
}) {
  return {
    status: "insufficient_context",
    chunks: [],
    retrievalMethod,
    threshold,
    totalCourseChunks,
    highestSimilarity: Number((highestSimilarity || 0).toFixed(4)),
    reason,
  };
}

async function retrieveRelevantCourseChunks({
  courseId,
  queryText,
  topK = DEFAULT_RETRIEVAL_TOP_K,
  minSimilarity = environmentConfig.minSimilarityThreshold,
}) {
  if (!courseId || !mongoose.Types.ObjectId.isValid(String(courseId))) {
    throw new ApiError(400, "A valid courseId is required for retrieval.", "INVALID_COURSE_ID");
  }

  const normalizedQuery = String(queryText || "").trim();
  if (!normalizedQuery) {
    throw new ApiError(400, "A non-empty queryText is required for retrieval.", "EMPTY_QUERY_TEXT");
  }

  const courseObjectId = new mongoose.Types.ObjectId(String(courseId));
  const resolvedTopK = Math.max(1, Math.min(Number(topK) || DEFAULT_RETRIEVAL_TOP_K, 30));
  const similarityThreshold =
    Number.isFinite(Number(minSimilarity)) && Number(minSimilarity) >= 0
      ? Number(minSimilarity)
      : environmentConfig.minSimilarityThreshold;

  const totalCourseChunks = await DocumentChunk.countDocuments({ courseId: courseObjectId });
  if (totalCourseChunks === 0) {
    return buildInsufficientContextResult({
      retrievalMethod: "none",
      threshold: similarityThreshold,
      totalCourseChunks: 0,
      highestSimilarity: 0,
      reason:
        "This course has no processed study material chunks yet. Upload and process PDF/DOCX notes before generating a quiz.",
    });
  }

  const queryEmbedding = await generateEmbeddingForText(normalizedQuery);
  let rankedChunks = [];
  let retrievalMethod = "cosine_similarity_fallback";

  // Attempt MongoDB Atlas $vectorSearch first when enabled; automatically fall back to exact cosine similarity on local MongoDB.
  if (environmentConfig.useAtlasVectorSearch) {
    try {
      rankedChunks = await runAtlasVectorSearchForCourse(
        courseObjectId,
        queryEmbedding,
        resolvedTopK
      );
      retrievalMethod = "atlas_vector_search";
    } catch {
      const fallbackResult = await runCosineSimilaritySearchForCourse(
        courseObjectId,
        queryEmbedding,
        resolvedTopK
      );
      rankedChunks = fallbackResult.rankedChunks;
      retrievalMethod = "cosine_similarity_fallback";
    }
  } else {
    const cosineResult = await runCosineSimilaritySearchForCourse(
      courseObjectId,
      queryEmbedding,
      resolvedTopK
    );
    rankedChunks = cosineResult.rankedChunks;
  }

  const highestSimilarity = rankedChunks.length > 0 ? rankedChunks[0].similarityScore : 0;

  // Enforce the minimum similarity threshold so weak/off-topic matches refuse rather than causing hallucination.
  const qualifyingChunks = rankedChunks.filter(
    (chunkItem) => chunkItem.similarityScore >= similarityThreshold
  );

  if (qualifyingChunks.length === 0) {
    return buildInsufficientContextResult({
      retrievalMethod,
      threshold: similarityThreshold,
      totalCourseChunks,
      highestSimilarity,
      reason: `No course study material chunks met the minimum similarity threshold (${similarityThreshold.toFixed(
        2
      )}). Highest match score was ${highestSimilarity.toFixed(
        2
      )}. Try a topic closer to the uploaded lecture notes or upload more relevant material.`,
    });
  }

  return {
    status: "ok",
    chunks: qualifyingChunks.map((chunkItem) => ({
      ...chunkItem,
      similarityScore: Number(chunkItem.similarityScore.toFixed(4)),
    })),
    retrievalMethod,
    threshold: similarityThreshold,
    totalCourseChunks,
    highestSimilarity: Number(highestSimilarity.toFixed(4)),
  };
}

module.exports = {
  getGeminiClient,
  getCandidateEmbeddingModels,
  generateEmbeddingForText,
  generateEmbeddingsForTexts,
  computeCosineSimilarity,
  retrieveRelevantCourseChunks,
};
