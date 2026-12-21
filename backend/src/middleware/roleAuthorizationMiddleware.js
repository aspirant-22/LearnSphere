/**
 * @AUTHOR: Garima Mittal
 * @FILE: roleAuthorizationMiddleware.js
 * @RESPONSIBILITY: Enforces role-based access control (RBAC) across protected LearnSphere routes.
 * @DEPENDENCIES: apiError
 */

const ApiError = require("../utils/apiError");

function authorizeRole(...allowedRoles) {
  return function verifyUserRole(request, _response, next) {
    // Reject immediately if authentication middleware did not populate request.user.
    if (!request.user) {
      return next(new ApiError(401, "Authentication is required.", "AUTH_REQUIRED"));
    }

    // Strict allow-list check prevents privilege escalation from unexpected role values.
    if (!allowedRoles.includes(request.user.role)) {
      return next(
        new ApiError(
          403,
          "You do not have permission to perform this action.",
          "FORBIDDEN_ROLE"
        )
      );
    }

    return next();
  };
}

module.exports = {
  authorizeRole,
};
