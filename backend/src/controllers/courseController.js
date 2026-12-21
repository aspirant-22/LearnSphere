/**
 * @AUTHOR: Garima Mittal
 * @FILE: courseController.js
 * @RESPONSIBILITY: Handles instructor course CRUD, publish toggles, role-scoped listings, and cascading course deletion.
 * @DEPENDENCIES: mongoose, Course, Document, Enrollment, courseValidationSchema, courseOwnershipMiddleware, privateStorageService, apiError, asyncHandler
 */

const mongoose = require("mongoose");
const Course = require("../models/courseModel");
const Document = require("../models/documentModel");
const Enrollment = require("../models/enrollmentModel");
const {
  createCourseSchema,
  updateCourseSchema,
  togglePublishCourseSchema,
} = require("../validators/courseValidationSchema");
const { isInstructorCourseOwner } = require("../middleware/courseOwnershipMiddleware");
const { deletePrivateFileIfExists } = require("../services/privateStorageService");
const ApiError = require("../utils/apiError");
const wrapAsyncController = require("../utils/asyncHandler");

async function deleteCollectionRecordsByFilter(collectionName, filter) {
  const registeredModel = Object.values(mongoose.models).find(
    (model) => model.collection && model.collection.name === collectionName
  );
  if (registeredModel) {
    const deleteResult = await registeredModel.deleteMany(filter);
    return deleteResult.deletedCount || 0;
  }

  if (mongoose.connection?.db) {
    const existingCollections = await mongoose.connection.db
      .listCollections({ name: collectionName })
      .toArray();
    if (existingCollections.length > 0) {
      const deleteResult = await mongoose.connection.db
        .collection(collectionName)
        .deleteMany(filter);
      return deleteResult.deletedCount || 0;
    }
  }
  return 0;
}

const listCourses = wrapAsyncController(async (request, response) => {
  const { category, search, status, scope } = request.query;
  const queryFilter = {};

  if (request.user.role === "instructor" && scope !== "published") {
    queryFilter.instructorId = request.user._id;
    if (status === "draft" || status === "published") {
      queryFilter.status = status;
    }
  } else {
    // Students and public catalog queries may only ever see published courses.
    queryFilter.status = "published";
  }

  if (category && String(category).trim() !== "" && String(category).trim().toLowerCase() !== "all") {
    queryFilter.category = String(category).trim();
  }

  if (search && String(search).trim() !== "") {
    const escapedSearch = String(search)
      .trim()
      .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    queryFilter.$or = [
      { title: { $regex: escapedSearch, $options: "i" } },
      { description: { $regex: escapedSearch, $options: "i" } },
      { category: { $regex: escapedSearch, $options: "i" } },
    ];
  }

  const courses = await Course.find(queryFilter)
    .populate("instructorId", "name email")
    .sort({ createdAt: -1 })
    .lean();

  const courseIds = courses.map((courseItem) => courseItem._id);
  const [documentCountRows, enrollmentCountRows, studentEnrollments] = await Promise.all([
    courseIds.length > 0
      ? Document.aggregate([
          { $match: { courseId: { $in: courseIds } } },
          { $group: { _id: "$courseId", count: { $sum: 1 } } },
        ])
      : [],
    courseIds.length > 0
      ? Enrollment.aggregate([
          { $match: { courseId: { $in: courseIds } } },
          { $group: { _id: "$courseId", count: { $sum: 1 } } },
        ])
      : [],
    request.user.role === "student" && courseIds.length > 0
      ? Enrollment.find({
          studentId: request.user._id,
          courseId: { $in: courseIds },
        })
          .select("courseId")
          .lean()
      : [],
  ]);

  const documentCountsByCourse = new Map(
    documentCountRows.map((row) => [String(row._id), row.count])
  );
  const enrollmentCountsByCourse = new Map(
    enrollmentCountRows.map((row) => [String(row._id), row.count])
  );
  const enrolledCourseIdSet = new Set(
    studentEnrollments.map((enrollment) => String(enrollment.courseId))
  );

  const enrichedCourses = courses.map((courseItem) => {
    const courseIdKey = String(courseItem._id);
    return {
      ...courseItem,
      documentCount: documentCountsByCourse.get(courseIdKey) || 0,
      enrollmentCount: enrollmentCountsByCourse.get(courseIdKey) || 0,
      ...(request.user.role === "student"
        ? { isEnrolled: enrolledCourseIdSet.has(courseIdKey) }
        : {}),
    };
  });

  return response.status(200).json({
    success: true,
    courses: enrichedCourses,
  });
});

const createCourse = wrapAsyncController(async (request, response) => {
  const validatedPayload = createCourseSchema.parse(request.body);

  const createdCourse = await Course.create({
    ...validatedPayload,
    instructorId: request.user._id,
    status: "draft",
    updatedBy: request.user._id,
  });

  return response.status(201).json({
    success: true,
    message: "Course created as draft.",
    course: {
      ...createdCourse.toObject(),
      documentCount: 0,
      enrollmentCount: 0,
    },
  });
});

const getCourseById = wrapAsyncController(async (request, response) => {
  const courseDocument = await Course.findById(request.params.id)
    .populate("instructorId", "name email")
    .lean();

  if (!courseDocument) {
    throw new ApiError(404, "Course not found.", "COURSE_NOT_FOUND");
  }

  const courseOwnerId = courseDocument.instructorId?._id || courseDocument.instructorId;
  const isOwner = isInstructorCourseOwner(
    { instructorId: courseOwnerId },
    request.user
  );

  // Draft courses are strictly private to the owning instructor.
  if (courseDocument.status === "draft" && !isOwner) {
    throw new ApiError(
      403,
      "Draft courses are only accessible to their owning instructor.",
      "FORBIDDEN_DRAFT_COURSE"
    );
  }

  const [documentCount, enrollmentCount, studentEnrollment] = await Promise.all([
    Document.countDocuments({ courseId: courseDocument._id }),
    Enrollment.countDocuments({ courseId: courseDocument._id }),
    request.user.role === "student"
      ? Enrollment.exists({
          studentId: request.user._id,
          courseId: courseDocument._id,
        })
      : Promise.resolve(null),
  ]);

  return response.status(200).json({
    success: true,
    course: {
      ...courseDocument,
      documentCount,
      enrollmentCount,
      ...(request.user.role === "student"
        ? { isEnrolled: Boolean(studentEnrollment) }
        : {}),
    },
  });
});

const updateCourse = wrapAsyncController(async (request, response) => {
  const validatedUpdates = updateCourseSchema.parse(request.body);
  const courseDocument = request.course;

  Object.assign(courseDocument, validatedUpdates);
  courseDocument.updatedBy = request.user._id;
  await courseDocument.save();

  return response.status(200).json({
    success: true,
    message: "Course updated successfully.",
    course: courseDocument,
  });
});

const togglePublishCourse = wrapAsyncController(async (request, response) => {
  const parsedBody = togglePublishCourseSchema.parse(request.body || {});
  const courseDocument = request.course;

  const targetStatus =
    parsedBody.status ||
    (courseDocument.status === "published" ? "draft" : "published");

  courseDocument.status = targetStatus;
  courseDocument.updatedBy = request.user._id;
  await courseDocument.save();

  return response.status(200).json({
    success: true,
    message:
      targetStatus === "published"
        ? "Course published and now visible to students."
        : "Course moved back to draft.",
    course: courseDocument,
  });
});

const deleteCourse = wrapAsyncController(async (request, response) => {
  const courseDocument = request.course;
  const courseId = courseDocument._id;

  // Cascade cleanup: remove physical private files first, then associated database records.
  const courseDocuments = await Document.find({ courseId })
    .select("_id storedFileName")
    .lean();

  let deletedFilesCount = 0;
  for (const studyDocument of courseDocuments) {
    if (deletePrivateFileIfExists(studyDocument.storedFileName)) {
      deletedFilesCount += 1;
    }
  }

  const deletedChunksCount = await deleteCollectionRecordsByFilter(
    "documentchunks",
    { courseId }
  );
  const [deletedDocumentsResult, deletedEnrollmentsResult] = await Promise.all([
    Document.deleteMany({ courseId }),
    Enrollment.deleteMany({ courseId }),
  ]);

  await Course.deleteOne({ _id: courseId });

  return response.status(200).json({
    success: true,
    message: "Course and all associated materials were permanently deleted.",
    cleanupSummary: {
      deletedDocuments: deletedDocumentsResult.deletedCount || 0,
      deletedFiles: deletedFilesCount,
      deletedChunks: deletedChunksCount,
      deletedEnrollments: deletedEnrollmentsResult.deletedCount || 0,
    },
  });
});

module.exports = {
  listCourses,
  createCourse,
  getCourseById,
  updateCourse,
  togglePublishCourse,
  deleteCourse,
  deleteCollectionRecordsByFilter,
};
