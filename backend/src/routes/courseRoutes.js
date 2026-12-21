/**
 * @AUTHOR: Garima Mittal
 * @FILE: courseRoutes.js
 * @RESPONSIBILITY: Defines REST routes for course CRUD, publication toggles, and course-scoped document uploads/listings.
 * @DEPENDENCIES: express, authenticationMiddleware, roleAuthorizationMiddleware, courseOwnershipMiddleware, privateStorageService, courseController, documentController
 */

const express = require("express");
const { authenticateUser } = require("../middleware/authenticationMiddleware");
const { authorizeRole } = require("../middleware/roleAuthorizationMiddleware");
const { verifyCourseOwnership } = require("../middleware/courseOwnershipMiddleware");
const { singleDocumentUploadMiddleware } = require("../services/privateStorageService");
const {
  listCourses,
  createCourse,
  getCourseById,
  updateCourse,
  togglePublishCourse,
  deleteCourse,
} = require("../controllers/courseController");
const {
  uploadCourseDocument,
  listCourseDocuments,
} = require("../controllers/documentController");
const { listQuizzesByCourse } = require("../controllers/quizController");
const { enrollInCourse } = require("../controllers/studentController");

const courseRouter = express.Router();

courseRouter.use(authenticateUser);

courseRouter.get("/", listCourses);
courseRouter.post("/", authorizeRole("instructor"), createCourse);
courseRouter.get("/:id", getCourseById);
courseRouter.post("/:id/enroll", authorizeRole("student"), enrollInCourse);
courseRouter.put("/:id", authorizeRole("instructor"), verifyCourseOwnership, updateCourse);
courseRouter.delete("/:id", authorizeRole("instructor"), verifyCourseOwnership, deleteCourse);
courseRouter.post(
  "/:id/publish",
  authorizeRole("instructor"),
  verifyCourseOwnership,
  togglePublishCourse
);

// Course-scoped private document endpoints.
courseRouter.post(
  "/:id/documents",
  authorizeRole("instructor"),
  verifyCourseOwnership,
  singleDocumentUploadMiddleware,
  uploadCourseDocument
);
courseRouter.get("/:id/documents", listCourseDocuments);
courseRouter.get(
  "/:id/quizzes",
  authorizeRole("instructor"),
  verifyCourseOwnership,
  listQuizzesByCourse
);

module.exports = courseRouter;
