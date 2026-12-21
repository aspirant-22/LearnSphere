/**
 * @AUTHOR: Garima Mittal
 * @FILE: quizRoutes.js
 * @RESPONSIBILITY: Defines authenticated quiz routes with role-aware GET (answer key stripped for students), student attempt submission, and instructor-only review/publishing endpoints.
 * @DEPENDENCIES: express, authenticationMiddleware, roleAuthorizationMiddleware, quizController, studentController
 */

const express = require("express");
const { authenticateUser } = require("../middleware/authenticationMiddleware");
const { authorizeRole } = require("../middleware/roleAuthorizationMiddleware");
const {
  listInstructorQuizzes,
  getQuizById,
  updateQuizMetadata,
  updateQuizQuestion,
  deleteQuizQuestion,
  approveQuiz,
  publishQuiz,
} = require("../controllers/quizController");
const {
  getStudentQuizForAttempt,
  submitQuizAttempt,
} = require("../controllers/studentController");

const quizRouter = express.Router();

quizRouter.use(authenticateUser);

// Role-aware quiz fetch: students strictly receive the answer-key-stripped payload.
quizRouter.get("/:id", (request, response, next) => {
  if (request.user?.role === "student") {
    return getStudentQuizForAttempt(request, response, next);
  }
  return getQuizById(request, response, next);
});

// Student-only backend-graded quiz attempt submission.
quizRouter.post("/:id/attempts", authorizeRole("student"), submitQuizAttempt);

// Instructor-only quiz management and HITL publishing workflow.
quizRouter.get("/", authorizeRole("instructor"), listInstructorQuizzes);
quizRouter.put("/:id", authorizeRole("instructor"), updateQuizMetadata);
quizRouter.put("/:id/questions/:questionId", authorizeRole("instructor"), updateQuizQuestion);
quizRouter.delete("/:id/questions/:questionId", authorizeRole("instructor"), deleteQuizQuestion);
quizRouter.post("/:id/approve", authorizeRole("instructor"), approveQuiz);
quizRouter.post("/:id/publish", authorizeRole("instructor"), publishQuiz);

module.exports = quizRouter;
