/**
 * @AUTHOR: Garima Mittal
 * @FILE: InstructorCoursesPage.jsx
 * @RESPONSIBILITY: Lists instructor-owned courses with search, status filtering, create/edit modal, publish toggle, and delete confirmation.
 * @DEPENDENCIES: react, react-router-dom, lucide-react, DashboardLayout, CourseFormModal, ConfirmModal, ToastBanner, courseService, formatters, mediaAssets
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
import { SafeImage, getCourseCoverUrl, getInitials } from "../../utils/mediaAssets";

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
          <h2 className="font-headline text-headline-lg text-light-on-surface">
            My Courses
          </h2>
          <p className="mt-0.5 font-body text-body-md text-light-on-surface-variant">
            Create courses, upload private study materials, and control student
            visibility.
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenCreateModal}
          className="inline-flex items-center justify-center gap-2 rounded-md border border-light-primary bg-light-primary px-gutter-md py-gutter-sm font-label text-label-md text-light-on-primary transition-colors duration-state-change hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          New Course
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="mb-6 flex flex-col gap-3 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-md sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-light-outline" />
          <input
            type="text"
            value={searchQuery}
            onChange={(changeEvent) => setSearchQuery(changeEvent.target.value)}
            placeholder="Search courses by title or category..."
            className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-low py-2 pl-9 pr-3 font-body text-body-md text-light-on-surface outline-none transition-colors focus:border-light-primary focus:bg-light-surface-container-lowest focus:ring-1 focus:ring-light-primary"
          />
        </div>

        <div className="flex items-center gap-1.5 rounded-md border border-light-outline-variant bg-light-surface-container p-1">
          {[
            { value: "all", label: "All" },
            { value: "published", label: "Published" },
            { value: "draft", label: "Drafts" },
          ].map((filterTab) => (
            <button
              key={filterTab.value}
              type="button"
              onClick={() => setStatusFilter(filterTab.value)}
              className={`rounded px-3 py-1 font-label text-label-md transition-colors duration-state-change ${
                statusFilter === filterTab.value
                  ? "bg-light-surface-container-lowest text-light-primary shadow-card"
                  : "text-light-on-surface-variant hover:text-light-on-surface"
              }`}
            >
              {filterTab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Course Grid */}
      {isLoadingCourses ? (
        <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((skeletonKey) => (
            <div
              key={skeletonKey}
              className="overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest"
            >
              <div className="aspect-video w-full animate-pulse bg-light-surface-container" />
              <div className="p-gutter-md">
                <div className="h-5 w-3/4 animate-pulse rounded bg-light-surface-container" />
                <div className="mt-2 h-4 w-full animate-pulse rounded bg-light-surface-container-low" />
                <div className="mt-2 h-4 w-2/3 animate-pulse rounded bg-light-surface-container-low" />
              </div>
            </div>
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-light-outline-variant bg-light-surface-container-lowest px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-light-primary-container text-light-primary">
            <BookOpen className="h-6 w-6" />
          </div>
          <h3 className="mt-4 font-headline text-headline-sm text-light-on-surface">
            No courses found
          </h3>
          <p className="mt-1 max-w-sm font-body text-body-md text-light-on-surface-variant">
            {searchQuery || statusFilter !== "all"
              ? "Try adjusting your search or status filter."
              : "Create your first course to begin uploading study materials for AI quiz generation."}
          </p>
          {!searchQuery && statusFilter === "all" && (
            <button
              type="button"
              onClick={handleOpenCreateModal}
              className="mt-5 inline-flex items-center gap-2 rounded-md bg-light-primary px-gutter-md py-gutter-sm font-label text-label-md text-light-on-primary transition-colors hover:bg-brand-700"
            >
              <Plus className="h-4 w-4" />
              Create First Course
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-gutter-md md:grid-cols-2 xl:grid-cols-3">
          {courses.map((courseItem) => {
            const isPublished = courseItem.status === "published";
            const coverUrl = getCourseCoverUrl(courseItem);
            return (
              <article
                key={courseItem._id}
                className="group flex flex-col justify-between overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest transition-shadow duration-state-change hover:shadow-md"
              >
                <div>
                  {/* 16:9 Real Photographic Course Cover */}
                  <Link
                    to={`/instructor/courses/${courseItem._id}`}
                    className="relative block aspect-video w-full overflow-hidden bg-slate-900"
                  >
                    <SafeImage
                      src={coverUrl}
                      alt={`${courseItem.title} cover`}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      fallbackText={getInitials(courseItem.title)}
                      fallbackClassName="h-full w-full text-2xl"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/10 to-transparent" />
                    <div className="absolute left-3 right-3 top-3 flex items-center justify-between gap-2">
                      <span className="inline-flex max-w-[65%] items-center truncate rounded-full border border-white/25 bg-slate-950/60 px-2.5 py-0.5 font-label text-[11px] text-white backdrop-blur-sm">
                        {courseItem.category}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 font-label text-[11px] backdrop-blur-sm ${
                          isPublished
                            ? "bg-emerald-500/90 text-white"
                            : "bg-amber-400/95 text-slate-950"
                        }`}
                      >
                        {isPublished ? "Published" : "Draft"}
                      </span>
                    </div>
                  </Link>

                  <div className="p-gutter-lg pb-gutter-md">
                    <Link
                      to={`/instructor/courses/${courseItem._id}`}
                      className="block font-headline text-headline-sm text-light-on-surface transition-colors hover:text-light-primary"
                    >
                      {courseItem.title}
                    </Link>
                    <p className="mt-1.5 line-clamp-2 font-body text-body-md text-light-on-surface-variant">
                      {courseItem.description}
                    </p>

                    <div className="mt-4 flex items-center gap-4 font-mono text-mono-sm text-light-on-surface-variant">
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <FileText className="h-3.5 w-3.5 text-light-primary" />
                        {courseItem.documentCount || 0} docs
                      </span>
                      <span className="inline-flex items-center gap-1.5 tabular-nums">
                        <Users className="h-3.5 w-3.5 text-light-secondary" />
                        {courseItem.enrollmentCount || 0} students
                      </span>
                      <span className="ml-auto text-[11px] text-light-outline">
                        {formatShortDate(courseItem.createdAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-light-outline-variant bg-light-surface-container-low/60 px-gutter-lg py-gutter-sm">
                  <Link
                    to={`/instructor/courses/${courseItem._id}`}
                    className="inline-flex items-center gap-1.5 font-label text-label-md text-light-primary transition-colors hover:text-brand-700"
                  >
                    Manage Materials
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleTogglePublish(courseItem)}
                      title={isPublished ? "Move to Draft" : "Publish Course"}
                      className="rounded-md p-1.5 text-light-on-surface-variant transition-colors hover:bg-light-surface-container hover:text-light-primary"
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
                      className="rounded-md p-1.5 text-light-on-surface-variant transition-colors hover:bg-light-surface-container hover:text-light-on-surface"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoursePendingDeletion(courseItem)}
                      title="Delete Course"
                      className="rounded-md p-1.5 text-light-on-surface-variant transition-colors hover:bg-light-error-container hover:text-light-error"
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
