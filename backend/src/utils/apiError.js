/**
 * @AUTHOR: Garima Mittal
 * @FILE: apiError.js
 * @RESPONSIBILITY: Provides a standardized operational error class with HTTP status code and machine-readable code.
 * @DEPENDENCIES: none
 */

class ApiError extends Error {
  constructor(statusCode, message, errorCode = "API_ERROR", details = null) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = ApiError;
