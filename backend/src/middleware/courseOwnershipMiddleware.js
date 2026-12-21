/**
 * @AUTHOR: Garima Mittal
 * @FILE: courseOwnershipMiddleware.js
 * @RESPONSIBILITY: Verifies that a target course exists and is owned by the authenticated instructor before allowing mutations or private reads.
 * @DEPENDENCIES: Course, apiError, asyncHandler
 */

const Course = require("../models/courseModel");
const ApiError = require("../utils/apiError");
const wrapAsyncController = require("../utils/asyncHandler");

function isInstructorCourseOwner(courseDocument, userDocument) {
  if (!courseDocument || !userDocument) {
    return false;
  }
  return (
    userDocument.role === "instructor" &&
    String(courseDocument.instructorId) === String(userDocument._id)
  );
}

const verifyCourseOwnership = wrapAsyncController(async (request, _response, next) => {
  const courseId = request.params.courseId || request.params.id;
  const courseDocument = await Course.findById(courseId);

  if (!courseDocument) {
    throw new ApiError(404, "Course not found.", "COURSE_NOT_FOUND");
  }

  // Enforce strict ownership so instructors cannot view, modify, or delete another instructor's course.
  if (!isInstructorCourseOwner(courseDocument, request.user)) {
    throw new ApiError(
      403,
      "You do not have ownership permission for this course.",
      "FORBIDDEN_COURSE_OWNER"
    );
  }

  request.course = courseDocument;
  next();
});

module.exports = {
  isInstructorCourseOwner,
  verifyCourseOwnership,
};
