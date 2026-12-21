/**
 * @AUTHOR: Garima Mittal
 * @FILE: documentModel.js
 * @RESPONSIBILITY: Defines the Mongoose schema for private study materials uploaded to courses.
 * @DEPENDENCIES: mongoose, auditPlugin
 */

const mongoose = require("mongoose");
const auditPlugin = require("./plugins/auditPlugin");

const documentSchema = new mongoose.Schema({
  courseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Course",
    required: [true, "Document courseId is required."],
  },
  uploadedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: [true, "Document uploadedBy is required."],
  },
  originalFileName: {
    type: String,
    required: [true, "Sanitized original filename is required."],
    trim: true,
    maxlength: [255, "Filename must not exceed 255 characters."],
  },
  storedFileName: {
    type: String,
    required: [true, "UUID-prefixed stored filename is required."],
    trim: true,
  },
  mimeType: {
    type: String,
    required: [true, "Document MIME type is required."],
    trim: true,
  },
  extension: {
    type: String,
    enum: [".pdf", ".doc", ".docx"],
    required: [true, "Document extension must be .pdf, .doc, or .docx."],
  },
  sizeBytes: {
    type: Number,
    required: [true, "Document size in bytes is required."],
    min: [1, "Document must not be empty."],
  },
  processingStatus: {
    type: String,
    enum: ["Uploaded", "Processing", "Processed", "Failed"],
    default: "Uploaded",
  },
  processingError: {
    type: String,
    default: "",
  },
  pageCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  chunkCount: {
    type: Number,
    default: 0,
    min: 0,
  },
  processedAt: {
    type: Date,
    default: null,
  },
});

documentSchema.plugin(auditPlugin);

documentSchema.index({ courseId: 1, processingStatus: 1 });

const Document = mongoose.model("Document", documentSchema);

module.exports = Document;
