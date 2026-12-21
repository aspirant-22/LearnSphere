/**
 * @AUTHOR: Garima Mittal
 * @FILE: quizValidationSchema.js
 * @RESPONSIBILITY: Validates AI quiz generation requests and enforces strict Zod citation, option uniqueness, and answer-key integrity checks on LLM outputs.
 * @DEPENDENCIES: zod
 */

const { z } = require("zod");

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

const timeLimitMinutesSchema = z
  .union([
    z.coerce
      .number()
      .int("Time limit must be a whole number of minutes.")
      .min(1, "Time limit must be at least 1 minute.")
      .max(180, "Time limit cannot exceed 180 minutes."),
    z.null(),
  ])
  .optional();

const generateQuizRequestSchema = z.object({
  courseId: z
    .string({ required_error: "courseId is required." })
    .trim()
    .regex(OBJECT_ID_REGEX, "courseId must be a valid MongoDB ObjectId."),
  title: z
    .string()
    .trim()
    .min(3, "Quiz title must be at least 3 characters.")
    .max(160, "Quiz title cannot exceed 160 characters.")
    .optional(),
  topic: z
    .string({ required_error: "Topic focus is required." })
    .trim()
    .min(2, "Topic focus must be at least 2 characters.")
    .max(240, "Topic focus cannot exceed 240 characters."),
  questionCount: z.coerce
    .number()
    .int("Question count must be a whole number.")
    .min(3, "Generate at least 3 questions.")
    .max(15, "You can generate at most 15 questions at once.")
    .default(5),
  difficulty: z.enum(["easy", "medium", "hard"]).default("medium"),
  questionType: z.enum(["mcq", "true_false", "mixed"]).default("mcq"),
  marksPerQuestion: z.coerce
    .number()
    .int("Marks per question must be a whole number.")
    .min(1, "Marks per question must be at least 1.")
    .max(20, "Marks per question cannot exceed 20.")
    .default(2),
  timeLimitMinutes: timeLimitMinutesSchema.transform((value) =>
    value === undefined ? 15 : value
  ),
});

const regenerateQuestionRequestSchema = z.object({
  quizId: z
    .string({ required_error: "quizId is required." })
    .trim()
    .regex(OBJECT_ID_REGEX, "quizId must be a valid MongoDB ObjectId."),
  questionId: z
    .string({ required_error: "questionId is required." })
    .trim()
    .regex(OBJECT_ID_REGEX, "questionId must be a valid MongoDB ObjectId.")
    .optional(),
  topicOverride: z
    .string()
    .trim()
    .min(2, "Topic override must be at least 2 characters.")
    .max(240, "Topic override cannot exceed 240 characters.")
    .optional(),
  difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  questionType: z.enum(["mcq", "true_false"]).optional(),
  marks: z.coerce.number().int().min(1).max(20).optional(),
});

function buildGeneratedQuestionSchema(allowedChunkIdSet) {
  return z
    .object({
      questionText: z
        .string()
        .trim()
        .min(5, "Generated questionText is too short."),
      questionType: z.enum(["mcq", "true_false"]),
      options: z
        .array(z.string().trim().min(1, "Option text cannot be empty."))
        .min(2, "Each question must have at least 2 options.")
        .max(6, "Each question cannot exceed 6 options."),
      correctAnswer: z.string().trim().min(1, "correctAnswer is required."),
      explanation: z.string().trim().min(5, "explanation is required."),
      difficulty: z.enum(["easy", "medium", "hard"]),
      sourceChunks: z
        .array(z.string().trim().min(1))
        .min(1, "Each question must cite at least one sourceChunk ID."),
    })
    .superRefine((questionData, refinementContext) => {
      // Reject duplicate options (case-insensitive) to guarantee unambiguous grading.
      const normalizedOptions = questionData.options.map((optionText) =>
        optionText.trim().toLowerCase()
      );
      if (new Set(normalizedOptions).size !== normalizedOptions.length) {
        refinementContext.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["options"],
          message: "Question options must not contain duplicates.",
        });
      }

      // Ensure MCQ questions provide at least 4 distinct choices when generated as MCQ.
      if (questionData.questionType === "mcq" && questionData.options.length < 4) {
        refinementContext.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["options"],
          message: "MCQ questions must provide at least 4 distinct options.",
        });
      }

      // Ensure correctAnswer matches one of the provided options verbatim.
      if (!questionData.options.includes(questionData.correctAnswer)) {
        refinementContext.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["correctAnswer"],
          message: `correctAnswer ("${questionData.correctAnswer}") must exactly match one of the provided options.`,
        });
      }

      // Ensure every cited sourceChunk ID actually came from the retrieved course chunk set.
      const unverifiedChunkIds = questionData.sourceChunks.filter(
        (chunkId) => !allowedChunkIdSet.has(String(chunkId))
      );
      if (unverifiedChunkIds.length > 0) {
        refinementContext.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["sourceChunks"],
          message: `Unverified sourceChunks cited (not in retrieved context): ${unverifiedChunkIds.join(", ")}`,
        });
      }
    });
}

function validateGeneratedQuizPayload(rawPayload, allowedChunkIds, marksPerQuestion = 2) {
  const allowedChunkIdSet = new Set(
    (allowedChunkIds || []).map((chunkId) => String(chunkId))
  );
  const generatedQuestionSchema = buildGeneratedQuestionSchema(allowedChunkIdSet);

  const envelopeSchema = z
    .object({
      status: z.enum(["ok", "insufficient_context"]),
      reason: z.string().trim().optional().default(""),
      questions: z.array(generatedQuestionSchema).optional().default([]),
    })
    .superRefine((payload, refinementContext) => {
      if (payload.status === "ok" && payload.questions.length === 0) {
        refinementContext.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["questions"],
          message: "When status is 'ok', at least one validated question must be returned.",
        });
      }
    });

  const parsedPayload = envelopeSchema.safeParse(rawPayload);
  if (!parsedPayload.success) {
    return {
      success: false,
      errors: parsedPayload.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      })),
    };
  }

  if (parsedPayload.data.status === "insufficient_context") {
    return {
      success: true,
      data: {
        status: "insufficient_context",
        reason:
          parsedPayload.data.reason ||
          "The retrieved study material does not contain enough grounded information for this topic.",
        questions: [],
      },
    };
  }

  // Deduplicate sourceChunks per question and attach server-authoritative marks + draft approval flag.
  const normalizedQuestions = parsedPayload.data.questions.map((questionItem) => ({
    ...questionItem,
    sourceChunks: [...new Set(questionItem.sourceChunks)],
    marks: Number(marksPerQuestion),
    isApproved: false,
  }));

  return {
    success: true,
    data: {
      status: "ok",
      reason: "",
      questions: normalizedQuestions,
    },
  };
}

const listQuizzesQuerySchema = z.object({
  courseId: z
    .string()
    .trim()
    .regex(OBJECT_ID_REGEX, "courseId must be a valid MongoDB ObjectId.")
    .optional(),
  status: z.enum(["draft", "approved", "published"]).optional(),
});

const updateQuizQuestionSchema = z
  .object({
    questionText: z
      .string()
      .trim()
      .min(5, "Question text must be at least 5 characters.")
      .max(1000, "Question text cannot exceed 1000 characters.")
      .optional(),
    options: z
      .array(z.string().trim().min(1, "Option text cannot be empty."))
      .min(2, "Each question must provide at least 2 options.")
      .max(6, "Each question cannot exceed 6 options.")
      .optional(),
    correctAnswer: z.string().trim().min(1, "Correct answer cannot be empty.").optional(),
    explanation: z
      .string()
      .trim()
      .min(3, "Explanation must be at least 3 characters.")
      .max(2000, "Explanation cannot exceed 2000 characters.")
      .optional(),
    difficulty: z.enum(["easy", "medium", "hard"]).optional(),
    marks: z.coerce
      .number()
      .int("Marks must be a whole number.")
      .min(1, "Marks must be at least 1.")
      .max(20, "Marks cannot exceed 20.")
      .optional(),
    isApproved: z.boolean().optional(),
  })
  .superRefine((payload, refinementContext) => {
    if (payload.options) {
      const normalizedOptions = payload.options.map((optionText) =>
        optionText.trim().toLowerCase()
      );
      if (new Set(normalizedOptions).size !== normalizedOptions.length) {
        refinementContext.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["options"],
          message: "Question options must not contain duplicates.",
        });
      }
    }

    if (
      payload.options &&
      payload.correctAnswer &&
      !payload.options.includes(payload.correctAnswer)
    ) {
      refinementContext.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["correctAnswer"],
        message: "correctAnswer must exactly match one of the provided options.",
      });
    }
  });

const updateQuizMetadataSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Quiz title must be at least 3 characters.")
      .max(160, "Quiz title cannot exceed 160 characters.")
      .optional(),
    timeLimitMinutes: timeLimitMinutesSchema,
  })
  .refine(
    (payload) =>
      payload.title !== undefined || payload.timeLimitMinutes !== undefined,
    {
      message: "Provide at least one quiz field (title or timeLimitMinutes) to update.",
    }
  );

const approveQuizSchema = z.object({
  approveAll: z.boolean().optional().default(true),
});

module.exports = {
  generateQuizRequestSchema,
  regenerateQuestionRequestSchema,
  listQuizzesQuerySchema,
  updateQuizMetadataSchema,
  updateQuizQuestionSchema,
  approveQuizSchema,
  buildGeneratedQuestionSchema,
  validateGeneratedQuizPayload,
};
