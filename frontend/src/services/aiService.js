/**
 * @AUTHOR: Garima Mittal
 * @FILE: aiService.js
 * @RESPONSIBILITY: Provides API client methods for grounded RAG quiz generation and single-question regeneration.
 * @DEPENDENCIES: apiClient
 */

import apiClient from "./apiClient";

export async function generateGroundedQuiz(generationPayload) {
  const response = await apiClient.post("/ai/generate-quiz", generationPayload);
  return response.data;
}

export async function regenerateQuizQuestion(regenerationPayload) {
  const response = await apiClient.post("/ai/regenerate-question", regenerationPayload);
  return response.data;
}
