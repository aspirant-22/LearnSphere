/**
 * @AUTHOR: Garima Mittal
 * @FILE: InstructorCourseDetailPage.jsx
 * @RESPONSIBILITY: Displays course metadata, publish controls, drag-and-drop private document uploader, document list, and cascading delete modals.
 * @DEPENDENCIES: react, react-router-dom, lucide-react, DashboardLayout, DocumentUploader, CourseFormModal, ConfirmModal, ToastBanner, courseService, formatters
 */

import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  ArrowLeft,
  Globe,
  EyeOff,
  Edit3,
  Trash2,
  FileText,
  Download,
  Clock,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Layers,
  Sparkles,
  FileQuestion,
  ArrowRight,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import DocumentUploader from "../../components/instructor/DocumentUploader";
import CourseFormModal from "../../components/instructor/CourseFormModal";
import ConfirmModal from "../../components/common/ConfirmModal";
import ToastBanner from "../../components/common/ToastBanner";
import {
  fetchCourseById,
  fetchCourseDocuments,
  updateExistingCourse,
  toggleCoursePublishStatus,
  deleteCourseById,
  deleteDocumentById,
  downloadPrivateDocument,
  fetchDocumentStatus,
  reprocessDocumentById,
} from "../../services/courseService";
import { formatFileSize, formatShortDate } from "../../utils/formatters";
import { fetchCourseQuizzes } from "../../services/quizService";

const INSTRUCTOR_NAVIGATION_ITEMS = [
  { label: "Dashboard", to: "/instructor/dashboard", icon: LayoutDashboard },
  { label: "My Courses", to: "/instructor/courses", icon: BookOpen },
  { label: "AI Quiz Generator", to: "/instructor/ai-generator", icon: Sparkles },
];

const STATUS_BADGE_MAP = {
  Uploaded: {
    classes: "bg-slate-100 text-slate-700 ring-slate-200",
    icon: Clock,
  },
  Processing: {
    classes: "bg-brand-50 text-brand-700 ring-brand-200",
    icon: Loader2,
  },
  Processed: {
    classes: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    icon: CheckCircle2,
  },
  Failed: {
    classes: "bg-red-50 text-red-700 ring-red-200",
    icon: AlertCircle,
  },
};

export default function InstructorCourseDetailPage() {
  const { id: courseId } = useParams();
  const navigate = useNavigate();

  const [course, setCourse] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [courseQuizzes, setCourseQuizzes] = useState([]);
  const [isLoadingPage, setIsLoadingPage] = useState(true);
  const [toastNotification, setToastNotification] = useState(null);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isSavingCourse, setIsSavingCourse] = useState(false);
  const [editModalError, setEditModalError] = useState("");

  const [documentPendingDeletion, setDocumentPendingDeletion] = useState(null);
  const [isDeletingDocument, setIsDeletingDocument] = useState(false);

  const [isDeleteCourseModalOpen, setIsDeleteCourseModalOpen] = useState(false);
  const [isDeletingCourse, setIsDeletingCourse] = useState(false);
  const [reprocessingDocumentIds, setReprocessingDocumentIds] = useState({});

  const loadCourseWorkspace = useCallback(async () => {
    setIsLoadingPage(true);
    try {
      const [fetchedCourse, fetchedDocuments, fetchedQuizzes] = await Promise.all([
        fetchCourseById(courseId),
        fetchCourseDocuments(courseId),
        fetchCourseQuizzes(courseId).catch(() => []),
      ]);
      setCourse(fetchedCourse);
      setDocuments(fetchedDocuments);
      setCourseQuizzes(fetchedQuizzes);
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message ||
          "Unable to load this course workspace.",
      });
    } finally {
      setIsLoadingPage(false);
    }
  }, [courseId]);

  useEffect(() => {
    loadCourseWorkspace();
  }, [loadCourseWorkspace]);

  const activeProcessingDocumentIds = documents
    .filter(
      (studyDocument) =>
        studyDocument.processingStatus === "Uploaded" ||
        studyDocument.processingStatus === "Processing"
    )
    .map((studyDocument) => studyDocument._id)
    .join(",");

  useEffect(() => {
    if (!activeProcessingDocumentIds) {
      return undefined;
    }

    const idsToPoll = activeProcessingDocumentIds.split(",").filter(Boolean);
    const pollingTimer = window.setInterval(async () => {
      try {
        const statusUpdates = await Promise.all(
          idsToPoll.map(async (documentId) => {
            try {
              return await fetchDocumentStatus(documentId);
            } catch {
              return null;
            }
          })
        );

        const updatesById = new Map(
          statusUpdates
            .filter(Boolean)
            .map((updatedDocument) => [updatedDocument._id, updatedDocument])
        );

        if (updatesById.size === 0) {
          return;
        }

        setDocuments((previousDocuments) =>
          previousDocuments.map((existingDocument) =>
            updatesById.get(existingDocument._id) || existingDocument
          )
        );
      } catch {
        // Ignore transient polling failures; next interval will retry automatically.
      }
    }, 2500);

    return () => window.clearInterval(pollingTimer);
  }, [activeProcessingDocumentIds]);

  const handleTogglePublish = async () => {
    if (!course) {
      return;
    }
    const targetStatus = course.status === "published" ? "draft" : "published";
    try {
      const updatedCourse = await toggleCoursePublishStatus(course._id, targetStatus);
      setCourse((previousCourse) => ({ ...previousCourse, status: updatedCourse.status }));
      setToastNotification({
        type: "success",
        message:
          targetStatus === "published"
            ? "Course published! Students can now enroll and view materials."
            : "Course moved back to draft mode.",
      });
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message || "Failed to toggle publish status.",
      });
    }
  };

  const handleSaveCourseEdits = async (formPayload) => {
    setIsSavingCourse(true);
    setEditModalError("");
    try {
      const updatedCourse = await updateExistingCourse(course._id, formPayload);
      setCourse((previousCourse) => ({ ...previousCourse, ...updatedCourse }));
      setIsEditModalOpen(false);
      setToastNotification({
        type: "success",
        message: "Course details updated.",
      });
    } catch (requestError) {
      setEditModalError(
        requestError?.response?.data?.message || "Could not update course."
      );
    } finally {
      setIsSavingCourse(false);
    }
  };

  const handleDocumentUploaded = (uploadedDocument) => {
    setDocuments((previousDocuments) => [uploadedDocument, ...previousDocuments]);
    setToastNotification({
      type: "success",
      message: `"${uploadedDocument.originalFileName}" uploaded securely to private storage.`,
    });
  };

  const handleDownloadDocument = async (studyDocument) => {
    try {
      await downloadPrivateDocument(studyDocument._id, studyDocument.originalFileName);
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message ||
          "Failed to download document from private storage.",
      });
    }
  };

  const handleReprocessDocument = async (studyDocument) => {
    const targetDocumentId = studyDocument._id;
    setReprocessingDocumentIds((previousState) => ({
      ...previousState,
      [targetDocumentId]: true,
    }));

    try {
      const updatedDocument = await reprocessDocumentById(targetDocumentId);
      setDocuments((previousDocuments) =>
        previousDocuments.map((existingDocument) =>
          existingDocument._id === targetDocumentId
            ? updatedDocument
            : existingDocument
        )
      );
      setToastNotification({
        type: "success",
        message: `Reprocessing started for "${studyDocument.originalFileName}".`,
      });
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message ||
          "Failed to trigger document reprocessing.",
      });
    } finally {
      setReprocessingDocumentIds((previousState) => {
        const nextState = { ...previousState };
        delete nextState[targetDocumentId];
        return nextState;
      });
    }
  };

  const handleConfirmDeleteDocument = async () => {
    if (!documentPendingDeletion) {
      return;
    }
    setIsDeletingDocument(true);
    try {
      await deleteDocumentById(documentPendingDeletion._id);
      setDocuments((previousDocuments) =>
        previousDocuments.filter((item) => item._id !== documentPendingDeletion._id)
      );
      setToastNotification({
        type: "success",
        message: `Deleted "${documentPendingDeletion.originalFileName}" from disk and database.`,
      });
      setDocumentPendingDeletion(null);
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message || "Failed to delete document.",
      });
    } finally {
      setIsDeletingDocument(false);
    }
  };

  const handleConfirmDeleteCourse = async () => {
    setIsDeletingCourse(true);
    try {
      await deleteCourseById(course._id);
      navigate("/instructor/courses", { replace: true });
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message || "Failed to delete course.",
      });
      setIsDeletingCourse(false);
      setIsDeleteCourseModalOpen(false);
    }
  };

  return (
    <DashboardLayout
      navigationItems={INSTRUCTOR_NAVIGATION_ITEMS}
      pageTitle={course?.title || "Course Workspace"}
    >
      <div className="mb-4">
        <Link
          to="/instructor/courses"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-brand-600"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to My Courses
        </Link>
      </div>

      <ToastBanner
        toast={toastNotification}
        onDismiss={() => setToastNotification(null)}
      />

      {isLoadingPage ? (
        <div className="space-y-4">
          <div className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="h-48 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      ) : !course ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <h2 className="text-lg font-semibold text-slate-900">
            Course unavailable
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            This course may have been deleted or you may not have ownership access.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Course Summary Header */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    {course.category}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      course.status === "published"
                        ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                        : "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200"
                    }`}
                  >
                    {course.status === "published" ? "Published" : "Draft"}
                  </span>
                </div>

                <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                  {course.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {course.description}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/instructor/ai-generator?courseId=${course._id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700"
                >
                  <Sparkles className="h-4 w-4" />
                  Generate AI Quiz
                </Link>
                <button
                  type="button"
                  onClick={handleTogglePublish}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                    course.status === "published"
                      ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      : "bg-emerald-600 text-white hover:bg-emerald-700"
                  }`}
                >
                  {course.status === "published" ? (
                    <>
                      <EyeOff className="h-4 w-4" />
                      Unpublish
                    </>
                  ) : (
                    <>
                      <Globe className="h-4 w-4" />
                      Publish Course
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditModalError("");
                    setIsEditModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
                >
                  <Edit3 className="h-4 w-4" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => setIsDeleteCourseModalOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-600 transition-colors hover:bg-red-50"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </button>
              </div>
            </div>
          </section>

          {/* Uploader */}
          <DocumentUploader
            courseId={course._id}
            onUploadSuccess={handleDocumentUploaded}
          />

          {/* Documents List */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-card">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Course Study Materials
                </h3>
                <p className="text-xs text-slate-500">
                  Stored securely outside the public web root. Only you and
                  enrolled students may download.
                </p>
              </div>
              <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums">
                {documents.length} {documents.length === 1 ? "file" : "files"}
              </span>
            </div>

            {documents.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <FileText className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  No documents uploaded yet
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Upload PDF, DOCX, or DOC lecture notes above to build your
                  course knowledge base.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-6 py-3">Document</th>
                      <th className="px-4 py-3">Type</th>
                      <th className="px-4 py-3">Size</th>
                      <th className="px-4 py-3">Chunks</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3">Uploaded</th>
                      <th className="px-6 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {documents.map((studyDocument) => {
                      const statusMeta =
                        STATUS_BADGE_MAP[studyDocument.processingStatus] ||
                        STATUS_BADGE_MAP.Uploaded;
                      const StatusIcon = statusMeta.icon;
                      return (
                        <tr
                          key={studyDocument._id}
                          className="transition-colors hover:bg-slate-50/70"
                        >
                          <td className="px-6 py-3.5">
                            <div className="flex items-center gap-3">
                              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                                <FileText className="h-4 w-4" />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-medium text-slate-900">
                                  {studyDocument.originalFileName}
                                </p>
                                {studyDocument.processingError && (
                                  <p className="mt-0.5 text-xs text-red-600">
                                    {studyDocument.processingError}
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3.5 uppercase text-xs font-semibold text-slate-500">
                            {studyDocument.extension.replace(".", "")}
                          </td>
                          <td className="px-4 py-3.5 text-slate-600 tabular-nums">
                            {formatFileSize(studyDocument.sizeBytes)}
                          </td>
                          <td className="px-4 py-3.5">
                            {studyDocument.chunkCount > 0 ? (
                              <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200 tabular-nums">
                                <Layers className="h-3 w-3" />
                                {studyDocument.chunkCount}{" "}
                                {studyDocument.chunkCount === 1 ? "chunk" : "chunks"}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusMeta.classes}`}
                            >
                              <StatusIcon
                                className={`h-3.5 w-3.5 ${
                                  studyDocument.processingStatus === "Processing"
                                    ? "animate-spin"
                                    : ""
                                }`}
                              />
                              {studyDocument.processingStatus}
                            </span>
                          </td>
                          <td className="px-4 py-3.5 text-xs text-slate-500">
                            {formatShortDate(studyDocument.createdAt)}
                          </td>
                          <td className="px-6 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1">
                              {(studyDocument.processingStatus === "Failed" ||
                                studyDocument.processingStatus === "Processed") && (
                                <button
                                  type="button"
                                  disabled={Boolean(reprocessingDocumentIds[studyDocument._id])}
                                  onClick={() => handleReprocessDocument(studyDocument)}
                                  title={
                                    studyDocument.processingStatus === "Failed"
                                      ? "Retry processing"
                                      : "Reprocess document"
                                  }
                                  className={`rounded-lg p-1.5 transition-colors disabled:opacity-50 ${
                                    studyDocument.processingStatus === "Failed"
                                      ? "text-amber-600 hover:bg-amber-50 hover:text-amber-700"
                                      : "text-slate-500 hover:bg-brand-50 hover:text-brand-600"
                                  }`}
                                >
                                  <RefreshCw
                                    className={`h-4 w-4 ${
                                      reprocessingDocumentIds[studyDocument._id]
                                        ? "animate-spin"
                                        : ""
                                    }`}
                                  />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDownloadDocument(studyDocument)}
                                title="Download securely"
                                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-brand-50 hover:text-brand-600"
                              >
                                <Download className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDocumentPendingDeletion(studyDocument)
                                }
                                title="Delete document"
                                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Course Quizzes Section */}
          <section className="rounded-2xl border border-slate-200 bg-white shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Course Quizzes
                </h3>
                <p className="text-xs text-slate-500">
                  Review source citations, approve questions, and publish quizzes to
                  enrolled students.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 tabular-nums">
                  {courseQuizzes.length}{" "}
                  {courseQuizzes.length === 1 ? "quiz" : "quizzes"}
                </span>
                <Link
                  to={`/instructor/ai-generator?courseId=${course._id}`}
                  className="inline-flex items-center gap-1 rounded-lg bg-brand-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-700"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  New Quiz
                </Link>
              </div>
            </div>

            {courseQuizzes.length === 0 ? (
              <div className="px-6 py-10 text-center">
                <FileQuestion className="mx-auto h-8 w-8 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  No quizzes generated for this course yet
                </p>
                <p className="mt-0.5 text-xs text-slate-500">
                  Use the AI Quiz Generator to create grounded draft quizzes from
                  your processed documents.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {courseQuizzes.map((quizItem) => (
                  <div
                    key={quizItem._id}
                    className="flex flex-col gap-3 px-6 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold text-slate-900">
                          {quizItem.title}
                        </p>
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize ${
                            quizItem.status === "published"
                              ? "bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200"
                              : quizItem.status === "approved"
                              ? "bg-brand-50 text-brand-700 ring-1 ring-inset ring-brand-200"
                              : "bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200"
                          }`}
                        >
                          {quizItem.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        Topic: {quizItem.topic} ·{" "}
                        {quizItem.approvedQuestionCount}/{quizItem.questionCount}{" "}
                        approved · {quizItem.totalMarks} marks ·{" "}
                        {formatShortDate(quizItem.updatedAt)}
                      </p>
                    </div>
                    <Link
                      to={`/instructor/quizzes/${quizItem._id}`}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                    >
                      Review Quiz
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <CourseFormModal
        isOpen={isEditModalOpen}
        initialCourse={course}
        isSubmitting={isSavingCourse}
        serverError={editModalError}
        onSubmit={handleSaveCourseEdits}
        onClose={() => setIsEditModalOpen(false)}
      />

      <ConfirmModal
        isOpen={Boolean(documentPendingDeletion)}
        title="Delete Study Material?"
        description={`Deleting "${documentPendingDeletion?.originalFileName}" will remove the physical file from private storage and purge any associated document chunks.`}
        confirmLabel="Delete Document"
        isProcessing={isDeletingDocument}
        onConfirm={handleConfirmDeleteDocument}
        onClose={() => setDocumentPendingDeletion(null)}
      />

      <ConfirmModal
        isOpen={isDeleteCourseModalOpen}
        title="Delete Course Permanently?"
        description={`Deleting "${course?.title}" will permanently delete all uploaded private files, associated chunks, and enrollments.`}
        confirmLabel="Delete Course"
        isProcessing={isDeletingCourse}
        onConfirm={handleConfirmDeleteCourse}
        onClose={() => setIsDeleteCourseModalOpen(false)}
      />
    </DashboardLayout>
  );
}
