/**
 * @AUTHOR: Garima Mittal
 * @FILE: courseService.js
 * @RESPONSIBILITY: Provides typed API client methods for instructor course CRUD, document uploads, and authenticated downloads.
 * @DEPENDENCIES: apiClient
 */

import apiClient from "./apiClient";

export async function fetchCourses(queryParams = {}) {
  const response = await apiClient.get("/courses", { params: queryParams });
  return response.data.courses;
}

export async function fetchCourseById(courseId) {
  const response = await apiClient.get(`/courses/${courseId}`);
  return response.data.course;
}

export async function createNewCourse(coursePayload) {
  const response = await apiClient.post("/courses", coursePayload);
  return response.data.course;
}

export async function updateExistingCourse(courseId, coursePayload) {
  const response = await apiClient.put(`/courses/${courseId}`, coursePayload);
  return response.data.course;
}

export async function toggleCoursePublishStatus(courseId, targetStatus) {
  const response = await apiClient.post(`/courses/${courseId}/publish`, {
    status: targetStatus,
  });
  return response.data.course;
}

export async function deleteCourseById(courseId) {
  const response = await apiClient.delete(`/courses/${courseId}`);
  return response.data;
}

export async function fetchCourseDocuments(courseId) {
  const response = await apiClient.get(`/courses/${courseId}/documents`);
  return response.data.documents;
}

export async function uploadDocumentToCourse(courseId, selectedFile, onProgressCallback) {
  const multipartFormData = new FormData();
  multipartFormData.append("file", selectedFile);

  const response = await apiClient.post(
    `/courses/${courseId}/documents`,
    multipartFormData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
      },
      onUploadProgress: (progressEvent) => {
        if (onProgressCallback && progressEvent.total) {
          const completionPercentage = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total
          );
          onProgressCallback(completionPercentage);
        }
      },
    }
  );
  return response.data.document;
}

export async function fetchDocumentStatus(documentId) {
  const response = await apiClient.get(`/documents/${documentId}/status`);
  return response.data.document;
}

export async function reprocessDocumentById(documentId) {
  const response = await apiClient.post(`/documents/${documentId}/reprocess`);
  return response.data.document;
}

export async function deleteDocumentById(documentId) {
  const response = await apiClient.delete(`/documents/${documentId}`);
  return response.data;
}

export async function downloadPrivateDocument(documentId, fallbackFileName) {
  const response = await apiClient.get(`/documents/${documentId}/download`, {
    responseType: "blob",
  });

  const downloadObjectUrl = window.URL.createObjectURL(new Blob([response.data]));
  const temporaryAnchor = document.createElement("a");
  temporaryAnchor.href = downloadObjectUrl;
  temporaryAnchor.setAttribute("download", fallbackFileName || "study-material");
  document.body.appendChild(temporaryAnchor);
  temporaryAnchor.click();
  temporaryAnchor.remove();
  window.URL.revokeObjectURL(downloadObjectUrl);
}
