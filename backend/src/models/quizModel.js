/**
 * @AUTHOR: Garima Mittal
 * @FILE: quizModel.js
 * @RESPONSIBILITY: Defines the Mongoose schema for AI-generated draft quizzes and approved/published quizzes with chunk-level source citations.
 * @DEPENDENCIES: mongoose, auditPlugin
 */

const mongoose = require("mongoose");
const auditPlugin = require("./plugins/auditPlugin");

const quizQuestionSchema = new mongoose.Schema({
  questionText: {
    type: String,
    required: [true, "Question text is required."],
    trim: true,
  },
  questionType: {
    type: String,
    enum: ["mcq", "true_false"],
    required: [true, "Question type is required."],
  },
  options: {
    type: [String],
    required: [true, "Question options are required."],
    validate: [
      {
        validator: (optionsList) => Array.isArray(optionsList) && optionsList.length >= 2,
        message: "Each question must provide at least two options.",
      },
      {
        validator: (optionsList) => {
          if (!Array.isArray(optionsList)) {
            return false;
          }
          const normalizedOptions = optionsList.map((optionText) =>
            String(optionText || "").trim().toLowerCase()
          );
          return new Set(normalizedOptions).size === normalizedOptions.length;
        },
        message: "Question options must not contain duplicates.",
      },
    ],
  },
  correctAnswer: {
    type: String,
    required: [true, "Correct answer is required."],
    trim: true,
  },
  explanation: {
    type: String,
    required: [true, "Explanation is required."],
    trim: true,
  },
  difficulty: {
    type: String,
    enum: ["easy", "medium", "hard"],
    default: "medium",
  },
  sourceChunks: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: "DocumentChunk",
      required: [true, "Each question must cite at least one DocumentChunk."],
    },
  ],
  marks: {
    type: Number,
    required: [true, "Marks value is required."],
    min: [1, "Marks per question must be at least 1."],
  },
  isApproved: {
    type: Boolean,
    default: false,
  },
});

const quizSchema = new mongoose.Schema({
  courseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Course",
    required: [true, "Quiz courseId is required."],
  },
  instructorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: [true, "Quiz instructorId is required."],
  },
  title: {
    type: String,
    required: [true, "Quiz title is required."],
    trim: true,
    maxlength: [160, "Quiz title cannot exceed 160 characters."],
  },
  topic: {
    type: String,
    required: [true, "Quiz topic is required."],
    trim: true,
    maxlength: [240, "Quiz topic cannot exceed 240 characters."],
  },
  difficulty: {
    type: String,
    enum: ["easy", "medium", "hard"],
    default: "medium",
  },
  questionType: {
    type: String,
    enum: ["mcq", "true_false", "mixed"],
    default: "mcq",
  },
  marksPerQuestion: {
    type: Number,
    required: [true, "Marks per question is required."],
    min: [1, "Marks per question must be at least 1."],
    default: 2,
  },
  timeLimitMinutes: {
    type: Number,
    default: 15,
    min: [1, "Time limit must be at least 1 minute."],
    max: [180, "Time limit cannot exceed 180 minutes."],
    validate: {
      validator: (value) => value === null || (Number.isFinite(value) && value >= 1 && value <= 180),
      message: "timeLimitMinutes must be between 1 and 180, or null for an untimed quiz.",
    },
  },
  status: {
    type: String,
    enum: ["draft", "approved", "published"],
    default: "draft",
  },
  questions: {
    type: [quizQuestionSchema],
    default: [],
  },
  totalMarks: {
    type: Number,
    default: 0,
    min: [0, "Total marks cannot be negative."],
  },
  publishedAt: {
    type: Date,
    default: null,
  },
});

quizSchema.plugin(auditPlugin);

// Recompute totalMarks automatically so quiz totals always match constituent question marks.
quizSchema.pre("save", function computeTotalMarksBeforeSave(next) {
  const questionList = Array.isArray(this.questions) ? this.questions : [];
  this.totalMarks = questionList.reduce(
    (runningTotal, questionItem) => runningTotal + (Number(questionItem.marks) || 0),
    0
  );
  next();
});

// Indexes support course-scoped quiz listings and instructor dashboard queries.
quizSchema.index({ courseId: 1, status: 1 });
quizSchema.index({ instructorId: 1 });

const Quiz = mongoose.model("Quiz", quizSchema);

module.exports = Quiz;
