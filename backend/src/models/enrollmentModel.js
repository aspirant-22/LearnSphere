/**
 * @AUTHOR: Garima Mittal
 * @FILE: enrollmentModel.js
 * @RESPONSIBILITY: Tracks active student enrollments in courses for gated document downloads and student portal access.
 * @DEPENDENCIES: mongoose, auditPlugin
 */

const mongoose = require("mongoose");
const auditPlugin = require("./plugins/auditPlugin");

const enrollmentSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: [true, "Enrollment studentId is required."],
  },
  courseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Course",
    required: [true, "Enrollment courseId is required."],
  },
  enrolledAt: {
    type: Date,
    default: Date.now,
  },
});

enrollmentSchema.plugin(auditPlugin);

// Enforce one active enrollment record per student-course pair.
enrollmentSchema.index({ studentId: 1, courseId: 1 }, { unique: true });

const Enrollment = mongoose.model("Enrollment", enrollmentSchema);

module.exports = Enrollment;
