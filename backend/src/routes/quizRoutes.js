/**
 * @AUTHOR: Garima Mittal
 * @FILE: quizRoutes.js
 * @RESPONSIBILITY: Defines authenticated, instructor-only Express routes for quiz review, citation inspection, question editing/deletion, approval, and publishing.
 * @DEPENDENCIES: express, authenticationMiddleware, roleAuthorizationMiddleware, quizController
 */

const express = require("express");
const { authenticateUser } = require("../middleware/authenticationMiddleware");
const { authorizeRole } = require("../middleware/roleAuthorizationMiddleware");
const {
  listInstructorQuizzes,
  getQuizById,
  updateQuizQuestion,
  deleteQuizQuestion,
  approveQuiz,
  publishQuiz,
} = require("../controllers/quizController");

const quizRouter = express.Router();

quizRouter.use(authenticateUser);
quizRouter.use(authorizeRole("instructor"));

quizRouter.get("/", listInstructorQuizzes);
quizRouter.get("/:id", getQuizById);
quizRouter.put("/:id/questions/:questionId", updateQuizQuestion);
quizRouter.delete("/:id/questions/:questionId", deleteQuizQuestion);
quizRouter.post("/:id/approve", approveQuiz);
quizRouter.post("/:id/publish", publishQuiz);

module.exports = quizRouter;
