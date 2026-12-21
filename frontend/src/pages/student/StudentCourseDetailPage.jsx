/**
 * @AUTHOR: Garima Mittal
 * @FILE: StudentCourseDetailPage.jsx
 * @RESPONSIBILITY: Renders an enrolled student's course workspace with authorized material downloads, published quizzes with best score badges, and past attempt history.
 * @DEPENDENCIES: react, react-router-dom, lucide-react, DashboardLayout, ToastBanner, studentService, courseService, studentNavigation, formatters
 */

import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Download,
  FileText,
  ClipboardCheck,
  Award,
  Play,
  RotateCcw,
  Loader2,
  UserCheck,
  History,
  Clock,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import ToastBanner from "../../components/common/ToastBanner";
import { fetchStudentCourseDetail } from "../../services/studentService";
import { downloadPrivateDocument } from "../../services/courseService";
import { STUDENT_NAVIGATION_ITEMS } from "../../utils/studentNavigation";
import {
  formatFileSize,
  formatShortDate,
  formatDurationMMSS,
  formatTimeLimitLabel,
} from "../../utils/formatters";

export default function StudentCourseDetailPage() {
  const { id: courseId } = useParams();
  const [workspaceData, setWorkspaceData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [downloadingDocId, setDownloadingDocId] = useState(null);
  const [toastState, setToastState] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadCourseWorkspace() {
      try {
        setIsLoading(true);
        const responseData = await fetchStudentCourseDetail(courseId);
        if (isMounted) {
          setWorkspaceData(responseData);
          setErrorMessage("");
        }
      } catch (fetchError) {
        if (isMounted) {
          setErrorMessage(
            fetchError?.response?.data?.message ||
              "Unable to open this course workspace."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadCourseWorkspace();
    return () => {
      isMounted = false;
    };
  }, [courseId]);

  const handleDownloadMaterial = async (materialItem) => {
    try {
      setDownloadingDocId(materialItem._id);
      await downloadPrivateDocument(
        materialItem._id,
        materialItem.originalFileName
      );
      setToastState({
        type: "success",
        message: `Downloaded "${materialItem.originalFileName}".`,
      });
    } catch (downloadError) {
      setToastState({
        type: "error",
        message:
          downloadError?.response?.data?.message ||
          "Failed to download this study material.",
      });
    } finally {
      setDownloadingDocId(null);
    }
  };

  const course = workspaceData?.course;
  const materials = workspaceData?.materials || [];
  const quizzes = workspaceData?.quizzes || [];
  const attempts = workspaceData?.attempts || [];

  return (
    <DashboardLayout
      navigationItems={STUDENT_NAVIGATION_ITEMS}
      pageTitle={course?.title || "Course Workspace"}
    >
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/student/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
        </div>

        <ToastBanner toast={toastState} onDismiss={() => setToastState(null)} />

        {isLoading ? (
          <div className="space-y-4">
            <div className="h-40 animate-pulse rounded-2xl bg-white" />
            <div className="h-56 animate-pulse rounded-2xl bg-white" />
          </div>
        ) : errorMessage ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
            <p className="text-sm font-medium text-red-700">{errorMessage}</p>
            <Link
              to="/student/catalog"
              className="mt-4 inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Return to Course Catalog
            </Link>
          </div>
        ) : (
          <>
            {/* Course Overview Card */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="max-w-3xl">
                  <span className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-xs font-semibold text-brand-700">
                    {course.category}
                  </span>
                  <h2 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900">
                    {course.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {course.description}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5">
                      <UserCheck className="h-4 w-4 text-slate-400" />
                      Instructor: {course.instructor?.name || "Instructor"}
                    </span>
                    <span>Enrolled {formatShortDate(course.enrolledAt)}</span>
                  </div>
                </div>

                <div className="w-full rounded-xl border border-slate-200 bg-slate-50 p-4 lg:w-64">
                  <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                    <span>Course Progress</span>
                    <span className="text-brand-700 tabular-nums">
                      {course.progressPercentage}%
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-brand-600 transition-all"
                      style={{ width: `${course.progressPercentage}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-500 tabular-nums">
                    {course.completedQuizCount} of {course.publishedQuizCount} quizzes completed
                  </p>
                </div>
              </div>
            </div>

            {/* Study Materials & Published Quizzes */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {/* Authorized Study Materials */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Study Materials
                    </h3>
                    <p className="text-xs text-slate-500">
                      Secure authenticated downloads for enrolled students
                    </p>
                  </div>
                  <FileText className="h-5 w-5 text-brand-600" />
                </div>

                <div className="mt-4 space-y-3">
                  {materials.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                      No study materials have been uploaded yet.
                    </div>
                  ) : (
                    materials.map((materialItem) => {
                      const isDownloading = downloadingDocId === materialItem._id;
                      return (
                        <div
                          key={materialItem._id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {materialItem.originalFileName}
                            </p>
                            <p className="text-xs text-slate-500">
                              {materialItem.extension?.toUpperCase().replace(".", "")} •{" "}
                              {formatFileSize(materialItem.sizeBytes)}
                              {materialItem.pageCount > 0
                                ? ` • ${materialItem.pageCount} pages`
                                : ""}
                            </p>
                          </div>

                          <button
                            type="button"
                            disabled={isDownloading}
                            onClick={() => handleDownloadMaterial(materialItem)}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700 disabled:opacity-60"
                          >
                            {isDownloading ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            Download
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              {/* Published Quizzes */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Published Quizzes
                    </h3>
                    <p className="text-xs text-slate-500">
                      Backend-graded assessments with post-submission explanations
                    </p>
                  </div>
                  <ClipboardCheck className="h-5 w-5 text-brand-600" />
                </div>

                <div className="mt-4 space-y-3">
                  {quizzes.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                      No quizzes are published for this course yet.
                    </div>
                  ) : (
                    quizzes.map((quizItem) => {
                      const hasAttempted = quizItem.attemptCount > 0;
                      return (
                        <div
                          key={quizItem._id}
                          className="rounded-xl border border-slate-200 p-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-semibold text-slate-900">
                                {quizItem.title}
                              </p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                {quizItem.topic}
                              </p>
                            </div>
                            {hasAttempted && (
                              <span
                                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                                  quizItem.bestScorePercentage >= 70
                                    ? "bg-emerald-50 text-emerald-700"
                                    : quizItem.bestScorePercentage >= 40
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-red-50 text-red-700"
                                }`}
                              >
                                <Award className="h-3.5 w-3.5" />
                                Best: {quizItem.bestScorePercentage}%
                              </span>
                            )}
                          </div>

                          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-600">
                              <span className="rounded bg-slate-100 px-2 py-0.5 capitalize">
                                {quizItem.difficulty}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded bg-light-primary-container px-2 py-0.5 font-mono font-semibold text-light-on-primary-container">
                                <Clock className="h-3 w-3" />
                                {formatTimeLimitLabel(quizItem.timeLimitMinutes)}
                              </span>
                              <span>{quizItem.questionCount} questions</span>
                              <span>•</span>
                              <span>{quizItem.totalMarks} marks</span>
                            </div>

                            <Link
                              to={`/student/quizzes/${quizItem._id}/attempt`}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-700"
                            >
                              {hasAttempted ? (
                                <>
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  Retake Quiz
                                </>
                              ) : (
                                <>
                                  <Play className="h-3.5 w-3.5" />
                                  Start Quiz
                                </>
                              )}
                            </Link>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </section>
            </div>

            {/* Past Attempt History */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Past Attempts History
                  </h3>
                  <p className="text-xs text-slate-500">
                    Review your submitted answers and instructor-approved explanations
                  </p>
                </div>
                <History className="h-5 w-5 text-slate-400" />
              </div>

              {attempts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
                  You have not submitted any quiz attempts in this course yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                        <th className="py-2.5 pr-4">Quiz</th>
                        <th className="py-2.5 pr-4">Submitted</th>
                        <th className="py-2.5 pr-4">Time Taken</th>
                        <th className="py-2.5 pr-4">Marks</th>
                        <th className="py-2.5 pr-4">Score</th>
                        <th className="py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {attempts.map((attemptItem) => (
                        <tr key={attemptItem._id}>
                          <td className="py-3 pr-4 font-medium text-slate-900">
                            <div className="flex flex-wrap items-center gap-2">
                              <span>{attemptItem.quizTitle}</span>
                              {attemptItem.isAutoSubmitted && (
                                <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                                  Auto-submitted
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 pr-4 text-xs text-slate-500">
                            {formatShortDate(attemptItem.submittedAt)}
                          </td>
                          <td className="py-3 pr-4 font-mono text-xs text-slate-600 tabular-nums">
                            {attemptItem.timeTakenSeconds > 0
                              ? formatDurationMMSS(attemptItem.timeTakenSeconds)
                              : "—"}
                          </td>
                          <td className="py-3 pr-4 tabular-nums text-slate-700">
                            {attemptItem.marksObtained} / {attemptItem.totalMarks}
                          </td>
                          <td className="py-3 pr-4">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                                attemptItem.percentage >= 70
                                  ? "bg-emerald-50 text-emerald-700"
                                  : attemptItem.percentage >= 40
                                  ? "bg-amber-50 text-amber-700"
                                  : "bg-red-50 text-red-700"
                              }`}
                            >
                              {attemptItem.percentage}%
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <Link
                              to={`/student/attempts/${attemptItem._id}`}
                              className="text-xs font-semibold text-brand-600 hover:text-brand-700"
                            >
                              Review Results
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
