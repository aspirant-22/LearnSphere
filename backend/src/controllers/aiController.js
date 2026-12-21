/**
 * @AUTHOR: Garima Mittal
 * @FILE: aiController.js
 * @RESPONSIBILITY: Handles owner-gated RAG quiz generation and single-question regeneration endpoints with insufficient-context refusal and draft-only persistence.
 * @DEPENDENCIES: Course, Quiz, courseOwnershipMiddleware, vectorRetrievalService, ragQuizGenerationService, quizValidationSchema, apiError, asyncHandler
 */

const Course = require("../models/courseModel");
const Quiz = require("../models/quizModel");
const { isInstructorCourseOwner } = require("../middleware/courseOwnershipMiddleware");
const { retrieveRelevantCourseChunks } = require("../services/vectorRetrievalService");
const {
  generateGroundedQuizFromChunks,
  regenerateSingleQuestionFromChunks,
} = require("../services/ragQuizGenerationService");
const {
  generateQuizRequestSchema,
  regenerateQuestionRequestSchema,
} = require("../validators/quizValidationSchema");
const ApiError = require("../utils/apiError");
const wrapAsyncController = require("../utils/asyncHandler");

function parseRequestWithSchema(schema, payload) {
  const parsedResult = schema.safeParse(payload);
  if (!parsedResult.success) {
    throw new ApiError(
      400,
      parsedResult.error.issues[0]?.message || "Invalid request payload.",
      "VALIDATION_ERROR",
      parsedResult.error.issues.map((issue) => ({
        path: issue.path.join("."),
        message: issue.message,
      }))
    );
  }
  return parsedResult.data;
}

function buildInsufficientContextResponse({
  reason,
  retrievalResult,
  stage,
  modelUsed = null,
}) {
  return {
    success: true,
    status: "insufficient_context",
    stage,
    reason,
    retrieval: {
      method: retrievalResult.retrievalMethod,
      threshold: retrievalResult.threshold,
      totalCourseChunks: retrievalResult.totalCourseChunks,
      highestSimilarity: retrievalResult.highestSimilarity,
      matchedChunkCount: retrievalResult.chunks.length,
    },
    ...(modelUsed ? { modelUsed } : {}),
    quiz: null,
  };
}

const generateQuiz = wrapAsyncController(async (request, response) => {
  const validatedInput = parseRequestWithSchema(generateQuizRequestSchema, request.body);
  const {
    courseId,
    title,
    topic,
    questionCount,
    difficulty,
    questionType,
    marksPerQuestion,
    timeLimitMinutes,
  } = validatedInput;

  const courseDocument = await Course.findById(courseId);
  if (!courseDocument) {
    throw new ApiError(404, "Course not found.", "COURSE_NOT_FOUND");
  }

  // Strictly enforce course ownership before querying embeddings or invoking Gemini.
  if (!isInstructorCourseOwner(courseDocument, request.user)) {
    throw new ApiError(
      403,
      "You can only generate AI quizzes for courses that you own.",
      "FORBIDDEN_COURSE_OWNER"
    );
  }

  const retrievalTopK = Math.max(8, Math.min(questionCount * 2, 20));
  const retrievalResult = await retrieveRelevantCourseChunks({
    courseId: courseDocument._id,
    queryText: topic,
    topK: retrievalTopK,
  });

  if (retrievalResult.status === "insufficient_context") {
    return response.status(200).json(
      buildInsufficientContextResponse({
        reason: retrievalResult.reason,
        retrievalResult,
        stage: "retrieval",
      })
    );
  }

  const generationResult = await generateGroundedQuizFromChunks({
    retrievedChunks: retrievalResult.chunks,
    topic,
    questionCount,
    difficulty,
    questionType,
    marksPerQuestion,
  });

  if (generationResult.status === "insufficient_context") {
    return response.status(200).json(
      buildInsufficientContextResponse({
        reason: generationResult.reason,
        retrievalResult,
        stage: "generation",
        modelUsed: generationResult.modelUsed,
      })
    );
  }

  const resolvedQuizTitle = title || `${topic} (${difficulty.toUpperCase()} Quiz)`;

  // Human-in-the-loop guardrail: AI-generated quizzes MUST always save as draft with unapproved questions.
  const draftQuizDocument = await Quiz.create({
    courseId: courseDocument._id,
    instructorId: request.user._id,
    title: resolvedQuizTitle,
    topic,
    difficulty,
    questionType,
    marksPerQuestion,
    timeLimitMinutes: timeLimitMinutes === undefined ? 15 : timeLimitMinutes,
    status: "draft",
    questions: generationResult.questions.map((questionItem) => ({
      ...questionItem,
      isApproved: false,
    })),
    updatedBy: request.user._id,
  });

  return response.status(201).json({
    success: true,
    status: "ok",
    message: "Draft quiz generated successfully from grounded course materials.",
    modelUsed: generationResult.modelUsed,
    retrieval: {
      method: retrievalResult.retrievalMethod,
      threshold: retrievalResult.threshold,
      totalCourseChunks: retrievalResult.totalCourseChunks,
      highestSimilarity: retrievalResult.highestSimilarity,
      matchedChunkCount: retrievalResult.chunks.length,
    },
    quiz: draftQuizDocument,
  });
});

const regenerateQuestion = wrapAsyncController(async (request, response) => {
  const validatedInput = parseRequestWithSchema(
    regenerateQuestionRequestSchema,
    request.body
  );
  const { quizId, questionId, topicOverride, difficulty, questionType, marks } =
    validatedInput;

  const quizDocument = await Quiz.findById(quizId);
  if (!quizDocument) {
    throw new ApiError(404, "Quiz not found.", "QUIZ_NOT_FOUND");
  }

  const courseDocument = await Course.findById(quizDocument.courseId);
  if (!courseDocument) {
    throw new ApiError(404, "Parent course not found.", "COURSE_NOT_FOUND");
  }

  // Strictly enforce ownership of the parent course before regenerating questions.
  if (!isInstructorCourseOwner(courseDocument, request.user)) {
    throw new ApiError(
      403,
      "You can only regenerate questions for courses that you own.",
      "FORBIDDEN_COURSE_OWNER"
    );
  }

  if (quizDocument.status === "published") {
    throw new ApiError(
      409,
      "Cannot regenerate questions inside a published quiz.",
      "QUIZ_ALREADY_PUBLISHED"
    );
  }

  const existingQuestion = questionId ? quizDocument.questions.id(questionId) : null;
  if (questionId && !existingQuestion) {
    throw new ApiError(
      404,
      "Target question was not found in this quiz.",
      "QUESTION_NOT_FOUND"
    );
  }

  const resolvedTopic = topicOverride || quizDocument.topic;
  const resolvedDifficulty =
    difficulty || existingQuestion?.difficulty || quizDocument.difficulty;
  const resolvedQuestionType =
    questionType ||
    existingQuestion?.questionType ||
    (quizDocument.questionType === "mixed" ? "mcq" : quizDocument.questionType);
  const resolvedMarks = marks || existingQuestion?.marks || quizDocument.marksPerQuestion;

  const retrievalResult = await retrieveRelevantCourseChunks({
    courseId: courseDocument._id,
    queryText: resolvedTopic,
    topK: 8,
  });

  if (retrievalResult.status === "insufficient_context") {
    return response.status(200).json(
      buildInsufficientContextResponse({
        reason: retrievalResult.reason,
        retrievalResult,
        stage: "retrieval",
      })
    );
  }

  const regenerationResult = await regenerateSingleQuestionFromChunks({
    retrievedChunks: retrievalResult.chunks,
    topic: resolvedTopic,
    difficulty: resolvedDifficulty,
    questionType: resolvedQuestionType,
    marks: resolvedMarks,
    existingQuestionText: existingQuestion?.questionText || "",
  });

  if (
    regenerationResult.status === "insufficient_context" ||
    regenerationResult.questions.length === 0
  ) {
    return response.status(200).json(
      buildInsufficientContextResponse({
        reason: regenerationResult.reason,
        retrievalResult,
        stage: "generation",
        modelUsed: regenerationResult.modelUsed,
      })
    );
  }

  const replacementQuestionData = {
    ...regenerationResult.questions[0],
    marks: resolvedMarks,
    isApproved: false,
  };

  let savedQuestion;
  if (existingQuestion) {
    existingQuestion.questionText = replacementQuestionData.questionText;
    existingQuestion.questionType = replacementQuestionData.questionType;
    existingQuestion.options = replacementQuestionData.options;
    existingQuestion.correctAnswer = replacementQuestionData.correctAnswer;
    existingQuestion.explanation = replacementQuestionData.explanation;
    existingQuestion.difficulty = replacementQuestionData.difficulty;
    existingQuestion.sourceChunks = replacementQuestionData.sourceChunks;
    existingQuestion.marks = replacementQuestionData.marks;
    existingQuestion.isApproved = false;
    savedQuestion = existingQuestion;
  } else {
    quizDocument.questions.push(replacementQuestionData);
    savedQuestion = quizDocument.questions[quizDocument.questions.length - 1];
  }

  // Re-entering human review whenever an AI question is regenerated.
  quizDocument.status = "draft";
  quizDocument.updatedBy = request.user._id;
  await quizDocument.save();

  return response.status(200).json({
    success: true,
    status: "ok",
    message: existingQuestion
      ? "Question regenerated and marked unapproved for instructor review."
      : "New grounded question added to draft quiz for instructor review.",
    modelUsed: regenerationResult.modelUsed,
    retrieval: {
      method: retrievalResult.retrievalMethod,
      threshold: retrievalResult.threshold,
      totalCourseChunks: retrievalResult.totalCourseChunks,
      highestSimilarity: retrievalResult.highestSimilarity,
      matchedChunkCount: retrievalResult.chunks.length,
    },
    question: savedQuestion,
    quiz: quizDocument,
  });
});

module.exports = {
  generateQuiz,
  regenerateQuestion,
};
