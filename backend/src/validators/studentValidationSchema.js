/**
 * @AUTHOR: Garima Mittal
 * @FILE: studentValidationSchema.js
 * @RESPONSIBILITY: Provides Zod request validation schemas for student catalog filtering and backend-graded quiz attempt submissions.
 * @DEPENDENCIES: zod
 */

const { z } = require("zod");

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const catalogQuerySchema = z.object({
  search: z.string().trim().max(120).optional(),
  category: z.string().trim().max(80).optional(),
});

const submittedAnswerItemSchema = z.object({
  questionId: z
    .string({ required_error: "Each answer must include a questionId." })
    .regex(objectIdRegex, "Invalid questionId format."),
  selectedAnswer: z
    .string({ required_error: "Each answer must include a selectedAnswer string." })
    .trim()
    .max(500, "Selected answer text is too long."),
});

const submitQuizAttemptSchema = z.object({
  answers: z
    .array(submittedAnswerItemSchema)
    .min(1, "Please answer at least one question before submitting.")
    .max(100, "Too many answers in a single quiz submission."),
});

module.exports = {
  catalogQuerySchema,
  submitQuizAttemptSchema,
};

