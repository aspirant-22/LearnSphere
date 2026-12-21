/**
 * @AUTHOR: Garima Mittal
 * @FILE: instructorRoutes.js
 * @RESPONSIBILITY: Defines authenticated, instructor-only routes for live dashboard analytics and activity feeds.
 * @DEPENDENCIES: express, authenticationMiddleware, roleAuthorizationMiddleware, studentController
 */

const express = require("express");
const { authenticateUser } = require("../middleware/authenticationMiddleware");
const { authorizeRole } = require("../middleware/roleAuthorizationMiddleware");
const { getInstructorAnalytics } = require("../controllers/studentController");

const instructorRouter = express.Router();

instructorRouter.use(authenticateUser);
instructorRouter.use(authorizeRole("instructor"));

instructorRouter.get("/analytics", getInstructorAnalytics);

module.exports = instructorRouter;
