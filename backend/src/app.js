/**
 * @AUTHOR: Garima Mittal
 * @FILE: app.js
 * @RESPONSIBILITY: Configures the Express application with security middleware, CORS, rate limiting, and API routes.
 * @DEPENDENCIES: express, cors, helmet, express-rate-limit, environmentConfig, authRoutes, courseRoutes, documentRoutes, aiRoutes, errorHandlerMiddleware
 */

const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const { environmentConfig } = require("./config/environmentConfig");
const authRouter = require("./routes/authRoutes");
const courseRouter = require("./routes/courseRoutes");
const documentRouter = require("./routes/documentRoutes");
const aiRouter = require("./routes/aiRoutes");
const quizRouter = require("./routes/quizRoutes");
const studentRouter = require("./routes/studentRoutes");
const instructorRouter = require("./routes/instructorRoutes");
const {
  notFoundMiddleware,
  errorHandlerMiddleware,
} = require("./middleware/errorHandlerMiddleware");

const app = express();

// Set hardened HTTP security headers; never mount private_uploads statically.
app.use(helmet());

const allowedOrigins = environmentConfig.clientOrigin
  .split(",")
  .map((originItem) => originItem.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

const globalApiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    errorCode: "RATE_LIMIT_EXCEEDED",
    message: "Too many requests from this IP. Please slow down and try again.",
  },
});

app.use("/api", globalApiRateLimiter);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true, limit: "2mb" }));

app.get("/api/health", (_request, response) => {
  response.status(200).json({
    success: true,
    service: "LearnSphere API",
    status: "healthy",
    timestamp: new Date().toISOString(),
  });
});

app.use("/api/auth", authRouter);
app.use("/api/courses", courseRouter);
app.use("/api/documents", documentRouter);
app.use("/api/ai", aiRouter);
app.use("/api/quizzes", quizRouter);
app.use("/api/student", studentRouter);
app.use("/api/instructor", instructorRouter);

app.use(notFoundMiddleware);
app.use(errorHandlerMiddleware);

module.exports = app;
