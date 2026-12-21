/**
 * @AUTHOR: Garima Mittal
 * @FILE: documentController.js
 * @RESPONSIBILITY: Manages secure private document uploads, listing, status checks, gated downloads, and cascading deletions.
 * @DEPENDENCIES: fs, Course, Document, Enrollment, courseOwnershipMiddleware, privateStorageService, documentProcessingService, courseController, apiError, asyncHandler
 */

const fs = require("fs");
const Course = require("../models/courseModel");
const Document = require("../models/documentModel");
const Enrollment = require("../models/enrollmentModel");
const { isInstructorCourseOwner } = require("../middleware/courseOwnershipMiddleware");
const {
  sanitizeOriginalFileName,
  enforceMagicByteSignature,
  resolvePrivateDocumentPath,
  deletePrivateFileIfExists,
  deleteAbsoluteFileSilently,
} = require("../services/privateStorageService");
const { deleteCollectionRecordsByFilter } = require("./courseController");
const { scheduleDocumentProcessing } = require("../services/documentProcessingService");
const ApiError = require("../utils/apiError");
const wrapAsyncController = require("../utils/asyncHandler");

function formatPublicDocumentResponse(studyDocument) {
  // Never expose internal UUID disk paths (storedFileName) in API responses.
  return {
    _id: studyDocument._id,
    courseId: studyDocument.courseId,
    uploadedBy: studyDocument.uploadedBy,
    originalFileName: studyDocument.originalFileName,
    mimeType: studyDocument.mimeType,
    extension: studyDocument.extension,
    sizeBytes: studyDocument.sizeBytes,
    processingStatus: studyDocument.processingStatus,
    processingError: studyDocument.processingError || "",
    pageCount: studyDocument.pageCount || 0,
    chunkCount: studyDocument.chunkCount || 0,
    processedAt: studyDocument.processedAt || null,
    createdAt: studyDocument.createdAt,
    updatedAt: studyDocument.updatedAt,
  };
}

async function assertCourseDocumentReadAccess(courseDocument, userDocument) {
  if (!courseDocument) {
    throw new ApiError(404, "Parent course not found.", "COURSE_NOT_FOUND");
  }

  if (isInstructorCourseOwner(courseDocument, userDocument)) {
    return;
  }

  // Non-owner instructors may never inspect or download another instructor's materials.
  if (userDocument.role !== "student") {
    throw new ApiError(
      403,
      "You do not have permission to access this course's documents.",
      "FORBIDDEN_DOCUMENT_ACCESS"
    );
  }

  if (courseDocument.status !== "published") {
    throw new ApiError(
      403,
      "Documents for unpublished courses are not available to students.",
      "FORBIDDEN_UNPUBLISHED_COURSE"
    );
  }

  const isStudentEnrolledInCourse = await Enrollment.exists({
    studentId: userDocument._id,
    courseId: courseDocument._id,
  });

  if (!isStudentEnrolledInCourse) {
    throw new ApiError(
      403,
      "Enroll in this course to access or download its study materials.",
      "FORBIDDEN_NOT_ENROLLED"
    );
  }
}

const uploadCourseDocument = wrapAsyncController(async (request, response) => {
  if (!request.file) {
    throw new ApiError(
      400,
      "Please attach a .pdf, .doc, or .docx file using the 'file' form field.",
      "FILE_REQUIRED"
    );
  }

  const uploadedFile = request.file;
  const courseDocument = request.course;

  let normalizedExtension;
  try {
    // Magic-byte verification blocks disguised executables or renamed non-document files.
    normalizedExtension = enforceMagicByteSignature(uploadedFile);
  } catch (signatureError) {
    throw signatureError;
  }

  const sanitizedFileName = sanitizeOriginalFileName(uploadedFile.originalname);

  let createdDocument;
  try {
    createdDocument = await Document.create({
      courseId: courseDocument._id,
      uploadedBy: request.user._id,
      originalFileName: sanitizedFileName,
      storedFileName: uploadedFile.filename,
      mimeType: uploadedFile.mimetype,
      extension: normalizedExtension,
      sizeBytes: uploadedFile.size,
      processingStatus: "Uploaded",
      updatedBy: request.user._id,
    });
  } catch (databaseError) {
    // Roll back physical file if metadata persistence fails to prevent orphaned uploads.
    deleteAbsoluteFileSilently(uploadedFile.path);
    throw databaseError;
  }

  // Trigger async extraction, chunking, and Gemini embedding generation without blocking upload response.
  scheduleDocumentProcessing(createdDocument._id, request.user._id);

  return response.status(201).json({
    success: true,
    message: "Document uploaded securely. Processing and indexing started in the background.",
    document: formatPublicDocumentResponse(createdDocument),
  });
});

const listCourseDocuments = wrapAsyncController(async (request, response) => {
  const courseDocument = await Course.findById(request.params.id).lean();
  await assertCourseDocumentReadAccess(courseDocument, request.user);

  const courseDocuments = await Document.find({ courseId: courseDocument._id })
    .sort({ createdAt: -1 })
    .lean();

  return response.status(200).json({
    success: true,
    documents: courseDocuments.map(formatPublicDocumentResponse),
  });
});

const getDocumentStatus = wrapAsyncController(async (request, response) => {
  const studyDocument = await Document.findById(request.params.id).lean();
  if (!studyDocument) {
    throw new ApiError(404, "Document not found.", "DOCUMENT_NOT_FOUND");
  }

  const courseDocument = await Course.findById(studyDocument.courseId).lean();
  await assertCourseDocumentReadAccess(courseDocument, request.user);

  return response.status(200).json({
    success: true,
    document: formatPublicDocumentResponse(studyDocument),
  });
});

const downloadDocument = wrapAsyncController(async (request, response) => {
  const studyDocument = await Document.findById(request.params.id).lean();
  if (!studyDocument) {
    throw new ApiError(404, "Document not found.", "DOCUMENT_NOT_FOUND");
  }

  const courseDocument = await Course.findById(studyDocument.courseId).lean();
  // Gate downloads strictly to the course owner (instructor) or actively enrolled students.
  await assertCourseDocumentReadAccess(courseDocument, request.user);

  const privateFilePath = resolvePrivateDocumentPath(studyDocument.storedFileName);
  if (!fs.existsSync(privateFilePath)) {
    throw new ApiError(
      404,
      "The requested file could not be found in private storage.",
      "DOCUMENT_FILE_MISSING"
    );
  }

  const downloadFileName = sanitizeOriginalFileName(studyDocument.originalFileName).replace(/"/g, "");
  response.setHeader("Content-Type", studyDocument.mimeType || "application/octet-stream");
  response.setHeader("Content-Disposition", `attachment; filename="${downloadFileName}"`);
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Cache-Control", "private, no-store");

  return response.sendFile(privateFilePath);
});

const reprocessDocument = wrapAsyncController(async (request, response) => {
  const studyDocument = await Document.findById(request.params.id);
  if (!studyDocument) {
    throw new ApiError(404, "Document not found.", "DOCUMENT_NOT_FOUND");
  }

  const courseDocument = await Course.findById(studyDocument.courseId).lean();
  if (!courseDocument) {
    throw new ApiError(404, "Parent course not found.", "COURSE_NOT_FOUND");
  }

  if (!isInstructorCourseOwner(courseDocument, request.user)) {
    throw new ApiError(
      403,
      "Only the owning instructor can reprocess documents for this course.",
      "FORBIDDEN_DOCUMENT_REPROCESS"
    );
  }

  const privateFilePath = resolvePrivateDocumentPath(studyDocument.storedFileName);
  if (!fs.existsSync(privateFilePath)) {
    throw new ApiError(
      404,
      "The source file is missing from private storage and cannot be reprocessed.",
      "DOCUMENT_FILE_MISSING"
    );
  }

  studyDocument.processingStatus = "Processing";
  studyDocument.processingError = "";
  studyDocument.updatedBy = request.user._id;
  await studyDocument.save();

  scheduleDocumentProcessing(studyDocument._id, request.user._id);

  return response.status(202).json({
    success: true,
    message: "Document queued for reprocessing.",
    document: formatPublicDocumentResponse(studyDocument),
  });
});

const deleteDocument = wrapAsyncController(async (request, response) => {
  const studyDocument = await Document.findById(request.params.id);
  if (!studyDocument) {
    throw new ApiError(404, "Document not found.", "DOCUMENT_NOT_FOUND");
  }

  const courseDocument = await Course.findById(studyDocument.courseId).lean();
  if (!courseDocument) {
    throw new ApiError(404, "Parent course not found.", "COURSE_NOT_FOUND");
  }

  if (!isInstructorCourseOwner(courseDocument, request.user)) {
    throw new ApiError(
      403,
      "Only the owning instructor can delete documents from this course.",
      "FORBIDDEN_DOCUMENT_DELETE"
    );
  }

  // Cascade cleanup: remove physical file from private_uploads and purge associated chunks.
  const wasPhysicalFileDeleted = deletePrivateFileIfExists(studyDocument.storedFileName);
  const deletedChunksCount = await deleteCollectionRecordsByFilter(
    "documentchunks",
    { documentId: studyDocument._id }
  );

  await Document.deleteOne({ _id: studyDocument._id });

  return response.status(200).json({
    success: true,
    message: "Document and associated chunks deleted permanently.",
    cleanupSummary: {
      deletedFile: wasPhysicalFileDeleted,
      deletedChunks: deletedChunksCount,
    },
  });
});

module.exports = {
  uploadCourseDocument,
  listCourseDocuments,
  getDocumentStatus,
  downloadDocument,
  reprocessDocument,
  deleteDocument,
};
