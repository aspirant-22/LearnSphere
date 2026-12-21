/**
 * @AUTHOR: Garima Mittal
 * @FILE: studentService.js
 * @RESPONSIBILITY: Provides API client functions for the student course catalog, enrollments, workspaces, quiz attempts, progress analytics, and instructor analytics.
 * @DEPENDENCIES: apiClient
 */

import apiClient from "./apiClient";

export async function fetchStudentCatalog(params = {}) {
  const response = await apiClient.get("/student/catalog", { params });
  return response.data;
}

export async function enrollStudentInCourse(courseId) {
  const response = await apiClient.post(`/courses/${courseId}/enroll`);
  return response.data;
}

export async function fetchStudentCourses() {
  const response = await apiClient.get("/student/courses");
  return response.data.courses;
}

export async function fetchStudentCourseDetail(courseId) {
  const response = await apiClient.get(`/student/courses/${courseId}`);
  return response.data;
}

export async function fetchStudentQuizForAttempt(quizId) {
  const response = await apiClient.get(`/student/quizzes/${quizId}`);
  return response.data.quiz;
}

export async function submitStudentQuizAttempt(
  quizId,
  answersPayload,
  { timeTakenSeconds = 0, isAutoSubmitted = false } = {}
) {
  const response = await apiClient.post(`/quizzes/${quizId}/attempts`, {
    answers: answersPayload,
    timeTakenSeconds,
    isAutoSubmitted,
  });
  return response.data;
}

export async function fetchStudentAttempts() {
  const response = await apiClient.get("/student/attempts");
  return response.data.attempts;
}

export async function fetchStudentAttemptById(attemptId) {
  const response = await apiClient.get(`/student/attempts/${attemptId}`);
  return response.data.attempt;
}

export async function fetchStudentProgress() {
  const response = await apiClient.get("/student/progress");
  return response.data;
}

export async function fetchInstructorAnalytics() {
  const response = await apiClient.get("/instructor/analytics");
  return response.data;
}
