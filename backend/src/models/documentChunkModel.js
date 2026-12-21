/**
 * @AUTHOR: Garima Mittal
 * @FILE: documentChunkModel.js
 * @RESPONSIBILITY: Defines the Mongoose schema for embedded overlapping study material chunks used in RAG retrieval.
 * @DEPENDENCIES: mongoose, auditPlugin
 */

const mongoose = require("mongoose");
const auditPlugin = require("./plugins/auditPlugin");

const documentChunkSchema = new mongoose.Schema({
  courseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Course",
    required: [true, "Chunk courseId is required."],
  },
  documentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Document",
    required: [true, "Chunk documentId is required."],
  },
  chunkIndex: {
    type: Number,
    required: [true, "Chunk index is required."],
    min: [0, "Chunk index must be non-negative."],
  },
  text: {
    type: String,
    required: [true, "Chunk text content is required."],
    trim: true,
  },
  embedding: {
    type: [Number],
    required: [true, "Chunk embedding vector is required."],
    validate: {
      validator: (vectorValues) => Array.isArray(vectorValues) && vectorValues.length > 0,
      message: "Embedding vector must be a non-empty array of numbers.",
    },
  },
  pageStart: {
    type: Number,
    default: 1,
    min: [1, "pageStart must be at least 1."],
  },
  pageEnd: {
    type: Number,
    default: 1,
    min: [1, "pageEnd must be at least 1."],
  },
});

documentChunkSchema.plugin(auditPlugin);

// Indexes support course-scoped RAG retrieval and idempotent document re-processing.
documentChunkSchema.index({ courseId: 1 });
documentChunkSchema.index({ documentId: 1 });
documentChunkSchema.index({ documentId: 1, chunkIndex: 1 });

const DocumentChunk = mongoose.model("DocumentChunk", documentChunkSchema);

module.exports = DocumentChunk;
