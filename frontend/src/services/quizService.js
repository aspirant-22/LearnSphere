/**
 * @AUTHOR: Garima Mittal
 * @FILE: quizService.js
 * @RESPONSIBILITY: Provides API client methods for instructor quiz listing, citation-populated retrieval, question editing/deletion, approval, and publishing.
 * @DEPENDENCIES: apiClient
 */

import apiClient from "./apiClient";

export async function fetchInstructorQuizzes(queryParams = {}) {
  const response = await apiClient.get("/quizzes", { params: queryParams });
  return response.data.quizzes || [];
}

export async function fetchCourseQuizzes(courseId) {
  const response = await apiClient.get(`/courses/${courseId}/quizzes`);
  return response.data.quizzes || [];
}

export async function fetchQuizById(quizId) {
  const response = await apiClient.get(`/quizzes/${quizId}`);
  return response.data;
}

export async function updateQuizMetadata(quizId, updatePayload) {
  const response = await apiClient.put(`/quizzes/${quizId}`, updatePayload);
  return response.data;
}

export async function updateQuizQuestion(quizId, questionId, updatePayload) {
  const response = await apiClient.put(
    `/quizzes/${quizId}/questions/${questionId}`,
    updatePayload
  );
  return response.data;
}

export async function deleteQuizQuestion(quizId, questionId) {
  const response = await apiClient.delete(
    `/quizzes/${quizId}/questions/${questionId}`
  );
  return response.data;
}

export async function approveQuizById(quizId, approveAll = true) {
  const response = await apiClient.post(`/quizzes/${quizId}/approve`, {
    approveAll,
  });
  return response.data;
}

export async function publishQuizById(quizId) {
  const response = await apiClient.post(`/quizzes/${quizId}/publish`);
  return response.data;
}
