/**
 * @AUTHOR: Garima Mittal
 * @FILE: authenticationMiddleware.js
 * @RESPONSIBILITY: Authenticates incoming requests via Bearer JWT and attaches the verified User document to req.user.
 * @DEPENDENCIES: jwtTokenService, User, apiError, asyncHandler
 */

const { verifyAccessToken } = require("../utils/jwtTokenService");
const User = require("../models/userModel");
const ApiError = require("../utils/apiError");
const wrapAsyncController = require("../utils/asyncHandler");

function extractBearerToken(request) {
  const authorizationHeader = request.headers.authorization || "";
  if (!authorizationHeader.startsWith("Bearer ")) {
    return null;
  }
  return authorizationHeader.slice(7).trim();
}

const authenticateUser = wrapAsyncController(async (request, _response, next) => {
  const bearerToken = extractBearerToken(request);
  if (!bearerToken) {
    throw new ApiError(401, "Authentication token is required.", "AUTH_TOKEN_MISSING");
  }

  let decodedTokenPayload;
  try {
    decodedTokenPayload = verifyAccessToken(bearerToken);
  } catch (_jwtVerificationError) {
    throw new ApiError(401, "Invalid or expired authentication token.", "AUTH_TOKEN_INVALID");
  }

  // Re-fetch user from database so revoked/deleted accounts cannot reuse old JWTs.
  const authenticatedUser = await User.findById(decodedTokenPayload.userId).select(
    "name email role createdAt updatedAt"
  );

  if (!authenticatedUser) {
    throw new ApiError(401, "Account associated with this token no longer exists.", "AUTH_USER_NOT_FOUND");
  }

  request.user = authenticatedUser;
  next();
});

module.exports = {
  authenticateUser,
  extractBearerToken,
};
