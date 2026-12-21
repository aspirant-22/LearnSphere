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

const submitQuizAttemptSchema = z
  .object({
    answers: z
      .array(submittedAnswerItemSchema)
      .max(100, "Too many answers in a single quiz submission."),
    timeTakenSeconds: z.coerce
      .number()
      .min(0, "Time taken cannot be negative.")
      .max(86400, "Time taken value is out of bounds.")
      .optional()
      .default(0),
    isAutoSubmitted: z.boolean().optional().default(false),
  })
  .superRefine((payload, refinementContext) => {
    // Allow empty answers only when the timer auto-submits an expired assessment.
    if (!payload.isAutoSubmitted && payload.answers.length < 1) {
      refinementContext.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["answers"],
        message: "Please answer at least one question before submitting.",
      });
    }
  });

module.exports = {
  catalogQuerySchema,
  submitQuizAttemptSchema,
};

