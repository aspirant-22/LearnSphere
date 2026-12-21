/**
 * @AUTHOR: Garima Mittal
 * @FILE: errorHandlerMiddleware.js
 * @RESPONSIBILITY: Normalizes Zod, Mongoose, JWT, and operational errors into safe JSON API responses.
 * @DEPENDENCIES: zod, apiError, environmentConfig
 */

const { ZodError } = require("zod");
const ApiError = require("../utils/apiError");
const { environmentConfig } = require("../config/environmentConfig");

function notFoundMiddleware(request, _response, next) {
  next(new ApiError(404, `Route not found: ${request.method} ${request.originalUrl}`, "ROUTE_NOT_FOUND"));
}

function errorHandlerMiddleware(error, _request, response, _next) {
  let statusCode = error.statusCode || 500;
  let errorCode = error.errorCode || "INTERNAL_SERVER_ERROR";
  let message = error.message || "An unexpected server error occurred.";
  let details = error.details || null;

  if (error instanceof ZodError) {
    statusCode = 400;
    errorCode = "VALIDATION_ERROR";
    message = "Request validation failed.";
    details = error.issues.map((validationIssue) => ({
      field: validationIssue.path.join("."),
      message: validationIssue.message,
    }));
  } else if (error.code === 11000) {
    statusCode = 409;
    errorCode = "DUPLICATE_RESOURCE";
    const duplicateField = Object.keys(error.keyPattern || {})[0] || "field";
    message = `A record with that ${duplicateField} already exists.`;
  } else if (error.name === "CastError") {
    statusCode = 400;
    errorCode = "INVALID_IDENTIFIER";
    message = `Invalid identifier format for ${error.path}.`;
  } else if (error.name === "MulterError") {
    statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    errorCode = error.code === "LIMIT_FILE_SIZE" ? "FILE_TOO_LARGE" : "UPLOAD_ERROR";
    message =
      error.code === "LIMIT_FILE_SIZE"
        ? `Uploaded file exceeds the maximum allowed size of ${environmentConfig.maxUploadSizeMb} MB.`
        : error.message || "File upload failed.";
  } else if (error.name === "ValidationError" && error.errors) {
    statusCode = 400;
    errorCode = "SCHEMA_VALIDATION_ERROR";
    message = "Database validation failed.";
    details = Object.values(error.errors).map((fieldError) => ({
      field: fieldError.path,
      message: fieldError.message,
    }));
  }

  // Never leak stack traces or internal server details to clients in production.
  const responsePayload = {
    success: false,
    errorCode,
    message,
    ...(details ? { details } : {}),
    ...(environmentConfig.nodeEnvironment === "development" && statusCode === 500
      ? { stack: error.stack }
      : {}),
  };

  if (statusCode >= 500) {
    console.error("[LearnSphere Error]", error);
  }

  return response.status(statusCode).json(responsePayload);
}

module.exports = {
  notFoundMiddleware,
  errorHandlerMiddleware,
};
