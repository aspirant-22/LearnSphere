/**
 * @AUTHOR: Garima Mittal
 * @FILE: privateStorageService.js
 * @RESPONSIBILITY: Configures private Multer disk storage with extension, MIME, magic-byte, UUID filename, and path-traversal guards.
 * @DEPENDENCIES: fs, path, crypto, multer, environmentConfig, apiError
 */

const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const multer = require("multer");
const { environmentConfig } = require("../config/environmentConfig");
const ApiError = require("../utils/apiError");

const PRIVATE_UPLOADS_DIRECTORY = path.resolve(
  __dirname,
  "..",
  "..",
  "private_uploads"
);

// Ensure private storage directory exists outside any static web root.
fs.mkdirSync(PRIVATE_UPLOADS_DIRECTORY, { recursive: true });

const ALLOWED_DOCUMENT_TYPES = Object.freeze({
  ".pdf": {
    mimeTypes: ["application/pdf"],
    magicBytes: [Buffer.from([0x25, 0x50, 0x44, 0x46])], // %PDF
    label: "PDF",
  },
  ".docx": {
    mimeTypes: [
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
    magicBytes: [Buffer.from([0x50, 0x4b, 0x03, 0x04])], // PK ZIP header
    label: "DOCX",
  },
  ".doc": {
    mimeTypes: ["application/msword"],
    magicBytes: [
      Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), // OLE Compound File header
    ],
    label: "DOC",
  },
});

const MAX_UPLOAD_SIZE_BYTES = environmentConfig.maxUploadSizeMb * 1024 * 1024;

function sanitizeOriginalFileName(rawFileName) {
  const baseName = path.basename(String(rawFileName || "document")).replace(/\0/g, "");
  const normalizedExtension = path.extname(baseName).toLowerCase();
  const rawStem = path.basename(baseName, path.extname(baseName));

  // Strip path separators, control chars, and shell-sensitive characters while preserving readable names.
  const cleanedStem = rawStem
    .replace(/[^a-zA-Z0-9._ -]/g, "_")
    .replace(/\s+/g, " ")
    .replace(/_+/g, "_")
    .trim()
    .slice(0, 120);

  const safeStem = cleanedStem || "study_material";
  return `${safeStem}${normalizedExtension}`;
}

function generateUuidStoredFileName(extension) {
  const normalizedExtension = String(extension || "").toLowerCase();
  if (!ALLOWED_DOCUMENT_TYPES[normalizedExtension]) {
    throw new ApiError(
      400,
      "Only .pdf, .doc, and .docx study materials are permitted.",
      "INVALID_FILE_EXTENSION"
    );
  }
  return `${crypto.randomUUID()}${normalizedExtension}`;
}

function resolvePrivateDocumentPath(storedFileName) {
  if (
    !storedFileName ||
    typeof storedFileName !== "string" ||
    storedFileName.includes("\0") ||
    storedFileName.includes("/") ||
    storedFileName.includes("\\") ||
    storedFileName.includes("..")
  ) {
    throw new ApiError(400, "Invalid stored document identifier.", "PATH_TRAVERSAL_BLOCKED");
  }

  const resolvedTargetPath = path.resolve(PRIVATE_UPLOADS_DIRECTORY, storedFileName);
  const directoryPrefix = `${PRIVATE_UPLOADS_DIRECTORY}${path.sep}`;

  // Guarantee resolved path remains strictly inside backend/private_uploads/.
  if (!resolvedTargetPath.startsWith(directoryPrefix)) {
    throw new ApiError(403, "Access outside private storage is forbidden.", "PATH_TRAVERSAL_BLOCKED");
  }

  return resolvedTargetPath;
}

function readLeadingFileBytes(filePath, byteCount = 8) {
  const fileDescriptor = fs.openSync(filePath, "r");
  try {
    const headerBuffer = Buffer.alloc(byteCount);
    const bytesRead = fs.readSync(fileDescriptor, headerBuffer, 0, byteCount, 0);
    return headerBuffer.subarray(0, bytesRead);
  } finally {
    fs.closeSync(fileDescriptor);
  }
}

function verifyFileMagicBytes(filePath, extension) {
  const typeSpecification = ALLOWED_DOCUMENT_TYPES[extension];
  if (!typeSpecification) {
    return false;
  }

  const maxSignatureLength = Math.max(
    ...typeSpecification.magicBytes.map((signatureBuffer) => signatureBuffer.length)
  );
  const leadingBytes = readLeadingFileBytes(filePath, maxSignatureLength);

  // Guard against disguised executables or renamed plain-text files bypassing MIME/extension checks.
  return typeSpecification.magicBytes.some((expectedSignature) =>
    leadingBytes.length >= expectedSignature.length &&
    leadingBytes.subarray(0, expectedSignature.length).equals(expectedSignature)
  );
}

function deletePrivateFileIfExists(storedFileName) {
  try {
    const absoluteFilePath = resolvePrivateDocumentPath(storedFileName);
    if (fs.existsSync(absoluteFilePath)) {
      fs.unlinkSync(absoluteFilePath);
      return true;
    }
    return false;
  } catch (deletionError) {
    console.error("[LearnSphere Storage Warning] Failed to delete private file:", deletionError.message);
    return false;
  }
}

function deleteAbsoluteFileSilently(absoluteFilePath) {
  try {
    if (absoluteFilePath && fs.existsSync(absoluteFilePath)) {
      fs.unlinkSync(absoluteFilePath);
    }
  } catch (cleanupError) {
    console.error("[LearnSphere Storage Warning] Failed to clean up rejected upload:", cleanupError.message);
  }
}

const privateDiskStorage = multer.diskStorage({
  destination: (_request, _uploadedFile, callback) => {
    callback(null, PRIVATE_UPLOADS_DIRECTORY);
  },
  filename: (_request, uploadedFile, callback) => {
    try {
      const normalizedExtension = path.extname(uploadedFile.originalname || "").toLowerCase();
      const uuidFileName = generateUuidStoredFileName(normalizedExtension);
      callback(null, uuidFileName);
    } catch (filenameError) {
      callback(filenameError);
    }
  },
});

function validateUploadedFileMetadata(_request, uploadedFile, callback) {
  const normalizedExtension = path.extname(uploadedFile.originalname || "").toLowerCase();
  const typeSpecification = ALLOWED_DOCUMENT_TYPES[normalizedExtension];

  if (!typeSpecification) {
    return callback(
      new ApiError(
        400,
        "Unsupported file extension. Upload only .pdf, .doc, or .docx files.",
        "INVALID_FILE_EXTENSION"
      )
    );
  }

  const normalizedMimeType = String(uploadedFile.mimetype || "").toLowerCase().trim();
  if (!typeSpecification.mimeTypes.includes(normalizedMimeType)) {
    return callback(
      new ApiError(
        400,
        `File MIME type (${normalizedMimeType || "unknown"}) does not match ${typeSpecification.label} format.`,
        "INVALID_MIME_TYPE"
      )
    );
  }

  return callback(null, true);
}

const singleDocumentUploadMiddleware = multer({
  storage: privateDiskStorage,
  fileFilter: validateUploadedFileMetadata,
  limits: {
    fileSize: MAX_UPLOAD_SIZE_BYTES,
    files: 1,
  },
}).single("file");

function enforceMagicByteSignature(uploadedFile) {
  const normalizedExtension = path.extname(uploadedFile.originalname || "").toLowerCase();
  const isValidSignature = verifyFileMagicBytes(uploadedFile.path, normalizedExtension);

  if (!isValidSignature) {
    deleteAbsoluteFileSilently(uploadedFile.path);
    throw new ApiError(
      400,
      "File content signature does not match its declared type. The upload was rejected for security.",
      "INVALID_FILE_SIGNATURE"
    );
  }

  return normalizedExtension;
}

module.exports = {
  PRIVATE_UPLOADS_DIRECTORY,
  MAX_UPLOAD_SIZE_BYTES,
  ALLOWED_DOCUMENT_TYPES,
  sanitizeOriginalFileName,
  generateUuidStoredFileName,
  resolvePrivateDocumentPath,
  verifyFileMagicBytes,
  enforceMagicByteSignature,
  deletePrivateFileIfExists,
  deleteAbsoluteFileSilently,
  singleDocumentUploadMiddleware,
};
