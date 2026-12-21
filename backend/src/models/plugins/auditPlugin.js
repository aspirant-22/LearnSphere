/**
 * @AUTHOR: Garima Mittal
 * @FILE: auditPlugin.js
 * @RESPONSIBILITY: Reusable Mongoose plugin enforcing timestamps and updatedBy audit tracking across all LearnSphere domain models.
 * @DEPENDENCIES: mongoose
 */

const mongoose = require("mongoose");

function auditPlugin(schema) {
  // Enforce consistent createdAt and updatedAt fields on every domain document.
  schema.set("timestamps", true);

  schema.add({
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  });
}

module.exports = auditPlugin;
