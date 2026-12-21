/**
 * @AUTHOR: Garima Mittal
 * @FILE: StudentCatalogPage.jsx
 * @RESPONSIBILITY: Provides a searchable, category-filterable catalog of published courses with one-click enrollment and navigation into enrolled workspaces.
 * @DEPENDENCIES: react, react-router-dom, lucide-react, DashboardLayout, ToastBanner, studentService, studentNavigation
 */

import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  BookOpen,
  FileText,
  ClipboardList,
  UserCheck,
  ArrowRight,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import ToastBanner from "../../components/common/ToastBanner";
import {
  fetchStudentCatalog,
  enrollStudentInCourse,
} from "../../services/studentService";
import { STUDENT_NAVIGATION_ITEMS } from "../../utils/studentNavigation";

export default function StudentCatalogPage() {
  const navigate = useNavigate();
  const [catalogCourses, setCatalogCourses] = useState([]);
  const [availableCategories, setAvailableCategories] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [enrollingCourseId, setEnrollingCourseId] = useState(null);
  const [toastState, setToastState] = useState(null);

  const loadCatalog = useCallback(async (searchValue, categoryValue) => {
    try {
      setIsLoading(true);
      const responseData = await fetchStudentCatalog({
        search: searchValue || undefined,
        category: categoryValue !== "all" ? categoryValue : undefined,
      });
      setCatalogCourses(responseData.courses || []);
      setAvailableCategories(responseData.categories || []);
    } catch (fetchError) {
      setToastState({
        type: "error",
        message:
          fetchError?.response?.data?.message ||
          "Could not load published courses right now.",
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const debounceTimer = setTimeout(() => {
      loadCatalog(searchQuery.trim(), selectedCategory);
    }, 250);
    return () => clearTimeout(debounceTimer);
  }, [searchQuery, selectedCategory, loadCatalog]);

  const handleEnroll = async (courseItem) => {
    try {
      setEnrollingCourseId(courseItem._id);
      await enrollStudentInCourse(courseItem._id);
      setCatalogCourses((previousCourses) =>
        previousCourses.map((existingCourse) =>
          existingCourse._id === courseItem._id
            ? { ...existingCourse, isEnrolled: true }
            : existingCourse
        )
      );
      setToastState({
        type: "success",
        message: `Enrolled in "${courseItem.title}". Opening your course workspace.`,
      });
    } catch (enrollError) {
      const errorCode = enrollError?.response?.data?.errorCode;
      if (errorCode === "ALREADY_ENROLLED") {
        setCatalogCourses((previousCourses) =>
          previousCourses.map((existingCourse) =>
            existingCourse._id === courseItem._id
              ? { ...existingCourse, isEnrolled: true }
              : existingCourse
          )
        );
      }
      setToastState({
        type: errorCode === "ALREADY_ENROLLED" ? "info" : "error",
        message:
          enrollError?.response?.data?.message ||
          "Failed to enroll in this course. Please try again.",
      });
    } finally {
      setEnrollingCourseId(null);
    }
  };

  return (
    <DashboardLayout
      navigationItems={STUDENT_NAVIGATION_ITEMS}
      pageTitle="Course Catalog"
    >
      <div className="space-y-6">
        <ToastBanner toast={toastState} onDismiss={() => setToastState(null)} />

        {/* Header & Filters */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2 className="text-lg font-bold tracking-tight text-slate-900">
                Discover Published Courses
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Enroll in one click to access study materials and AI-grounded quizzes.
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search courses..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 sm:w-64"
                />
              </div>

              <select
                value={selectedCategory}
                onChange={(event) => setSelectedCategory(event.target.value)}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                <option value="all">All Categories</option>
                {availableCategories.map((categoryName) => (
                  <option key={categoryName} value={categoryName}>
                    {categoryName}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Courses Grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((skeletonKey) => (
              <div
                key={skeletonKey}
                className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white p-6"
              />
            ))}
          </div>
        ) : catalogCourses.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            <BookOpen className="h-10 w-10 text-slate-400" />
            <h3 className="mt-3 text-base font-semibold text-slate-900">
              No matching published courses
            </h3>
            <p className="mt-1 max-w-md text-sm text-slate-500">
              Try adjusting your search query or category filter, or check back after instructors publish new courses.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {catalogCourses.map((courseItem) => {
              const isEnrolling = enrollingCourseId === courseItem._id;

              return (
                <article
                  key={courseItem._id}
                  className="flex h-full flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-card transition-shadow hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-[11px] font-semibold text-brand-700">
                        {courseItem.category}
                      </span>
                      {courseItem.isEnrolled && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 className="h-3 w-3" />
                          Enrolled
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3 line-clamp-2 text-base font-bold text-slate-900">
                      {courseItem.title}
                    </h3>
                    <p className="mt-2 line-clamp-3 text-sm text-slate-600">
                      {courseItem.description}
                    </p>
                  </div>

                  <div className="mt-6 space-y-4">
                    <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
                      <span className="flex items-center gap-1.5 truncate">
                        <UserCheck className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate">
                          {courseItem.instructor?.name || "Instructor"}
                        </span>
                      </span>
                      <div className="flex shrink-0 items-center gap-3 tabular-nums">
                        <span className="flex items-center gap-1">
                          <FileText className="h-3.5 w-3.5 text-slate-400" />
                          {courseItem.materialCount}
                        </span>
                        <span className="flex items-center gap-1">
                          <ClipboardList className="h-3.5 w-3.5 text-slate-400" />
                          {courseItem.publishedQuizCount}
                        </span>
                      </div>
                    </div>

                    {courseItem.isEnrolled ? (
                      <button
                        type="button"
                        onClick={() => navigate(`/student/courses/${courseItem._id}`)}
                        className="flex w-full items-center justify-center gap-2 rounded-lg border border-brand-200 bg-brand-50 px-4 py-2.5 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-100"
                      >
                        Continue Learning
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isEnrolling}
                        onClick={() => handleEnroll(courseItem)}
                        className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:opacity-60"
                      >
                        {isEnrolling ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            Enrolling...
                          </>
                        ) : (
                          "Enroll Now"
                        )}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
