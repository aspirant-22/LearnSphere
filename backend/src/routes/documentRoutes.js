/**
 * @AUTHOR: Garima Mittal
 * @FILE: documentRoutes.js
 * @RESPONSIBILITY: Defines authenticated routes for checking document status, gated downloads, and cascading deletion.
 * @DEPENDENCIES: express, authenticationMiddleware, roleAuthorizationMiddleware, documentController
 */

const express = require("express");
const { authenticateUser } = require("../middleware/authenticationMiddleware");
const { authorizeRole } = require("../middleware/roleAuthorizationMiddleware");
const {
  getDocumentStatus,
  downloadDocument,
  reprocessDocument,
  deleteDocument,
} = require("../controllers/documentController");

const documentRouter = express.Router();

documentRouter.use(authenticateUser);

documentRouter.get("/:id/status", getDocumentStatus);
documentRouter.get("/:id/download", downloadDocument);
documentRouter.post("/:id/reprocess", authorizeRole("instructor"), reprocessDocument);
documentRouter.delete("/:id", authorizeRole("instructor"), deleteDocument);

module.exports = documentRouter;
