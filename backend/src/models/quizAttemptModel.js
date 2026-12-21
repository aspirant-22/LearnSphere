/**
 * @AUTHOR: Garima Mittal
 * @FILE: quizAttemptModel.js
 * @RESPONSIBILITY: Stores backend-graded student quiz attempts with per-question correctness, awarded marks, and post-submission review explanations.
 * @DEPENDENCIES: mongoose, auditPlugin
 */

const mongoose = require("mongoose");
const auditPlugin = require("./plugins/auditPlugin");

const submittedAnswerSchema = new mongoose.Schema(
  {
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      required: [true, "Answer questionId is required."],
    },
    questionText: {
      type: String,
      default: "",
      trim: true,
    },
    questionType: {
      type: String,
      enum: ["mcq", "true_false"],
      default: "mcq",
    },
    selectedAnswer: {
      type: String,
      default: "",
      trim: true,
    },
    correctAnswer: {
      type: String,
      required: [true, "Stored correctAnswer snapshot is required."],
      trim: true,
    },
    explanation: {
      type: String,
      default: "",
      trim: true,
    },
    isCorrect: {
      type: Boolean,
      required: [true, "Grading correctness flag is required."],
    },
    marksPossible: {
      type: Number,
      default: 0,
      min: [0, "marksPossible cannot be negative."],
    },
    marksAwarded: {
      type: Number,
      required: [true, "marksAwarded is required."],
      min: [0, "marksAwarded cannot be negative."],
    },
  },
  { _id: false }
);

const quizAttemptSchema = new mongoose.Schema({
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: [true, "Attempt studentId is required."],
  },
  quizId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Quiz",
    required: [true, "Attempt quizId is required."],
  },
  courseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Course",
    required: [true, "Attempt courseId is required."],
  },
  answers: {
    type: [submittedAnswerSchema],
    default: [],
  },
  totalMarks: {
    type: Number,
    required: [true, "totalMarks is required."],
    min: [0, "totalMarks cannot be negative."],
  },
  marksObtained: {
    type: Number,
    required: [true, "marksObtained is required."],
    min: [0, "marksObtained cannot be negative."],
  },
  percentage: {
    type: Number,
    required: [true, "percentage is required."],
    min: [0, "percentage cannot be negative."],
    max: [100, "percentage cannot exceed 100."],
  },
  timeTakenSeconds: {
    type: Number,
    default: 0,
    min: [0, "timeTakenSeconds cannot be negative."],
  },
  isAutoSubmitted: {
    type: Boolean,
    default: false,
  },
  submittedAt: {
    type: Date,
    default: Date.now,
  },
});

quizAttemptSchema.plugin(auditPlugin);

// Indexes accelerate student attempt lookups per quiz and per course dashboard.
quizAttemptSchema.index({ studentId: 1, quizId: 1 });
quizAttemptSchema.index({ studentId: 1, courseId: 1 });

const QuizAttempt = mongoose.model("QuizAttempt", quizAttemptSchema);

module.exports = QuizAttempt;

