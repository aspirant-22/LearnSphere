/**
 * @AUTHOR: Garima Mittal
 * @FILE: courseModel.js
 * @RESPONSIBILITY: Defines the Mongoose schema and indexes for instructor-owned LearnSphere courses.
 * @DEPENDENCIES: mongoose, auditPlugin
 */

const mongoose = require("mongoose");
const auditPlugin = require("./plugins/auditPlugin");

const courseSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, "Course title is required."],
    trim: true,
    minlength: [3, "Course title must be at least 3 characters."],
    maxlength: [160, "Course title must not exceed 160 characters."],
  },
  description: {
    type: String,
    required: [true, "Course description is required."],
    trim: true,
    minlength: [10, "Course description must be at least 10 characters."],
    maxlength: [2000, "Course description must not exceed 2000 characters."],
  },
  category: {
    type: String,
    required: [true, "Course category is required."],
    trim: true,
    maxlength: [80, "Course category must not exceed 80 characters."],
  },
  thumbnail: {
    type: String,
    default: "",
    trim: true,
  },
  instructorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: [true, "Course instructorId is required."],
  },
  status: {
    type: String,
    enum: ["draft", "published"],
    default: "draft",
  },
});

courseSchema.plugin(auditPlugin);

courseSchema.index({ instructorId: 1 });
courseSchema.index({ status: 1 });
courseSchema.index({ category: 1, status: 1 });

const Course = mongoose.model("Course", courseSchema);

module.exports = Course;
