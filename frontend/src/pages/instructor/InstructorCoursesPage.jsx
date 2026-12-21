/**
 * @AUTHOR: Garima Mittal
 * @FILE: InstructorCoursesPage.jsx
 * @RESPONSIBILITY: Lists instructor-owned courses with search, status filtering, create/edit modal, publish toggle, and delete confirmation.
 * @DEPENDENCIES: react, react-router-dom, lucide-react, DashboardLayout, CourseFormModal, ConfirmModal, ToastBanner, courseService, formatters
 */

import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Plus,
  Search,
  FileText,
  Users,
  Edit3,
  Trash2,
  Globe,
  EyeOff,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import CourseFormModal from "../../components/instructor/CourseFormModal";
import ConfirmModal from "../../components/common/ConfirmModal";
import ToastBanner from "../../components/common/ToastBanner";
import {
  fetchCourses,
  createNewCourse,
  updateExistingCourse,
  toggleCoursePublishStatus,
  deleteCourseById,
} from "../../services/courseService";
import { formatShortDate } from "../../utils/formatters";

const INSTRUCTOR_NAVIGATION_ITEMS = [
  { label: "Dashboard", to: "/instructor/dashboard", icon: LayoutDashboard },
  { label: "My Courses", to: "/instructor/courses", icon: BookOpen },
  { label: "AI Quiz Generator", to: "/instructor/ai-generator", icon: Sparkles },
];

export default function InstructorCoursesPage() {
  const [courses, setCourses] = useState([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [toastNotification, setToastNotification] = useState(null);

  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [isSavingCourse, setIsSavingCourse] = useState(false);
  const [courseModalError, setCourseModalError] = useState("");

  const [coursePendingDeletion, setCoursePendingDeletion] = useState(null);
  const [isDeletingCourse, setIsDeletingCourse] = useState(false);

  const loadInstructorCourses = useCallback(async () => {
    setIsLoadingCourses(true);
    try {
      const queryParams = {};
      if (searchQuery.trim()) {
        queryParams.search = searchQuery.trim();
      }
      if (statusFilter !== "all") {
        queryParams.status = statusFilter;
      }
      const fetchedCourses = await fetchCourses(queryParams);
      setCourses(fetchedCourses);
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message ||
          "Unable to load your courses right now.",
      });
    } finally {
      setIsLoadingCourses(false);
    }
  }, [searchQuery, statusFilter]);

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      loadInstructorCourses();
    }, 200);
    return () => clearTimeout(debounceTimer);
  }, [loadInstructorCourses]);

  const handleOpenCreateModal = () => {
    setEditingCourse(null);
    setCourseModalError("");
    setIsCourseModalOpen(true);
  };

  const handleOpenEditModal = (courseItem) => {
    setEditingCourse(courseItem);
    setCourseModalError("");
    setIsCourseModalOpen(true);
  };

  const handleSaveCourse = async (formPayload) => {
    setIsSavingCourse(true);
    setCourseModalError("");
    try {
      if (editingCourse?._id) {
        const updatedCourse = await updateExistingCourse(
          editingCourse._id,
          formPayload
        );
        setCourses((previousCourses) =>
          previousCourses.map((courseItem) =>
            courseItem._id === updatedCourse._id
              ? { ...courseItem, ...updatedCourse }
              : courseItem
          )
        );
        setToastNotification({
          type: "success",
          message: `Updated "${updatedCourse.title}".`,
        });
      } else {
        const createdCourse = await createNewCourse(formPayload);
        setCourses((previousCourses) => [createdCourse, ...previousCourses]);
        setToastNotification({
          type: "success",
          message: `Created "${createdCourse.title}" as a draft course.`,
        });
      }
      setIsCourseModalOpen(false);
    } catch (requestError) {
      setCourseModalError(
        requestError?.response?.data?.message ||
          "Failed to save course. Please check the entered fields."
      );
    } finally {
      setIsSavingCourse(false);
    }
  };

  const handleTogglePublish = async (courseItem) => {
    const targetStatus = courseItem.status === "published" ? "draft" : "published";
    try {
      const updatedCourse = await toggleCoursePublishStatus(
        courseItem._id,
        targetStatus
      );
      setCourses((previousCourses) =>
        previousCourses.map((item) =>
          item._id === updatedCourse._id
            ? { ...item, status: updatedCourse.status }
            : item
        )
      );
      setToastNotification({
        type: "success",
        message:
          targetStatus === "published"
            ? `"${courseItem.title}" is now published and visible to students.`
            : `"${courseItem.title}" was moved back to draft.`,
      });
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message ||
          "Could not update course publication status.",
      });
    }
  };

  const handleConfirmDeleteCourse = async () => {
    if (!coursePendingDeletion) {
      return;
    }
    setIsDeletingCourse(true);
    try {
      await deleteCourseById(coursePendingDeletion._id);
      setCourses((previousCourses) =>
        previousCourses.filter((item) => item._id !== coursePendingDeletion._id)
      );
      setToastNotification({
        type: "success",
        message: `Deleted "${coursePendingDeletion.title}" and all associated private files.`,
      });
      setCoursePendingDeletion(null);
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message ||
          "Failed to delete the selected course.",
      });
    } finally {
      setIsDeletingCourse(false);
    }
  };

  return (
    <DashboardLayout
      navigationItems={INSTRUCTOR_NAVIGATION_ITEMS}
      pageTitle="Course Management"
    >
      <ToastBanner
        toast={toastNotification}
        onDismiss={() => setToastNotification(null)}
      />

      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            My Courses
          </h2>
          <p className="mt-0.5 text-sm text-slate-600">
            Create courses, upload private study materials, and control student
            visibility.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          New Course
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-card sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(changeEvent) => setSearchQuery(changeEvent.target.value)}
            placeholder="Search courses by title or category..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none transition-colors focus:border-brand-600 focus:bg-white focus:ring-2 focus:ring-brand-100"
          />
        </div>

        <div className="flex items-center gap-2">
          {[
            { value: "all", label: "All" },
            { value: "published", label: "Published" },
            { value: "draft", label: "Drafts" },
          ].map((filterTab) => (
            <button
              key={filterTab.value}
              type="button"
              onClick={() => setStatusFilter(filterTab.value)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === filterTab.value
                  ? "bg-brand-600 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              {filterTab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Course Grid */}
      {isLoadingCourses ? (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((skeletonKey) => (
            <div
              key={skeletonKey}
              className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div className="h-4 w-24 rounded bg-slate-200" />
              <div className="mt-4 h-5 w-3/4 rounded bg-slate-200" />
              <div className="mt-2 h-4 w-full rounded bg-slate-100" />
              <div className="mt-2 h-4 w-2/3 rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <BookOpen className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-slate-900">
            No courses found
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-500">
            {searchQuery || statusFilter !== "all"
              ? "Try adjusting your search or status filter."
              : "Create your first course to begin uploading study materials for AI quiz generation."}
          </p>
          {!searchQuery && statusFilter === "all" && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" />
              Create First Course
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {courses.map((courseItem) => {
            const isPublished = courseItem.status === "published";
            return (
              <article
                key={courseItem._id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-card transition-shadow hover:shadow-md"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                      {courseItem.category}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        isPublished
                          ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                          : "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200"
                      }`}
                    >
                      {isPublished ? "Published" : "Draft"}
                    </span>
                  </div>

                  <Link
                    to={`/instructor/courses/${courseItem._id}`}
                    className="mt-3 block text-base font-semibold tracking-tight text-slate-900 transition-colors hover:text-brand-600"
                  >
                    {courseItem.title}
                  </Link>
                  <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
                    {courseItem.description}
                  </p>

                  <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <FileText className="h-3.5 w-3.5 text-brand-500" />
                      {courseItem.documentCount || 0} docs
                    </span>
                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                      <Users className="h-3.5 w-3.5 text-violet-500" />
                      {courseItem.enrollmentCount || 0} students
                    </span>
                    <span className="ml-auto text-[11px] text-slate-400">
                      {formatShortDate(courseItem.createdAt)}
                    </span>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-100 pt-3.5">
                  <Link
                    to={`/instructor/courses/${courseItem._id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 transition-colors hover:text-brand-700"
                  >
                    Manage Materials
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleTogglePublish(courseItem)}
                      title={isPublished ? "Move to Draft" : "Publish Course"}
                      className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-brand-600"
                    >
                      {isPublished ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Globe className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(courseItem)}
                      title="Edit Course"
                      className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoursePendingDeletion(courseItem)}
                      title="Delete Course"
                      className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <CourseFormModal
        isOpen={isCourseModalOpen}
        initialCourse={editingCourse}
        isSubmitting={isSavingCourse}
        serverError={courseModalError}
        onSubmit={handleSaveCourse}
        onClose={() => setIsCourseModalOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(coursePendingDeletion)}
        title="Delete Course Permanently?"
        description={`Deleting "${coursePendingDeletion?.title}" will permanently remove all uploaded private documents from disk, associated embeddings, and student enrollments. This action cannot be undone.`}
        confirmLabel="Delete Course"
        isProcessing={isDeletingCourse}
        onConfirm={handleConfirmDeleteCourse}
        onClose={() => setCoursePendingDeletion(null)}
      />
    </DashboardLayout>
  );
}
