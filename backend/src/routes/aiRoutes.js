/**
 * @AUTHOR: Garima Mittal
 * @FILE: aiRoutes.js
 * @RESPONSIBILITY: Defines authenticated, instructor-only Express routes for grounded RAG quiz generation and single-question regeneration.
 * @DEPENDENCIES: express, authenticationMiddleware, roleAuthorizationMiddleware, aiController
 */

const express = require("express");
const { authenticateUser } = require("../middleware/authenticationMiddleware");
const { authorizeRole } = require("../middleware/roleAuthorizationMiddleware");
const { generateQuiz, regenerateQuestion } = require("../controllers/aiController");

const aiRouter = express.Router();

aiRouter.use(authenticateUser);
aiRouter.use(authorizeRole("instructor"));

aiRouter.post("/generate-quiz", generateQuiz);
aiRouter.post("/regenerate-question", regenerateQuestion);

module.exports = aiRouter;
