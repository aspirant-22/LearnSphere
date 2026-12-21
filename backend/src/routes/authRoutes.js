/**
 * @AUTHOR: Garima Mittal
 * @FILE: authRoutes.js
 * @RESPONSIBILITY: Maps authentication endpoints to their validation, rate-limit, and controller handlers.
 * @DEPENDENCIES: express, express-rate-limit, authController, authenticationMiddleware
 */

const express = require("express");
const rateLimit = require("express-rate-limit");
const {
  registerUser,
  loginUser,
  logoutUser,
  getAuthenticatedUserProfile,
} = require("../controllers/authController");
const { authenticateUser } = require("../middleware/authenticationMiddleware");

const authRouter = express.Router();

// Stricter rate limit on credential endpoints to deter brute-force login attempts.
const authAttemptRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    errorCode: "RATE_LIMIT_EXCEEDED",
    message: "Too many authentication attempts. Please try again shortly.",
  },
});

authRouter.post("/register", authAttemptRateLimiter, registerUser);
authRouter.post("/login", authAttemptRateLimiter, loginUser);
authRouter.post("/logout", authenticateUser, logoutUser);
authRouter.get("/me", authenticateUser, getAuthenticatedUserProfile);

module.exports = authRouter;
