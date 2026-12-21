/**
 * @AUTHOR: Garima Mittal
 * @FILE: courseValidationSchema.js
 * @RESPONSIBILITY: Defines Zod validation schemas for creating, updating, and toggling publication status of courses.
 * @DEPENDENCIES: zod
 */

const { z } = require("zod");

const createCourseSchema = z.object({
  title: z
    .string({ required_error: "Course title is required." })
    .trim()
    .min(3, "Course title must be at least 3 characters.")
    .max(160, "Course title must not exceed 160 characters."),
  description: z
    .string({ required_error: "Course description is required." })
    .trim()
    .min(10, "Course description must be at least 10 characters.")
    .max(2000, "Course description must not exceed 2000 characters."),
  category: z
    .string({ required_error: "Course category is required." })
    .trim()
    .min(2, "Course category must be at least 2 characters.")
    .max(80, "Course category must not exceed 80 characters."),
  thumbnail: z
    .string()
    .trim()
    .refine(
      (thumbnailValue) =>
        thumbnailValue === "" ||
        thumbnailValue.startsWith("https://") ||
        thumbnailValue.startsWith("http://"),
      "Thumbnail must be a valid HTTP or HTTPS URL."
    )
    .optional()
    .default(""),
});

const updateCourseSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(3, "Course title must be at least 3 characters.")
      .max(160, "Course title must not exceed 160 characters.")
      .optional(),
    description: z
      .string()
      .trim()
      .min(10, "Course description must be at least 10 characters.")
      .max(2000, "Course description must not exceed 2000 characters.")
      .optional(),
    category: z
      .string()
      .trim()
      .min(2, "Course category must be at least 2 characters.")
      .max(80, "Course category must not exceed 80 characters.")
      .optional(),
    thumbnail: z
      .string()
      .trim()
      .refine(
        (thumbnailValue) =>
          thumbnailValue === "" ||
          thumbnailValue.startsWith("https://") ||
          thumbnailValue.startsWith("http://"),
        "Thumbnail must be a valid HTTP or HTTPS URL."
      )
      .optional(),
    status: z.enum(["draft", "published"]).optional(),
  })
  .refine(
    (payload) => Object.keys(payload).length > 0,
    "At least one field must be provided to update the course."
  );

const togglePublishCourseSchema = z.object({
  status: z.enum(["draft", "published"]).optional(),
});

module.exports = {
  createCourseSchema,
  updateCourseSchema,
  togglePublishCourseSchema,
};
