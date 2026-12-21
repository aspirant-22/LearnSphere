/**
 * @AUTHOR: Garima Mittal
 * @FILE: studentRoutes.js
 * @RESPONSIBILITY: Defines authenticated, student-only routes for catalog browsing, enrolled courses, answer-key-stripped quiz fetching, attempt history, and progress analytics.
 * @DEPENDENCIES: express, authenticationMiddleware, roleAuthorizationMiddleware, studentController
 */

const express = require("express");
const { authenticateUser } = require("../middleware/authenticationMiddleware");
const { authorizeRole } = require("../middleware/roleAuthorizationMiddleware");
const {
  getStudentCatalog,
  getStudentEnrolledCourses,
  getStudentCourseDetail,
  getStudentQuizForAttempt,
  listStudentAttempts,
  getStudentAttemptById,
  getStudentProgress,
} = require("../controllers/studentController");

const studentRouter = express.Router();

studentRouter.use(authenticateUser);
studentRouter.use(authorizeRole("student"));

studentRouter.get("/catalog", getStudentCatalog);
studentRouter.get("/courses", getStudentEnrolledCourses);
studentRouter.get("/courses/:id", getStudentCourseDetail);
studentRouter.get("/quizzes/:id", getStudentQuizForAttempt);
studentRouter.get("/attempts", listStudentAttempts);
studentRouter.get("/attempts/:attemptId", getStudentAttemptById);
studentRouter.get("/progress", getStudentProgress);

module.exports = studentRouter;
