/**
 * @AUTHOR: Garima Mittal
 * @FILE: vectorRetrievalService.js
 * @RESPONSIBILITY: Generates Gemini vector embeddings via @google/genai and provides cosine similarity utilities for RAG retrieval.
 * @DEPENDENCIES: @google/genai, environmentConfig, apiError
 */

const { GoogleGenAI } = require("@google/genai");
const { environmentConfig } = require("../config/environmentConfig");
const ApiError = require("../utils/apiError");

const EMBEDDING_BATCH_SIZE = 20;
const FALLBACK_EMBEDDING_MODELS = ["gemini-embedding-001", "text-embedding-004"];

let cachedGeminiClient = null;
let cachedGeminiApiKey = "";

function getGeminiClient() {
  const configuredApiKey = (environmentConfig.geminiApiKey || "").trim();
  if (!configuredApiKey) {
    throw new ApiError(
      500,
      "GEMINI_API_KEY is missing. Configure it in backend/.env before processing documents.",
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

module.exports = {
  getGeminiClient,
  getCandidateEmbeddingModels,
  generateEmbeddingForText,
  generateEmbeddingsForTexts,
  computeCosineSimilarity,
};
