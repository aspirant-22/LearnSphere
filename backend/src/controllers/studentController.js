/**
 * @AUTHOR: Garima Mittal
 * @FILE: studentController.js
 * @RESPONSIBILITY: Handles student course catalog, enrollment, course workspaces, answer-key-stripped quiz fetching, backend-only quiz grading, student progress, and instructor analytics.
 * @DEPENDENCIES: mongoose, Course, Document, Enrollment, Quiz, QuizAttempt, studentValidationSchema, apiError, asyncHandler
 */

const mongoose = require("mongoose");
const Course = require("../models/courseModel");
const Document = require("../models/documentModel");
const Enrollment = require("../models/enrollmentModel");
const Quiz = require("../models/quizModel");
const QuizAttempt = require("../models/quizAttemptModel");
const {
  catalogQuerySchema,
  submitQuizAttemptSchema,
} = require("../validators/studentValidationSchema");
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

function escapeRegexCharacters(rawInput) {
  return String(rawInput).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function roundToOneDecimal(numericValue) {
  return Math.round(numericValue * 10) / 10;
}

/**
 * Guardrail: Strictly removes answer-key fields (correctAnswer, explanation, sourceChunks)
 * so students can never inspect solutions in browser dev tools before submitting an attempt.
 */
function stripAnswerKeyForStudentView(quizDocument) {
  const sourceQuestions = Array.isArray(quizDocument.questions)
    ? quizDocument.questions
    : [];

  const sanitizedQuestions = sourceQuestions.map((questionItem) => ({
    _id: questionItem._id,
    questionText: questionItem.questionText,
    questionType: questionItem.questionType,
    options: Array.isArray(questionItem.options) ? [...questionItem.options] : [],
    difficulty: questionItem.difficulty || "medium",
    marks: Number(questionItem.marks) || 1,
  }));

  const parentCourse =
    quizDocument.courseId && typeof quizDocument.courseId === "object"
      ? {
          _id: quizDocument.courseId._id,
          title: quizDocument.courseId.title,
          category: quizDocument.courseId.category,
        }
      : quizDocument.courseId;

  return {
    _id: quizDocument._id,
    courseId: parentCourse,
    title: quizDocument.title,
    topic: quizDocument.topic,
    difficulty: quizDocument.difficulty,
    questionType: quizDocument.questionType,
    timeLimitMinutes:
      quizDocument.timeLimitMinutes === null
        ? null
        : Number(quizDocument.timeLimitMinutes) || 15,
    status: quizDocument.status,
    totalMarks: Number(quizDocument.totalMarks) || 0,
    questionCount: sanitizedQuestions.length,
    publishedAt: quizDocument.publishedAt || null,
    questions: sanitizedQuestions,
  };
}

/**
 * Verifies that a student is actively enrolled in a published course.
 */
async function assertStudentEnrolledInPublishedCourse(studentId, courseId) {
  const courseDocument = await Course.findById(courseId)
    .populate({ path: "instructorId", select: "name email" })
    .lean();

  if (!courseDocument) {
    throw new ApiError(404, "Course not found.", "COURSE_NOT_FOUND");
  }

  if (courseDocument.status !== "published") {
    throw new ApiError(
      403,
      "This course is currently a draft and unavailable to students.",
      "FORBIDDEN_UNPUBLISHED_COURSE"
    );
  }

  const enrollmentRecord = await Enrollment.findOne({
    studentId,
    courseId: courseDocument._id,
  }).lean();

  if (!enrollmentRecord) {
    throw new ApiError(
      403,
      "Please enroll in this course before accessing its materials or quizzes.",
      "FORBIDDEN_NOT_ENROLLED"
    );
  }

  return { courseDocument, enrollmentRecord };
}

/**
 * Grades every answer exclusively against the authoritative Quiz document stored in MongoDB,
 * enforces server-side timer limits when configured, persists the QuizAttempt, and updates
 * the enrollment audit timestamp.
 */
async function calculateAndRecordQuizAttempt({
  studentId,
  quizDocument,
  studentSubmittedAnswers,
  timeTakenSeconds = 0,
  isAutoSubmitted = false,
}) {
  const normalizedTimeTakenSeconds = Math.max(
    0,
    Math.round(Number(timeTakenSeconds) || 0)
  );
  const hasTimeLimit =
    quizDocument.timeLimitMinutes !== null &&
    quizDocument.timeLimitMinutes !== undefined &&
    Number(quizDocument.timeLimitMinutes) > 0;

  // Guardrail: enforce quiz timeLimitMinutes with a 15-second grace buffer for network latency.
  if (hasTimeLimit) {
    const maximumAllowedSeconds = Number(quizDocument.timeLimitMinutes) * 60 + 15;
    if (normalizedTimeTakenSeconds > maximumAllowedSeconds) {
      throw new ApiError(
        400,
        `Quiz time limit expired (${normalizedTimeTakenSeconds}s submitted, max ${maximumAllowedSeconds}s allowed).`,
        "QUIZ_TIME_EXPIRED"
      );
    }
  }

  const submittedAnswerMap = new Map();
  for (const answerEntry of studentSubmittedAnswers) {
    submittedAnswerMap.set(
      String(answerEntry.questionId),
      String(answerEntry.selectedAnswer || "").trim()
    );
  }

  const quizQuestions = Array.isArray(quizDocument.questions)
    ? quizDocument.questions
    : [];

  let computedTotalMarks = 0;
  let computedMarksObtained = 0;

  const gradedAnswers = quizQuestions.map((questionItem) => {
    const questionIdString = String(questionItem._id);
    const possibleMarks = Number(questionItem.marks) || 0;
    computedTotalMarks += possibleMarks;

    const selectedAnswer = submittedAnswerMap.has(questionIdString)
      ? submittedAnswerMap.get(questionIdString)
      : "";
    const authoritativeAnswer = String(questionItem.correctAnswer || "").trim();

    const isCorrect =
      selectedAnswer.length > 0 &&
      selectedAnswer.toLowerCase() === authoritativeAnswer.toLowerCase();
    const marksAwarded = isCorrect ? possibleMarks : 0;
    computedMarksObtained += marksAwarded;

    return {
      questionId: questionItem._id,
      questionText: questionItem.questionText,
      questionType: questionItem.questionType,
      selectedAnswer,
      correctAnswer: authoritativeAnswer,
      explanation: questionItem.explanation || "",
      isCorrect,
      marksPossible: possibleMarks,
      marksAwarded,
    };
  });

  const computedPercentage =
    computedTotalMarks > 0
      ? roundToOneDecimal((computedMarksObtained / computedTotalMarks) * 100)
      : 0;

  const createdAttempt = await QuizAttempt.create({
    studentId,
    quizId: quizDocument._id,
    courseId: quizDocument.courseId,
    answers: gradedAnswers,
    totalMarks: computedTotalMarks,
    marksObtained: computedMarksObtained,
    percentage: computedPercentage,
    timeTakenSeconds: normalizedTimeTakenSeconds,
    isAutoSubmitted: Boolean(isAutoSubmitted),
    submittedAt: new Date(),
    updatedBy: studentId,
  });

  // Touch enrollment audit fields so instructor and student dashboards reflect recent activity.
  await Enrollment.findOneAndUpdate(
    { studentId, courseId: quizDocument.courseId },
    { $set: { updatedBy: studentId } }
  );

  return createdAttempt;
}

function buildBestAttemptMap(attemptDocuments) {
  const bestAttemptByQuizId = new Map();
  const attemptCountByQuizId = new Map();

  for (const attemptItem of attemptDocuments) {
    const quizKey = String(attemptItem.quizId);
    attemptCountByQuizId.set(quizKey, (attemptCountByQuizId.get(quizKey) || 0) + 1);

    const previousBest = bestAttemptByQuizId.get(quizKey);
    if (!previousBest || attemptItem.percentage > previousBest.percentage) {
      bestAttemptByQuizId.set(quizKey, attemptItem);
    }
  }

  return { bestAttemptByQuizId, attemptCountByQuizId };
}

const getStudentCatalog = wrapAsyncController(async (request, response) => {
  const validatedQuery = parseWithSchema(catalogQuerySchema, request.query);
  const filterConditions = { status: "published" };

  if (validatedQuery.category && validatedQuery.category.toLowerCase() !== "all") {
    filterConditions.category = {
      $regex: `^${escapeRegexCharacters(validatedQuery.category)}$`,
      $options: "i",
    };
  }

  if (validatedQuery.search) {
    const searchPattern = new RegExp(escapeRegexCharacters(validatedQuery.search), "i");
    filterConditions.$or = [
      { title: searchPattern },
      { description: searchPattern },
      { category: searchPattern },
    ];
  }

  const [publishedCourses, studentEnrollments, availableCategories] =
    await Promise.all([
      Course.find(filterConditions)
        .populate({ path: "instructorId", select: "name email" })
        .sort({ createdAt: -1 })
        .lean(),
      Enrollment.find({ studentId: request.user._id }).select("courseId").lean(),
      Course.distinct("category", { status: "published" }),
    ]);

  const enrolledCourseIdSet = new Set(
    studentEnrollments.map((enrollmentItem) => String(enrollmentItem.courseId))
  );
  const courseIds = publishedCourses.map((courseItem) => courseItem._id);

  const [documentCountGroups, quizCountGroups] = courseIds.length
    ? await Promise.all([
        Document.aggregate([
          { $match: { courseId: { $in: courseIds } } },
          { $group: { _id: "$courseId", totalCount: { $sum: 1 } } },
        ]),
        Quiz.aggregate([
          { $match: { courseId: { $in: courseIds }, status: "published" } },
          { $group: { _id: "$courseId", totalCount: { $sum: 1 } } },
        ]),
      ])
    : [[], []];

  const materialCountMap = new Map(
    documentCountGroups.map((groupItem) => [String(groupItem._id), groupItem.totalCount])
  );
  const quizCountMap = new Map(
    quizCountGroups.map((groupItem) => [String(groupItem._id), groupItem.totalCount])
  );

  const catalogCourses = publishedCourses.map((courseItem) => {
    const courseKey = String(courseItem._id);
    return {
      _id: courseItem._id,
      title: courseItem.title,
      description: courseItem.description,
      category: courseItem.category,
      thumbnail: courseItem.thumbnail || "",
      status: courseItem.status,
      instructor: courseItem.instructorId
        ? {
            _id: courseItem.instructorId._id,
            name: courseItem.instructorId.name,
            email: courseItem.instructorId.email,
          }
        : null,
      materialCount: materialCountMap.get(courseKey) || 0,
      publishedQuizCount: quizCountMap.get(courseKey) || 0,
      isEnrolled: enrolledCourseIdSet.has(courseKey),
      createdAt: courseItem.createdAt,
      updatedAt: courseItem.updatedAt,
    };
  });

  return response.status(200).json({
    success: true,
    count: catalogCourses.length,
    categories: availableCategories.sort(),
    courses: catalogCourses,
  });
});

const enrollInCourse = wrapAsyncController(async (request, response) => {
  const { id: courseId } = request.params;
  assertValidObjectId(courseId, "courseId");

  const courseDocument = await Course.findById(courseId).lean();
  if (!courseDocument) {
    throw new ApiError(404, "Course not found.", "COURSE_NOT_FOUND");
  }

  // Block students from enrolling in unpublished draft courses.
  if (courseDocument.status !== "published") {
    throw new ApiError(
      403,
      "Cannot enroll in a draft course. Only published courses accept enrollments.",
      "FORBIDDEN_UNPUBLISHED_COURSE"
    );
  }

  const existingEnrollment = await Enrollment.findOne({
    studentId: request.user._id,
    courseId: courseDocument._id,
  }).lean();

  if (existingEnrollment) {
    throw new ApiError(
      409,
      "You are already enrolled in this course.",
      "ALREADY_ENROLLED"
    );
  }

  try {
    const newEnrollment = await Enrollment.create({
      studentId: request.user._id,
      courseId: courseDocument._id,
      enrolledAt: new Date(),
      updatedBy: request.user._id,
    });

    return response.status(201).json({
      success: true,
      message: `Successfully enrolled in "${courseDocument.title}".`,
      enrollment: newEnrollment,
    });
  } catch (databaseError) {
    // Handle concurrent duplicate enrollment race condition gracefully via unique compound index.
    if (databaseError && databaseError.code === 11000) {
      throw new ApiError(
        409,
        "You are already enrolled in this course.",
        "ALREADY_ENROLLED"
      );
    }
    throw databaseError;
  }
});

const getStudentEnrolledCourses = wrapAsyncController(async (request, response) => {
  const enrollmentRecords = await Enrollment.find({ studentId: request.user._id })
    .populate({
      path: "courseId",
      populate: { path: "instructorId", select: "name email" },
    })
    .sort({ enrolledAt: -1 })
    .lean();

  const publishedEnrollments = enrollmentRecords.filter(
    (record) => record.courseId && record.courseId.status === "published"
  );
  const enrolledCourseIds = publishedEnrollments.map((record) => record.courseId._id);

  const [publishedQuizzes, materialCounts, studentAttempts] = enrolledCourseIds.length
    ? await Promise.all([
        Quiz.find({
          courseId: { $in: enrolledCourseIds },
          status: "published",
        })
          .select("_id courseId title totalMarks")
          .lean(),
        Document.aggregate([
          { $match: { courseId: { $in: enrolledCourseIds } } },
          { $group: { _id: "$courseId", totalCount: { $sum: 1 } } },
        ]),
        QuizAttempt.find({
          studentId: request.user._id,
          courseId: { $in: enrolledCourseIds },
        })
          .select("quizId courseId percentage marksObtained totalMarks submittedAt")
          .lean(),
      ])
    : [[], [], []];

  const materialCountMap = new Map(
    materialCounts.map((groupItem) => [String(groupItem._id), groupItem.totalCount])
  );

  const enrolledCourses = publishedEnrollments.map((record) => {
    const courseItem = record.courseId;
    const courseKey = String(courseItem._id);

    const courseQuizzes = publishedQuizzes.filter(
      (quizItem) => String(quizItem.courseId) === courseKey
    );
    const courseAttempts = studentAttempts.filter(
      (attemptItem) => String(attemptItem.courseId) === courseKey
    );
    const attemptedQuizIdSet = new Set(
      courseAttempts.map((attemptItem) => String(attemptItem.quizId))
    );

    const totalQuizCount = courseQuizzes.length;
    const completedQuizCount = courseQuizzes.filter((quizItem) =>
      attemptedQuizIdSet.has(String(quizItem._id))
    ).length;

    const progressPercentage =
      totalQuizCount > 0
        ? Math.round((completedQuizCount / totalQuizCount) * 100)
        : 0;

    const averageScore =
      courseAttempts.length > 0
        ? roundToOneDecimal(
            courseAttempts.reduce((sum, attemptItem) => sum + attemptItem.percentage, 0) /
              courseAttempts.length
          )
        : null;

    return {
      _id: courseItem._id,
      title: courseItem.title,
      description: courseItem.description,
      category: courseItem.category,
      thumbnail: courseItem.thumbnail || "",
      enrolledAt: record.enrolledAt,
      instructor: courseItem.instructorId
        ? {
            _id: courseItem.instructorId._id,
            name: courseItem.instructorId.name,
            email: courseItem.instructorId.email,
          }
        : null,
      materialCount: materialCountMap.get(courseKey) || 0,
      publishedQuizCount: totalQuizCount,
      completedQuizCount,
      pendingQuizCount: Math.max(0, totalQuizCount - completedQuizCount),
      progressPercentage,
      averageScore,
    };
  });

  return response.status(200).json({
    success: true,
    count: enrolledCourses.length,
    courses: enrolledCourses,
  });
});

const getStudentCourseDetail = wrapAsyncController(async (request, response) => {
  const { id: courseId } = request.params;
  assertValidObjectId(courseId, "courseId");

  const { courseDocument, enrollmentRecord } =
    await assertStudentEnrolledInPublishedCourse(request.user._id, courseId);

  const [courseDocuments, publishedQuizzes, attemptHistory] = await Promise.all([
    Document.find({ courseId: courseDocument._id })
      .select(
        "originalFileName mimeType extension sizeBytes processingStatus pageCount chunkCount createdAt"
      )
      .sort({ createdAt: -1 })
      .lean(),
    Quiz.find({ courseId: courseDocument._id, status: "published" })
      .select(
        "title topic difficulty questionType timeLimitMinutes totalMarks questions publishedAt"
      )
      .sort({ publishedAt: -1, createdAt: -1 })
      .lean(),
    QuizAttempt.find({
      studentId: request.user._id,
      courseId: courseDocument._id,
    })
      .select(
        "quizId totalMarks marksObtained percentage timeTakenSeconds isAutoSubmitted submittedAt"
      )
      .populate({ path: "quizId", select: "title topic difficulty" })
      .sort({ submittedAt: -1 })
      .lean(),
  ]);

  const { bestAttemptByQuizId, attemptCountByQuizId } =
    buildBestAttemptMap(attemptHistory);

  // Never include questions/answers in course detail listings.
  const sanitizedQuizzes = publishedQuizzes.map((quizItem) => {
    const quizKey = String(quizItem._id);
    const bestAttempt = bestAttemptByQuizId.get(quizKey) || null;
    const questionCount = Array.isArray(quizItem.questions)
      ? quizItem.questions.length
      : 0;

    return {
      _id: quizItem._id,
      title: quizItem.title,
      topic: quizItem.topic,
      difficulty: quizItem.difficulty,
      questionType: quizItem.questionType,
      timeLimitMinutes:
        quizItem.timeLimitMinutes === null
          ? null
          : Number(quizItem.timeLimitMinutes) || 15,
      totalMarks: quizItem.totalMarks,
      questionCount,
      publishedAt: quizItem.publishedAt,
      attemptCount: attemptCountByQuizId.get(quizKey) || 0,
      bestScorePercentage: bestAttempt ? bestAttempt.percentage : null,
      bestMarksObtained: bestAttempt ? bestAttempt.marksObtained : null,
      bestAttemptId: bestAttempt ? bestAttempt._id : null,
    };
  });

  const completedQuizCount = sanitizedQuizzes.filter(
    (quizItem) => quizItem.attemptCount > 0
  ).length;
  const progressPercentage =
    sanitizedQuizzes.length > 0
      ? Math.round((completedQuizCount / sanitizedQuizzes.length) * 100)
      : 0;

  return response.status(200).json({
    success: true,
    course: {
      _id: courseDocument._id,
      title: courseDocument.title,
      description: courseDocument.description,
      category: courseDocument.category,
      thumbnail: courseDocument.thumbnail || "",
      instructor: courseDocument.instructorId
        ? {
            _id: courseDocument.instructorId._id,
            name: courseDocument.instructorId.name,
            email: courseDocument.instructorId.email,
          }
        : null,
      enrolledAt: enrollmentRecord.enrolledAt,
      progressPercentage,
      completedQuizCount,
      publishedQuizCount: sanitizedQuizzes.length,
    },
    materials: courseDocuments,
    quizzes: sanitizedQuizzes,
    attempts: attemptHistory.map((attemptItem) => ({
      _id: attemptItem._id,
      quizId: attemptItem.quizId?._id || attemptItem.quizId,
      quizTitle: attemptItem.quizId?.title || "Quiz",
      quizTopic: attemptItem.quizId?.topic || "",
      totalMarks: attemptItem.totalMarks,
      marksObtained: attemptItem.marksObtained,
      percentage: attemptItem.percentage,
      timeTakenSeconds: Number(attemptItem.timeTakenSeconds) || 0,
      isAutoSubmitted: Boolean(attemptItem.isAutoSubmitted),
      submittedAt: attemptItem.submittedAt,
    })),
  });
});

const getStudentQuizForAttempt = wrapAsyncController(async (request, response) => {
  const { id: quizId } = request.params;
  assertValidObjectId(quizId, "quizId");

  const quizDocument = await Quiz.findById(quizId)
    .populate({ path: "courseId", select: "title category status" })
    .lean();

  if (!quizDocument) {
    throw new ApiError(404, "Quiz not found.", "QUIZ_NOT_FOUND");
  }

  // Strictly block draft or approved-but-unpublished quizzes from student access.
  if (quizDocument.status !== "published") {
    throw new ApiError(
      403,
      "This quiz has not been published to students yet.",
      "FORBIDDEN_UNPUBLISHED_QUIZ"
    );
  }

  const courseId = quizDocument.courseId?._id || quizDocument.courseId;
  await assertStudentEnrolledInPublishedCourse(request.user._id, courseId);

  return response.status(200).json({
    success: true,
    quiz: stripAnswerKeyForStudentView(quizDocument),
  });
});

const submitQuizAttempt = wrapAsyncController(async (request, response) => {
  const { id: quizId } = request.params;
  assertValidObjectId(quizId, "quizId");

  const validatedSubmission = parseWithSchema(submitQuizAttemptSchema, request.body);

  const quizDocument = await Quiz.findById(quizId).lean();
  if (!quizDocument) {
    throw new ApiError(404, "Quiz not found.", "QUIZ_NOT_FOUND");
  }

  if (quizDocument.status !== "published") {
    throw new ApiError(
      403,
      "You can only submit attempts for published quizzes.",
      "FORBIDDEN_UNPUBLISHED_QUIZ"
    );
  }

  const { courseDocument } = await assertStudentEnrolledInPublishedCourse(
    request.user._id,
    quizDocument.courseId
  );

  const recordedAttempt = await calculateAndRecordQuizAttempt({
    studentId: request.user._id,
    quizDocument,
    studentSubmittedAnswers: validatedSubmission.answers,
    timeTakenSeconds: validatedSubmission.timeTakenSeconds,
    isAutoSubmitted: validatedSubmission.isAutoSubmitted,
  });

  return response.status(201).json({
    success: true,
    message: recordedAttempt.isAutoSubmitted
      ? "Time expired — your quiz was automatically submitted and graded."
      : "Quiz submitted and graded successfully.",
    attempt: {
      _id: recordedAttempt._id,
      quizId: recordedAttempt.quizId,
      quizTitle: quizDocument.title,
      quizTopic: quizDocument.topic,
      courseId: courseDocument._id,
      courseTitle: courseDocument.title,
      totalMarks: recordedAttempt.totalMarks,
      marksObtained: recordedAttempt.marksObtained,
      percentage: recordedAttempt.percentage,
      timeTakenSeconds: Number(recordedAttempt.timeTakenSeconds) || 0,
      isAutoSubmitted: Boolean(recordedAttempt.isAutoSubmitted),
      submittedAt: recordedAttempt.submittedAt,
      answers: recordedAttempt.answers,
    },
  });
});

const listStudentAttempts = wrapAsyncController(async (request, response) => {
  const attemptDocuments = await QuizAttempt.find({ studentId: request.user._id })
    .populate({ path: "quizId", select: "title topic difficulty totalMarks" })
    .populate({ path: "courseId", select: "title category" })
    .sort({ submittedAt: -1 })
    .lean();

  const formattedAttempts = attemptDocuments.map((attemptItem) => ({
    _id: attemptItem._id,
    quizId: attemptItem.quizId?._id || attemptItem.quizId,
    quizTitle: attemptItem.quizId?.title || "Quiz",
    quizTopic: attemptItem.quizId?.topic || "",
    difficulty: attemptItem.quizId?.difficulty || "medium",
    courseId: attemptItem.courseId?._id || attemptItem.courseId,
    courseTitle: attemptItem.courseId?.title || "Course",
    courseCategory: attemptItem.courseId?.category || "",
    totalMarks: attemptItem.totalMarks,
    marksObtained: attemptItem.marksObtained,
    percentage: attemptItem.percentage,
    timeTakenSeconds: Number(attemptItem.timeTakenSeconds) || 0,
    isAutoSubmitted: Boolean(attemptItem.isAutoSubmitted),
    submittedAt: attemptItem.submittedAt,
  }));

  return response.status(200).json({
    success: true,
    count: formattedAttempts.length,
    attempts: formattedAttempts,
  });
});

const getStudentAttemptById = wrapAsyncController(async (request, response) => {
  const { attemptId } = request.params;
  assertValidObjectId(attemptId, "attemptId");

  const attemptDocument = await QuizAttempt.findById(attemptId)
    .populate({ path: "quizId", select: "title topic difficulty" })
    .populate({ path: "courseId", select: "title category" })
    .lean();

  if (!attemptDocument) {
    throw new ApiError(404, "Quiz attempt not found.", "ATTEMPT_NOT_FOUND");
  }

  // Strictly block students from viewing another student's graded attempt.
  if (String(attemptDocument.studentId) !== String(request.user._id)) {
    throw new ApiError(
      403,
      "You do not have permission to view this quiz attempt.",
      "FORBIDDEN_ATTEMPT_ACCESS"
    );
  }

  return response.status(200).json({
    success: true,
    attempt: {
      _id: attemptDocument._id,
      quizId: attemptDocument.quizId?._id || attemptDocument.quizId,
      quizTitle: attemptDocument.quizId?.title || "Quiz",
      quizTopic: attemptDocument.quizId?.topic || "",
      courseId: attemptDocument.courseId?._id || attemptDocument.courseId,
      courseTitle: attemptDocument.courseId?.title || "Course",
      totalMarks: attemptDocument.totalMarks,
      marksObtained: attemptDocument.marksObtained,
      percentage: attemptDocument.percentage,
      timeTakenSeconds: Number(attemptDocument.timeTakenSeconds) || 0,
      isAutoSubmitted: Boolean(attemptDocument.isAutoSubmitted),
      submittedAt: attemptDocument.submittedAt,
      answers: attemptDocument.answers,
    },
  });
});

const getStudentProgress = wrapAsyncController(async (request, response) => {
  const enrollmentRecords = await Enrollment.find({ studentId: request.user._id })
    .populate({
      path: "courseId",
      select: "title category status instructorId",
      populate: { path: "instructorId", select: "name" },
    })
    .sort({ enrolledAt: -1 })
    .lean();

  const publishedEnrollments = enrollmentRecords.filter(
    (record) => record.courseId && record.courseId.status === "published"
  );
  const enrolledCourseIds = publishedEnrollments.map((record) => record.courseId._id);

  const [publishedQuizzes, studentAttempts] = enrolledCourseIds.length
    ? await Promise.all([
        Quiz.find({
          courseId: { $in: enrolledCourseIds },
          status: "published",
        })
          .select(
            "_id courseId title topic difficulty timeLimitMinutes totalMarks questions publishedAt"
          )
          .populate({ path: "courseId", select: "title category" })
          .sort({ publishedAt: -1 })
          .lean(),
        QuizAttempt.find({ studentId: request.user._id })
          .populate({ path: "quizId", select: "title topic" })
          .populate({ path: "courseId", select: "title category" })
          .sort({ submittedAt: -1 })
          .lean(),
      ])
    : [[], []];

  const attemptedQuizIdSet = new Set(
    studentAttempts.map((attemptItem) =>
      String(attemptItem.quizId?._id || attemptItem.quizId)
    )
  );

  const pendingQuizzes = publishedQuizzes
    .filter((quizItem) => !attemptedQuizIdSet.has(String(quizItem._id)))
    .slice(0, 6)
    .map((quizItem) => ({
      _id: quizItem._id,
      title: quizItem.title,
      topic: quizItem.topic,
      difficulty: quizItem.difficulty,
      timeLimitMinutes:
        quizItem.timeLimitMinutes === null
          ? null
          : Number(quizItem.timeLimitMinutes) || 15,
      totalMarks: quizItem.totalMarks,
      questionCount: Array.isArray(quizItem.questions)
        ? quizItem.questions.length
        : 0,
      courseId: quizItem.courseId?._id || quizItem.courseId,
      courseTitle: quizItem.courseId?.title || "Course",
      courseCategory: quizItem.courseId?.category || "",
    }));

  const courseProgress = publishedEnrollments.map((record) => {
    const courseItem = record.courseId;
    const courseKey = String(courseItem._id);
    const courseQuizIds = publishedQuizzes
      .filter((quizItem) => String(quizItem.courseId?._id || quizItem.courseId) === courseKey)
      .map((quizItem) => String(quizItem._id));

    const completedCount = courseQuizIds.filter((quizId) =>
      attemptedQuizIdSet.has(quizId)
    ).length;
    const progressPercentage =
      courseQuizIds.length > 0
        ? Math.round((completedCount / courseQuizIds.length) * 100)
        : 0;

    return {
      courseId: courseItem._id,
      title: courseItem.title,
      category: courseItem.category,
      instructorName: courseItem.instructorId?.name || "Instructor",
      completedQuizzes: completedCount,
      totalQuizzes: courseQuizIds.length,
      progressPercentage,
    };
  });

  const averageScore =
    studentAttempts.length > 0
      ? roundToOneDecimal(
          studentAttempts.reduce((sum, attemptItem) => sum + attemptItem.percentage, 0) /
            studentAttempts.length
        )
      : 0;

  const scoreTrend = [...studentAttempts]
    .slice(0, 10)
    .reverse()
    .map((attemptItem, index) => ({
      label: `#${index + 1}`,
      quizTitle: attemptItem.quizId?.title || "Quiz",
      score: attemptItem.percentage,
      date: attemptItem.submittedAt,
    }));

  const recentActivity = studentAttempts.slice(0, 6).map((attemptItem) => ({
    _id: attemptItem._id,
    type: "quiz_attempt",
    title: attemptItem.quizId?.title || "Quiz Attempt",
    subtitle: attemptItem.courseId?.title || "Course",
    score: attemptItem.percentage,
    marksObtained: attemptItem.marksObtained,
    totalMarks: attemptItem.totalMarks,
    timestamp: attemptItem.submittedAt,
  }));

  return response.status(200).json({
    success: true,
    summary: {
      enrolledCoursesCount: publishedEnrollments.length,
      quizzesAttemptedCount: studentAttempts.length,
      pendingQuizzesCount: publishedQuizzes.filter(
        (quizItem) => !attemptedQuizIdSet.has(String(quizItem._id))
      ).length,
      averageScore,
    },
    courseProgress,
    pendingQuizzes,
    scoreTrend,
    recentActivity,
  });
});

const getInstructorAnalytics = wrapAsyncController(async (request, response) => {
  const instructorCourses = await Course.find({ instructorId: request.user._id })
    .select("title category status createdAt updatedAt")
    .sort({ createdAt: -1 })
    .lean();

  const courseIds = instructorCourses.map((courseItem) => courseItem._id);
  const publishedCoursesCount = instructorCourses.filter(
    (courseItem) => courseItem.status === "published"
  ).length;
  const draftCoursesCount = instructorCourses.length - publishedCoursesCount;

  const [instructorQuizzes, courseEnrollments, courseAttempts, courseDocuments] =
    courseIds.length
      ? await Promise.all([
          Quiz.find({ instructorId: request.user._id })
            .select("title courseId status totalMarks questions updatedAt publishedAt")
            .populate({ path: "courseId", select: "title" })
            .sort({ updatedAt: -1 })
            .lean(),
          Enrollment.find({ courseId: { $in: courseIds } })
            .select("studentId courseId enrolledAt")
            .populate({ path: "studentId", select: "name" })
            .populate({ path: "courseId", select: "title" })
            .sort({ enrolledAt: -1 })
            .lean(),
          QuizAttempt.find({ courseId: { $in: courseIds } })
            .select("quizId courseId studentId percentage marksObtained totalMarks submittedAt")
            .populate({ path: "studentId", select: "name" })
            .populate({ path: "quizId", select: "title" })
            .sort({ submittedAt: -1 })
            .lean(),
          Document.find({ courseId: { $in: courseIds } })
            .select("courseId processingStatus originalFileName updatedAt")
            .lean(),
        ])
      : [[], [], [], []];

  const uniqueStudentIds = new Set(
    courseEnrollments.map((enrollmentItem) =>
      String(enrollmentItem.studentId?._id || enrollmentItem.studentId)
    )
  );

  const publishedQuizzesCount = instructorQuizzes.filter(
    (quizItem) => quizItem.status === "published"
  ).length;
  const pendingReviewQuizzesCount = instructorQuizzes.filter(
    (quizItem) => quizItem.status === "draft"
  ).length;

  const overallAverageScore =
    courseAttempts.length > 0
      ? roundToOneDecimal(
          courseAttempts.reduce((sum, attemptItem) => sum + attemptItem.percentage, 0) /
            courseAttempts.length
        )
      : 0;

  const courseEnrollmentChart = instructorCourses.map((courseItem) => {
    const courseKey = String(courseItem._id);
    const enrollmentCount = courseEnrollments.filter(
      (enrollmentItem) =>
        String(enrollmentItem.courseId?._id || enrollmentItem.courseId) === courseKey
    ).length;
    const quizCount = instructorQuizzes.filter(
      (quizItem) =>
        String(quizItem.courseId?._id || quizItem.courseId) === courseKey
    ).length;
    const materialCount = courseDocuments.filter(
      (docItem) => String(docItem.courseId) === courseKey
    ).length;

    return {
      courseId: courseItem._id,
      name:
        courseItem.title.length > 22
          ? `${courseItem.title.slice(0, 20)}…`
          : courseItem.title,
      fullTitle: courseItem.title,
      status: courseItem.status,
      enrollments: enrollmentCount,
      quizzes: quizCount,
      materials: materialCount,
    };
  });

  const quizPerformanceChart = instructorQuizzes
    .filter((quizItem) => quizItem.status === "published")
    .map((quizItem) => {
      const quizKey = String(quizItem._id);
      const matchingAttempts = courseAttempts.filter(
        (attemptItem) =>
          String(attemptItem.quizId?._id || attemptItem.quizId) === quizKey
      );
      const averageScore =
        matchingAttempts.length > 0
          ? roundToOneDecimal(
              matchingAttempts.reduce((sum, attempt) => sum + attempt.percentage, 0) /
                matchingAttempts.length
            )
          : 0;

      return {
        quizId: quizItem._id,
        name:
          quizItem.title.length > 22
            ? `${quizItem.title.slice(0, 20)}…`
            : quizItem.title,
        fullTitle: quizItem.title,
        attempts: matchingAttempts.length,
        averageScore,
      };
    });

  const recentActivityItems = [
    ...courseAttempts.slice(0, 5).map((attemptItem) => ({
      id: `attempt-${attemptItem._id}`,
      type: "attempt",
      title: `${attemptItem.studentId?.name || "Student"} completed ${
        attemptItem.quizId?.title || "a quiz"
      }`,
      subtitle: `Scored ${attemptItem.percentage}% (${attemptItem.marksObtained}/${attemptItem.totalMarks})`,
      timestamp: attemptItem.submittedAt,
    })),
    ...courseEnrollments.slice(0, 5).map((enrollmentItem) => ({
      id: `enroll-${enrollmentItem._id}`,
      type: "enrollment",
      title: `${enrollmentItem.studentId?.name || "Student"} enrolled`,
      subtitle: enrollmentItem.courseId?.title || "Course",
      timestamp: enrollmentItem.enrolledAt,
    })),
    ...instructorQuizzes.slice(0, 4).map((quizItem) => ({
      id: `quiz-${quizItem._id}`,
      type: "quiz",
      title: `Quiz "${quizItem.title}" (${quizItem.status})`,
      subtitle: quizItem.courseId?.title || "Course",
      timestamp: quizItem.publishedAt || quizItem.updatedAt,
    })),
  ]
    .sort((itemA, itemB) => new Date(itemB.timestamp) - new Date(itemA.timestamp))
    .slice(0, 8);

  return response.status(200).json({
    success: true,
    summary: {
      totalCourses: instructorCourses.length,
      publishedCourses: publishedCoursesCount,
      draftCourses: draftCoursesCount,
      totalStudentsEnrolled: uniqueStudentIds.size,
      totalEnrollments: courseEnrollments.length,
      totalQuizzes: instructorQuizzes.length,
      publishedQuizzes: publishedQuizzesCount,
      pendingReviewQuizzes: pendingReviewQuizzesCount,
      totalAttempts: courseAttempts.length,
      averageQuizScore: overallAverageScore,
    },
    courseEnrollmentChart,
    quizPerformanceChart,
    recentActivity: recentActivityItems,
  });
});

module.exports = {
  stripAnswerKeyForStudentView,
  calculateAndRecordQuizAttempt,
  getStudentCatalog,
  enrollInCourse,
  getStudentEnrolledCourses,
  getStudentCourseDetail,
  getStudentQuizForAttempt,
  submitQuizAttempt,
  listStudentAttempts,
  getStudentAttemptById,
  getStudentProgress,
  getInstructorAnalytics,
};

