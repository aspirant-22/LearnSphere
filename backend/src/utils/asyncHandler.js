/**
 * @AUTHOR: Garima Mittal
 * @FILE: asyncHandler.js
 * @RESPONSIBILITY: Wraps async Express route handlers and forwards rejected promises to centralized error middleware.
 * @DEPENDENCIES: none
 */

function wrapAsyncController(controllerHandler) {
  return function executedHandler(request, response, next) {
    Promise.resolve(controllerHandler(request, response, next)).catch(next);
  };
}

module.exports = wrapAsyncController;
