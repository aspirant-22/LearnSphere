/**
 * @AUTHOR: Garima Mittal
 * @FILE: CourseFormModal.jsx
 * @RESPONSIBILITY: Provides a validated Create/Edit Course modal form powered by React Hook Form and Zod.
 * @DEPENDENCIES: react, react-hook-form, @hookform/resolvers/zod, zod, lucide-react
 */

import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { X, Loader2, BookOpen } from "lucide-react";

const courseFormSchema = z.object({
  title: z
    .string()
    .trim()
    .min(3, "Title must be at least 3 characters.")
    .max(160, "Title must not exceed 160 characters."),
  category: z
    .string()
    .trim()
    .min(2, "Category must be at least 2 characters.")
    .max(80, "Category must not exceed 80 characters."),
  description: z
    .string()
    .trim()
    .min(10, "Description must be at least 10 characters.")
    .max(2000, "Description must not exceed 2000 characters."),
  thumbnail: z
    .string()
    .trim()
    .refine(
      (thumbnailValue) =>
        thumbnailValue === "" ||
        thumbnailValue.startsWith("https://") ||
        thumbnailValue.startsWith("http://"),
      "Enter a valid http:// or https:// image URL, or leave blank."
    )
    .optional(),
});

const SUGGESTED_CATEGORIES = [
  "Computer Science",
  "Operating Systems",
  "Database Systems",
  "Computer Networks",
  "Artificial Intelligence",
  "Software Engineering",
  "Data Structures",
];

export default function CourseFormModal({
  isOpen,
  initialCourse = null,
  isSubmitting = false,
  serverError = "",
  onSubmit,
  onClose,
}) {
  const isEditing = Boolean(initialCourse?._id);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(courseFormSchema),
    defaultValues: {
      title: "",
      category: "",
      description: "",
      thumbnail: "",
    },
  });

  useEffect(() => {
    if (isOpen) {
      reset({
        title: initialCourse?.title || "",
        category: initialCourse?.category || "",
        description: initialCourse?.description || "",
        thumbnail: initialCourse?.thumbnail || "",
      });
    }
  }, [isOpen, initialCourse, reset]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="course-form-modal-title"
    >
      <div className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <BookOpen className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="course-form-modal-title"
                className="text-lg font-semibold tracking-tight text-slate-900"
              >
                {isEditing ? "Edit Course" : "Create New Course"}
              </h2>
              <p className="text-xs text-slate-500">
                {isEditing
                  ? "Update course details. Changes save immediately."
                  : "New courses start in Draft mode until you publish them."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 disabled:opacity-50"
            aria-label="Close course modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-5 space-y-4">
          {serverError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {serverError}
            </div>
          )}

          <div>
            <label
              htmlFor="course-title-input"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Course Title
            </label>
            <input
              id="course-title-input"
              type="text"
              placeholder="e.g., Operating Systems Fundamentals"
              {...register("title")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
            />
            {errors.title && (
              <p className="mt-1 text-xs text-red-600">{errors.title.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="course-category-input"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Category
            </label>
            <input
              id="course-category-input"
              type="text"
              list="learnsphere-course-categories"
              placeholder="e.g., Computer Science"
              {...register("category")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
            />
            <datalist id="learnsphere-course-categories">
              {SUGGESTED_CATEGORIES.map((categoryOption) => (
                <option key={categoryOption} value={categoryOption} />
              ))}
            </datalist>
            {errors.category && (
              <p className="mt-1 text-xs text-red-600">{errors.category.message}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="course-description-input"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Description
            </label>
            <textarea
              id="course-description-input"
              rows={4}
              placeholder="Outline key learning objectives, core topics, and what students will master..."
              {...register("description")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
            />
            {errors.description && (
              <p className="mt-1 text-xs text-red-600">
                {errors.description.message}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="course-thumbnail-input"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Cover Image URL{" "}
              <span className="font-normal text-slate-400">(Optional)</span>
            </label>
            <input
              id="course-thumbnail-input"
              type="url"
              placeholder="https://images.unsplash.com/..."
              {...register("thumbnail")}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-brand-600 focus:ring-2 focus:ring-brand-100"
            />
            {errors.thumbnail && (
              <p className="mt-1 text-xs text-red-600">{errors.thumbnail.message}</p>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700 disabled:opacity-60"
            >
              {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {isEditing ? "Save Changes" : "Create Course"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
