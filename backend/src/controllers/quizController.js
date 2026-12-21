/**
 * @AUTHOR: Garima Mittal
 * @FILE: quizController.js
 * @RESPONSIBILITY: Handles owner-gated instructor quiz listing, populated citation retrieval, inline question editing/deletion, approval workflow, and guarded publishing.
 * @DEPENDENCIES: mongoose, Course, Quiz, courseOwnershipMiddleware, quizValidationSchema, apiError, asyncHandler
 */

const mongoose = require("mongoose");
const Course = require("../models/courseModel");
const Quiz = require("../models/quizModel");
const { isInstructorCourseOwner } = require("../middleware/courseOwnershipMiddleware");
const {
  listQuizzesQuerySchema,
  updateQuizMetadataSchema,
  updateQuizQuestionSchema,
  approveQuizSchema,
} = require("../validators/quizValidationSchema");
const ApiError = require("../utils/apiError");
const wrapAsyncController = require("../utils/asyncHandler");

function parseWithSchema(schema, payload) {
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

function assertValidObjectId(idValue, resourceLabel = "ID") {
  if (!mongoose.Types.ObjectId.isValid(idValue)) {
    throw new ApiError(400, `Invalid ${resourceLabel}.`, "INVALID_OBJECT_ID");
  }
}

async function fetchPopulatedQuizForInstructor(quizId) {
  return Quiz.findById(quizId)
    .populate({
      path: "courseId",
      select: "title category status instructorId",
    })
    .populate({
      path: "questions.sourceChunks",
      select: "text pageStart pageEnd chunkIndex documentId",
      populate: {
        path: "documentId",
        select: "originalFileName extension pageCount",
      },
    });
}

function hasDuplicateOptions(optionsList) {
  const normalizedOptions = optionsList.map((optionText) =>
    String(optionText || "").trim().toLowerCase()
  );
  return new Set(normalizedOptions).size !== normalizedOptions.length;
}

function computeQuizApprovalSummary(quizDocument) {
  const questionList = Array.isArray(quizDocument.questions)
    ? quizDocument.questions
    : [];
  const approvedQuestionCount = questionList.filter(
    (questionItem) => questionItem.isApproved === true
  ).length;
  return {
    totalQuestions: questionList.length,
    approvedQuestions: approvedQuestionCount,
    allQuestionsApproved:
      questionList.length > 0 && approvedQuestionCount === questionList.length,
  };
}

const listInstructorQuizzes = wrapAsyncController(async (request, response) => {
  const validatedQuery = parseWithSchema(listQuizzesQuerySchema, request.query);
  const filterConditions = { instructorId: request.user._id };

  if (validatedQuery.courseId) {
    filterConditions.courseId = validatedQuery.courseId;
  }
  if (validatedQuery.status) {
    filterConditions.status = validatedQuery.status;
  }

  const quizDocuments = await Quiz.find(filterConditions)
    .populate({ path: "courseId", select: "title category status" })
    .sort({ updatedAt: -1 })
    .lean();

  const quizzesWithSummary = quizDocuments.map((quizItem) => {
    const questionList = Array.isArray(quizItem.questions) ? quizItem.questions : [];
    const approvedCount = questionList.filter(
      (questionItem) => questionItem.isApproved === true
    ).length;

    return {
      _id: quizItem._id,
      courseId: quizItem.courseId,
      title: quizItem.title,
      topic: quizItem.topic,
      difficulty: quizItem.difficulty,
      questionType: quizItem.questionType,
      status: quizItem.status,
      timeLimitMinutes:
        quizItem.timeLimitMinutes === null
          ? null
          : Number(quizItem.timeLimitMinutes) || 15,
      totalMarks: quizItem.totalMarks,
      questionCount: questionList.length,
      approvedQuestionCount: approvedCount,
      publishedAt: quizItem.publishedAt,
      createdAt: quizItem.createdAt,
      updatedAt: quizItem.updatedAt,
    };
  });

  return response.status(200).json({
    success: true,
    count: quizzesWithSummary.length,
    quizzes: quizzesWithSummary,
  });
});

const listQuizzesByCourse = wrapAsyncController(async (request, response) => {
  const { id: courseId } = request.params;
  assertValidObjectId(courseId, "courseId");

  const courseDocument = await Course.findById(courseId);
  if (!courseDocument) {
    throw new ApiError(404, "Course not found.", "COURSE_NOT_FOUND");
  }

  if (!isInstructorCourseOwner(courseDocument, request.user)) {
    throw new ApiError(
      403,
      "You do not have permission to view quizzes for this course.",
      "FORBIDDEN_COURSE_OWNER"
    );
  }

  const quizDocuments = await Quiz.find({ courseId: courseDocument._id })
    .sort({ updatedAt: -1 })
    .lean();

  const quizzesWithSummary = quizDocuments.map((quizItem) => {
    const questionList = Array.isArray(quizItem.questions) ? quizItem.questions : [];
    const approvedCount = questionList.filter(
      (questionItem) => questionItem.isApproved === true
    ).length;

    return {
      _id: quizItem._id,
      courseId: quizItem.courseId,
      title: quizItem.title,
      topic: quizItem.topic,
      difficulty: quizItem.difficulty,
      questionType: quizItem.questionType,
      status: quizItem.status,
      timeLimitMinutes:
        quizItem.timeLimitMinutes === null
          ? null
          : Number(quizItem.timeLimitMinutes) || 15,
      totalMarks: quizItem.totalMarks,
      questionCount: questionList.length,
      approvedQuestionCount: approvedCount,
      publishedAt: quizItem.publishedAt,
      createdAt: quizItem.createdAt,
      updatedAt: quizItem.updatedAt,
    };
  });

  return response.status(200).json({
    success: true,
    count: quizzesWithSummary.length,
    quizzes: quizzesWithSummary,
  });
});

const getQuizById = wrapAsyncController(async (request, response) => {
  const { id: quizId } = request.params;
  assertValidObjectId(quizId, "quizId");

  const quizDocument = await fetchPopulatedQuizForInstructor(quizId);
  if (!quizDocument) {
    throw new ApiError(404, "Quiz not found.", "QUIZ_NOT_FOUND");
  }

  // Strictly enforce instructor ownership before exposing the answer key and source citations.
  const parentCourse = quizDocument.courseId;
  const isOwner =
    parentCourse && isInstructorCourseOwner(parentCourse, request.user);
  if (!isOwner && String(quizDocument.instructorId) !== String(request.user._id)) {
    throw new ApiError(
      403,
      "You do not have permission to access this quiz.",
      "FORBIDDEN_QUIZ_OWNER"
    );
  }

  return response.status(200).json({
    success: true,
    quiz: quizDocument,
    approvalSummary: computeQuizApprovalSummary(quizDocument),
  });
});

const updateQuizMetadata = wrapAsyncController(async (request, response) => {
  const { id: quizId } = request.params;
  assertValidObjectId(quizId, "quizId");

  const validatedUpdate = parseWithSchema(updateQuizMetadataSchema, request.body);

  const quizDocument = await Quiz.findById(quizId);
  if (!quizDocument) {
    throw new ApiError(404, "Quiz not found.", "QUIZ_NOT_FOUND");
  }

  const courseDocument = await Course.findById(quizDocument.courseId);
  if (!courseDocument || !isInstructorCourseOwner(courseDocument, request.user)) {
    throw new ApiError(
      403,
      "You can only update quizzes for courses that you own.",
      "FORBIDDEN_QUIZ_OWNER"
    );
  }

  if (validatedUpdate.title !== undefined) {
    quizDocument.title = validatedUpdate.title;
  }
  if (validatedUpdate.timeLimitMinutes !== undefined) {
    quizDocument.timeLimitMinutes = validatedUpdate.timeLimitMinutes;
  }

  quizDocument.updatedBy = request.user._id;
  await quizDocument.save();

  const populatedQuiz = await fetchPopulatedQuizForInstructor(quizDocument._id);

  return response.status(200).json({
    success: true,
    message:
      validatedUpdate.timeLimitMinutes === null
        ? "Quiz updated to untimed mode."
        : "Quiz settings updated successfully.",
    quiz: populatedQuiz,
    approvalSummary: computeQuizApprovalSummary(populatedQuiz),
  });
});

const updateQuizQuestion = wrapAsyncController(async (request, response) => {
  const { id: quizId, questionId } = request.params;
  assertValidObjectId(quizId, "quizId");
  assertValidObjectId(questionId, "questionId");

  const validatedUpdate = parseWithSchema(updateQuizQuestionSchema, request.body);

  const quizDocument = await Quiz.findById(quizId);
  if (!quizDocument) {
    throw new ApiError(404, "Quiz not found.", "QUIZ_NOT_FOUND");
  }

  const courseDocument = await Course.findById(quizDocument.courseId);
  if (!courseDocument || !isInstructorCourseOwner(courseDocument, request.user)) {
    throw new ApiError(
      403,
      "You can only edit questions inside quizzes for courses you own.",
      "FORBIDDEN_QUIZ_OWNER"
    );
  }

  const targetQuestion = quizDocument.questions.id(questionId);
  if (!targetQuestion) {
    throw new ApiError(
      404,
      "Question was not found in this quiz.",
      "QUESTION_NOT_FOUND"
    );
  }

  const mergedOptions =
    validatedUpdate.options !== undefined
      ? validatedUpdate.options.map((optionText) => optionText.trim())
      : targetQuestion.options;

  if (hasDuplicateOptions(mergedOptions)) {
    throw new ApiError(
      400,
      "Question options must not contain duplicates.",
      "DUPLICATE_OPTIONS"
    );
  }

  const mergedCorrectAnswer =
    validatedUpdate.correctAnswer !== undefined
      ? validatedUpdate.correctAnswer.trim()
      : targetQuestion.correctAnswer;

  // Validate against merged options so partial updates cannot silently break answer-key integrity.
  if (!mergedOptions.includes(mergedCorrectAnswer)) {
    throw new ApiError(
      400,
      `correctAnswer ("${mergedCorrectAnswer}") must match one of the available options.`,
      "INVALID_CORRECT_ANSWER"
    );
  }

  const hasContentModification =
    validatedUpdate.questionText !== undefined ||
    validatedUpdate.options !== undefined ||
    validatedUpdate.correctAnswer !== undefined ||
    validatedUpdate.explanation !== undefined ||
    validatedUpdate.difficulty !== undefined ||
    validatedUpdate.marks !== undefined;

  if (validatedUpdate.questionText !== undefined) {
    targetQuestion.questionText = validatedUpdate.questionText;
  }
  if (validatedUpdate.options !== undefined) {
    targetQuestion.options = mergedOptions;
  }
  if (validatedUpdate.correctAnswer !== undefined) {
    targetQuestion.correctAnswer = mergedCorrectAnswer;
  }
  if (validatedUpdate.explanation !== undefined) {
    targetQuestion.explanation = validatedUpdate.explanation;
  }
  if (validatedUpdate.difficulty !== undefined) {
    targetQuestion.difficulty = validatedUpdate.difficulty;
  }
  if (validatedUpdate.marks !== undefined) {
    targetQuestion.marks = validatedUpdate.marks;
  }
  if (validatedUpdate.isApproved !== undefined) {
    targetQuestion.isApproved = validatedUpdate.isApproved;
  }

  // Guardrail: never allow unreviewed edits to remain silently live on a published quiz.
  let statusResetOccurred = false;
  if (quizDocument.status === "published" && (hasContentModification || validatedUpdate.isApproved === false)) {
    if (validatedUpdate.isApproved !== true) {
      targetQuestion.isApproved = false;
    }
    quizDocument.status = "draft";
    quizDocument.publishedAt = null;
    statusResetOccurred = true;
  } else if (quizDocument.status === "approved" && targetQuestion.isApproved === false) {
    quizDocument.status = "draft";
    statusResetOccurred = true;
  } else if (quizDocument.status === "approved" && hasContentModification && validatedUpdate.isApproved === undefined) {
    targetQuestion.isApproved = false;
    quizDocument.status = "draft";
    statusResetOccurred = true;
  }

  quizDocument.updatedBy = request.user._id;
  await quizDocument.save();

  const populatedQuiz = await fetchPopulatedQuizForInstructor(quizDocument._id);

  return response.status(200).json({
    success: true,
    message: statusResetOccurred
      ? "Question updated. Quiz status reset to draft for re-approval before publishing."
      : "Question updated successfully.",
    statusResetOccurred,
    quiz: populatedQuiz,
    approvalSummary: computeQuizApprovalSummary(populatedQuiz),
  });
});

const deleteQuizQuestion = wrapAsyncController(async (request, response) => {
  const { id: quizId, questionId } = request.params;
  assertValidObjectId(quizId, "quizId");
  assertValidObjectId(questionId, "questionId");

  const quizDocument = await Quiz.findById(quizId);
  if (!quizDocument) {
    throw new ApiError(404, "Quiz not found.", "QUIZ_NOT_FOUND");
  }

  const courseDocument = await Course.findById(quizDocument.courseId);
  if (!courseDocument || !isInstructorCourseOwner(courseDocument, request.user)) {
    throw new ApiError(
      403,
      "You can only delete questions inside quizzes for courses you own.",
      "FORBIDDEN_QUIZ_OWNER"
    );
  }

  const targetQuestion = quizDocument.questions.id(questionId);
  if (!targetQuestion) {
    throw new ApiError(
      404,
      "Question was not found in this quiz.",
      "QUESTION_NOT_FOUND"
    );
  }

  // Prevent emptying a quiz completely; instructors should delete the quiz instead.
  if (quizDocument.questions.length <= 1) {
    throw new ApiError(
      400,
      "Cannot delete the last remaining question in a quiz.",
      "LAST_QUESTION_PROTECTED"
    );
  }

  targetQuestion.deleteOne();

  if (quizDocument.status === "published") {
    quizDocument.status = "draft";
    quizDocument.publishedAt = null;
  }

  quizDocument.updatedBy = request.user._id;
  await quizDocument.save();

  const populatedQuiz = await fetchPopulatedQuizForInstructor(quizDocument._id);

  return response.status(200).json({
    success: true,
    message: "Question deleted and quiz total marks recalculated.",
    quiz: populatedQuiz,
    approvalSummary: computeQuizApprovalSummary(populatedQuiz),
  });
});

const approveQuiz = wrapAsyncController(async (request, response) => {
  const { id: quizId } = request.params;
  assertValidObjectId(quizId, "quizId");

  const validatedInput = parseWithSchema(approveQuizSchema, request.body || {});

  const quizDocument = await Quiz.findById(quizId);
  if (!quizDocument) {
    throw new ApiError(404, "Quiz not found.", "QUIZ_NOT_FOUND");
  }

  const courseDocument = await Course.findById(quizDocument.courseId);
  if (!courseDocument || !isInstructorCourseOwner(courseDocument, request.user)) {
    throw new ApiError(
      403,
      "You can only approve quizzes for courses that you own.",
      "FORBIDDEN_QUIZ_OWNER"
    );
  }

  if (quizDocument.status === "published") {
    throw new ApiError(
      409,
      "This quiz is already published.",
      "QUIZ_ALREADY_PUBLISHED"
    );
  }

  if (quizDocument.questions.length === 0) {
    throw new ApiError(
      400,
      "Cannot approve a quiz with no questions.",
      "QUIZ_EMPTY"
    );
  }

  if (validatedInput.approveAll) {
    quizDocument.questions.forEach((questionItem) => {
      questionItem.isApproved = true;
    });
  }

  const unapprovedCount = quizDocument.questions.filter(
    (questionItem) => questionItem.isApproved !== true
  ).length;

  if (unapprovedCount > 0) {
    throw new ApiError(
      400,
      `All questions must be approved before marking the quiz approved (${unapprovedCount} remaining).`,
      "UNAPPROVED_QUESTIONS_REMAIN"
    );
  }

  quizDocument.status = "approved";
  quizDocument.updatedBy = request.user._id;
  await quizDocument.save();

  const populatedQuiz = await fetchPopulatedQuizForInstructor(quizDocument._id);

  return response.status(200).json({
    success: true,
    message: "All questions approved and quiz marked as Approved.",
    quiz: populatedQuiz,
    approvalSummary: computeQuizApprovalSummary(populatedQuiz),
  });
});

const publishQuiz = wrapAsyncController(async (request, response) => {
  const { id: quizId } = request.params;
  assertValidObjectId(quizId, "quizId");

  const quizDocument = await Quiz.findById(quizId);
  if (!quizDocument) {
    throw new ApiError(404, "Quiz not found.", "QUIZ_NOT_FOUND");
  }

  const courseDocument = await Course.findById(quizDocument.courseId);
  if (!courseDocument || !isInstructorCourseOwner(courseDocument, request.user)) {
    throw new ApiError(
      403,
      "You can only publish quizzes for courses that you own.",
      "FORBIDDEN_QUIZ_OWNER"
    );
  }

  // Hard guardrail 1: quiz must be explicitly approved first.
  if (quizDocument.status !== "approved") {
    throw new ApiError(
      400,
      quizDocument.status === "published"
        ? "Quiz is already published."
        : "Quiz must be approved before it can be published to students.",
      quizDocument.status === "published"
        ? "QUIZ_ALREADY_PUBLISHED"
        : "QUIZ_NOT_APPROVED"
    );
  }

  // Hard guardrail 2: every individual question must have isApproved === true.
  const hasUnapprovedQuestions =
    quizDocument.questions.length === 0 ||
    quizDocument.questions.some((questionItem) => questionItem.isApproved !== true);
  if (hasUnapprovedQuestions) {
    throw new ApiError(
      400,
      "Cannot publish quiz until every question is individually approved.",
      "UNAPPROVED_QUESTIONS_REMAIN"
    );
  }

  // Hard guardrail 3: parent course must be published before its quizzes can go live.
  if (courseDocument.status !== "published") {
    throw new ApiError(
      400,
      "Cannot publish this quiz while its parent course is still a draft. Publish the course first.",
      "COURSE_NOT_PUBLISHED"
    );
  }

  quizDocument.status = "published";
  quizDocument.publishedAt = new Date();
  quizDocument.updatedBy = request.user._id;
  await quizDocument.save();

  const populatedQuiz = await fetchPopulatedQuizForInstructor(quizDocument._id);

  return response.status(200).json({
    success: true,
    message: "Quiz published! Enrolled students can now attempt this quiz.",
    quiz: populatedQuiz,
    approvalSummary: computeQuizApprovalSummary(populatedQuiz),
  });
});

module.exports = {
  listInstructorQuizzes,
  listQuizzesByCourse,
  getQuizById,
  updateQuizMetadata,
  updateQuizQuestion,
  deleteQuizQuestion,
  approveQuiz,
  publishQuiz,
};
