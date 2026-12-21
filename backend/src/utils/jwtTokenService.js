/**
 * @AUTHOR: Garima Mittal
 * @FILE: jwtTokenService.js
 * @RESPONSIBILITY: Signs and verifies JWT access tokens containing minimal user identity and role claims.
 * @DEPENDENCIES: jsonwebtoken, environmentConfig, apiError
 */

const jwt = require("jsonwebtoken");
const { environmentConfig } = require("../config/environmentConfig");
const ApiError = require("./apiError");

function getSigningSecret() {
  if (!environmentConfig.jwtSecret) {
    throw new ApiError(
      500,
      "Authentication signing key is not configured on the server.",
      "JWT_CONFIG_MISSING"
    );
  }
  return environmentConfig.jwtSecret;
}

function generateAccessToken(userDocument) {
  const tokenPayload = {
    userId: userDocument._id.toString(),
    role: userDocument.role,
    email: userDocument.email,
  };

  return jwt.sign(tokenPayload, getSigningSecret(), {
    expiresIn: environmentConfig.jwtExpiresIn,
  });
}

function verifyAccessToken(rawToken) {
  return jwt.verify(rawToken, getSigningSecret());
}

module.exports = {
  generateAccessToken,
  verifyAccessToken,
};
