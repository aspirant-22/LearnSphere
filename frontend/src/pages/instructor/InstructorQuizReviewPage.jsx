/**
 * @AUTHOR: Garima Mittal
 * @FILE: InstructorQuizReviewPage.jsx
 * @RESPONSIBILITY: Provides the Instructor Quiz Review workspace with approval progress tracking, source citation evidence panels, inline editing, single-question AI regeneration, deletion, and guarded publishing.
 * @DEPENDENCIES: react, react-router-dom, lucide-react, DashboardLayout, ConfirmModal, ToastBanner, quizService, aiService, formatters
 */

import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Sparkles,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Globe,
  AlertTriangle,
  Edit3,
  Trash2,
  RefreshCw,
  FileText,
  ChevronDown,
  ChevronUp,
  Save,
  X,
  Loader2,
  ShieldAlert,
  Plus,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import ConfirmModal from "../../components/common/ConfirmModal";
import ToastBanner from "../../components/common/ToastBanner";
import {
  fetchQuizById,
  updateQuizMetadata,
  updateQuizQuestion,
  deleteQuizQuestion,
  approveQuizById,
  publishQuizById,
} from "../../services/quizService";
import { regenerateQuizQuestion } from "../../services/aiService";
import { formatShortDate, formatTimeLimitLabel } from "../../utils/formatters";

const INSTRUCTOR_NAVIGATION_ITEMS = [
  { label: "Dashboard", to: "/instructor/dashboard", icon: LayoutDashboard },
  { label: "My Courses", to: "/instructor/courses", icon: BookOpen },
  { label: "AI Quiz Generator", to: "/instructor/ai-generator", icon: Sparkles },
];

const QUIZ_STATUS_BADGE_MAP = {
  draft: {
    label: "Draft",
    classes: "bg-amber-50 text-amber-700 ring-amber-200",
    icon: Clock,
  },
  approved: {
    label: "Approved",
    classes: "bg-brand-50 text-brand-700 ring-brand-200",
    icon: CheckCircle2,
  },
  published: {
    label: "Published",
    classes: "bg-emerald-50 text-emerald-700 ring-emerald-200",
    icon: Globe,
  },
};

const DIFFICULTY_BADGE_MAP = {
  easy: "bg-emerald-50 text-emerald-700 border-emerald-200",
  medium: "bg-amber-50 text-amber-700 border-amber-200",
  hard: "bg-rose-50 text-rose-700 border-rose-200",
};

function formatPageRange(pageStart, pageEnd) {
  const startPage = Number(pageStart) || 1;
  const endPage = Number(pageEnd) || startPage;
  return startPage === endPage ? `Page ${startPage}` : `Pages ${startPage}–${endPage}`;
}

export default function InstructorQuizReviewPage() {
  const { id: quizId } = useParams();

  const [quiz, setQuiz] = useState(null);
  const [approvalSummary, setApprovalSummary] = useState({
    totalQuestions: 0,
    approvedQuestions: 0,
    allQuestionsApproved: false,
  });
  const [isLoadingQuiz, setIsLoadingQuiz] = useState(true);
  const [toastNotification, setToastNotification] = useState(null);

  const [isApprovingQuiz, setIsApprovingQuiz] = useState(false);
  const [isPublishingQuiz, setIsPublishingQuiz] = useState(false);
  const [isUpdatingTimeLimit, setIsUpdatingTimeLimit] = useState(false);

  const [togglingApprovalIds, setTogglingApprovalIds] = useState({});
  const [regeneratingQuestionIds, setRegeneratingQuestionIds] = useState({});
  const [collapsedCitationIds, setCollapsedCitationIds] = useState({});

  const [editingQuestionId, setEditingQuestionId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [editValidationError, setEditValidationError] = useState("");
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [questionPendingDeletion, setQuestionPendingDeletion] = useState(null);
  const [isDeletingQuestion, setIsDeletingQuestion] = useState(false);

  const applyQuizPayload = useCallback((payload) => {
    setQuiz(payload.quiz);
    if (payload.approvalSummary) {
      setApprovalSummary(payload.approvalSummary);
    } else {
      const questionList = payload.quiz?.questions || [];
      const approvedCount = questionList.filter((item) => item.isApproved).length;
      setApprovalSummary({
        totalQuestions: questionList.length,
        approvedQuestions: approvedCount,
        allQuestionsApproved:
          questionList.length > 0 && approvedCount === questionList.length,
      });
    }
  }, []);

  const loadQuizDetails = useCallback(async () => {
    setIsLoadingQuiz(true);
    try {
      const responsePayload = await fetchQuizById(quizId);
      applyQuizPayload(responsePayload);
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message ||
          "Unable to load this quiz for review.",
      });
    } finally {
      setIsLoadingQuiz(false);
    }
  }, [quizId, applyQuizPayload]);

  useEffect(() => {
    loadQuizDetails();
  }, [loadQuizDetails]);

  const parentCourse =
    quiz?.courseId && typeof quiz.courseId === "object" ? quiz.courseId : null;
  const isParentCourseDraft = parentCourse && parentCourse.status !== "published";
  const canPublishQuiz =
    quiz?.status === "approved" &&
    approvalSummary.allQuestionsApproved &&
    !isParentCourseDraft;

  const statusMeta =
    QUIZ_STATUS_BADGE_MAP[quiz?.status] || QUIZ_STATUS_BADGE_MAP.draft;
  const StatusIcon = statusMeta.icon;

  const approvalPercentage =
    approvalSummary.totalQuestions > 0
      ? Math.round(
          (approvalSummary.approvedQuestions / approvalSummary.totalQuestions) * 100
        )
      : 0;

  const handleToggleCitationPanel = (questionId) => {
    setCollapsedCitationIds((previousState) => ({
      ...previousState,
      [questionId]: !previousState[questionId],
    }));
  };

  const handleToggleQuestionApproval = async (questionItem) => {
    const questionId = questionItem._id;
    const nextApprovedValue = !questionItem.isApproved;
    setTogglingApprovalIds((previousState) => ({
      ...previousState,
      [questionId]: true,
    }));

    try {
      const responsePayload = await updateQuizQuestion(quiz._id, questionId, {
        isApproved: nextApprovedValue,
      });
      applyQuizPayload(responsePayload);
      setToastNotification({
        type: "success",
        message: responsePayload.statusResetOccurred
          ? "Approval updated. Quiz moved back to Draft for review."
          : nextApprovedValue
          ? "Question marked as Approved."
          : "Question marked as Needs Review.",
      });
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message ||
          "Failed to update question approval status.",
      });
    } finally {
      setTogglingApprovalIds((previousState) => {
        const nextState = { ...previousState };
        delete nextState[questionId];
        return nextState;
      });
    }
  };

  const handleStartEditing = (questionItem) => {
    setEditingQuestionId(questionItem._id);
    setEditValidationError("");
    setEditDraft({
      questionText: questionItem.questionText || "",
      questionType: questionItem.questionType || "mcq",
      options: [...(questionItem.options || [])],
      correctAnswer: questionItem.correctAnswer || "",
      explanation: questionItem.explanation || "",
      difficulty: questionItem.difficulty || "medium",
      marks: Number(questionItem.marks) || 1,
      isApproved: Boolean(questionItem.isApproved),
    });
  };

  const handleCancelEditing = () => {
    setEditingQuestionId(null);
    setEditDraft(null);
    setEditValidationError("");
  };

  const handleOptionTextChange = (optionIndex, newValue) => {
    setEditDraft((previousDraft) => {
      const previousOptionText = previousDraft.options[optionIndex];
      const nextOptions = [...previousDraft.options];
      nextOptions[optionIndex] = newValue;
      const nextCorrectAnswer =
        previousDraft.correctAnswer === previousOptionText
          ? newValue
          : previousDraft.correctAnswer;
      return {
        ...previousDraft,
        options: nextOptions,
        correctAnswer: nextCorrectAnswer,
      };
    });
  };

  const handleAddOption = () => {
    setEditDraft((previousDraft) => {
      if (previousDraft.options.length >= 6) {
        return previousDraft;
      }
      return {
        ...previousDraft,
        options: [...previousDraft.options, ""],
      };
    });
  };

  const handleRemoveOption = (optionIndex) => {
    setEditDraft((previousDraft) => {
      if (previousDraft.options.length <= 2) {
        return previousDraft;
      }
      const removedText = previousDraft.options[optionIndex];
      const nextOptions = previousDraft.options.filter(
        (_item, index) => index !== optionIndex
      );
      const nextCorrectAnswer =
        previousDraft.correctAnswer === removedText
          ? nextOptions[0] || ""
          : previousDraft.correctAnswer;
      return {
        ...previousDraft,
        options: nextOptions,
        correctAnswer: nextCorrectAnswer,
      };
    });
  };

  const handleSaveQuestionEdit = async (questionId) => {
    if (!editDraft) {
      return;
    }

    const trimmedOptions = editDraft.options.map((optionText) => optionText.trim());
    if (trimmedOptions.some((optionText) => optionText.length === 0)) {
      setEditValidationError("All option fields must be non-empty.");
      return;
    }

    const normalizedOptions = trimmedOptions.map((optionText) =>
      optionText.toLowerCase()
    );
    if (new Set(normalizedOptions).size !== normalizedOptions.length) {
      setEditValidationError("Duplicate options are not allowed.");
      return;
    }

    const trimmedCorrectAnswer = editDraft.correctAnswer.trim();
    if (!trimmedOptions.includes(trimmedCorrectAnswer)) {
      setEditValidationError("Select a correct answer that matches one of the options.");
      return;
    }

    setIsSavingEdit(true);
    setEditValidationError("");
    try {
      const responsePayload = await updateQuizQuestion(quiz._id, questionId, {
        questionText: editDraft.questionText.trim(),
        options: trimmedOptions,
        correctAnswer: trimmedCorrectAnswer,
        explanation: editDraft.explanation.trim(),
        difficulty: editDraft.difficulty,
        marks: Number(editDraft.marks),
        isApproved: editDraft.isApproved,
      });
      applyQuizPayload(responsePayload);
      handleCancelEditing();
      setToastNotification({
        type: "success",
        message: responsePayload.statusResetOccurred
          ? "Question saved. Published quiz reset to Draft for re-approval."
          : "Question changes saved.",
      });
    } catch (requestError) {
      setEditValidationError(
        requestError?.response?.data?.message || "Failed to save question changes."
      );
    } finally {
      setIsSavingEdit(false);
    }
  };

  const handleRegenerateQuestion = async (questionItem) => {
    const questionId = questionItem._id;
    setRegeneratingQuestionIds((previousState) => ({
      ...previousState,
      [questionId]: true,
    }));

    try {
      const regenerationResponse = await regenerateQuizQuestion({
        quizId: quiz._id,
        questionId,
        difficulty: questionItem.difficulty,
        questionType: questionItem.questionType,
        marks: questionItem.marks,
      });

      if (regenerationResponse.status === "insufficient_context") {
        setToastNotification({
          type: "error",
          message:
            regenerationResponse.reason ||
            "Insufficient course context to regenerate this question.",
        });
        return;
      }

      // Re-fetch populated quiz so the Source Citation Evidence Panel displays fresh document names and excerpts.
      const refreshedPayload = await fetchQuizById(quiz._id);
      applyQuizPayload(refreshedPayload);
      setToastNotification({
        type: "success",
        message: "Question regenerated with AI and marked unapproved for review.",
      });
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message ||
          "Failed to regenerate this question.",
      });
    } finally {
      setRegeneratingQuestionIds((previousState) => {
        const nextState = { ...previousState };
        delete nextState[questionId];
        return nextState;
      });
    }
  };

  const handleConfirmDeleteQuestion = async () => {
    if (!questionPendingDeletion) {
      return;
    }
    setIsDeletingQuestion(true);
    try {
      const responsePayload = await deleteQuizQuestion(
        quiz._id,
        questionPendingDeletion._id
      );
      applyQuizPayload(responsePayload);
      setQuestionPendingDeletion(null);
      setToastNotification({
        type: "success",
        message: "Question removed and total marks recalculated.",
      });
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message ||
          "Unable to delete this question.",
      });
      setQuestionPendingDeletion(null);
    } finally {
      setIsDeletingQuestion(false);
    }
  };

  const handleApproveAllQuiz = async () => {
    setIsApprovingQuiz(true);
    try {
      const responsePayload = await approveQuizById(quiz._id, true);
      applyQuizPayload(responsePayload);
      setToastNotification({
        type: "success",
        message: "All questions approved! Quiz is now ready to publish.",
      });
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message || "Failed to approve quiz.",
      });
    } finally {
      setIsApprovingQuiz(false);
    }
  };

  const handlePublishQuiz = async () => {
    setIsPublishingQuiz(true);
    try {
      const responsePayload = await publishQuizById(quiz._id);
      applyQuizPayload(responsePayload);
      setToastNotification({
        type: "success",
        message: "Quiz published! Enrolled students can now attempt it.",
      });
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message ||
          "Quiz publishing blocked by guardrail.",
      });
    } finally {
      setIsPublishingQuiz(false);
    }
  };

  const handleTimeLimitChange = async (event) => {
    const rawValue = event.target.value;
    const nextTimeLimitMinutes = rawValue === "none" ? null : Number(rawValue);
    setIsUpdatingTimeLimit(true);
    try {
      const responsePayload = await updateQuizMetadata(quiz._id, {
        timeLimitMinutes: nextTimeLimitMinutes,
      });
      applyQuizPayload(responsePayload);
      setToastNotification({
        type: "success",
        message:
          nextTimeLimitMinutes === null
            ? "Quiz timer disabled (Untimed)."
            : `Quiz time limit updated to ${formatTimeLimitLabel(nextTimeLimitMinutes)}.`,
      });
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message ||
          "Failed to update quiz time limit.",
      });
    } finally {
      setIsUpdatingTimeLimit(false);
    }
  };

  return (
    <DashboardLayout
      navigationItems={INSTRUCTOR_NAVIGATION_ITEMS}
      pageTitle={quiz?.title || "Quiz Review Workspace"}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link
          to={
            parentCourse
              ? `/instructor/courses/${parentCourse._id}`
              : "/instructor/courses"
          }
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-brand-600"
        >
          <ArrowLeft className="h-4 w-4" />
          {parentCourse ? `Back to ${parentCourse.title}` : "Back to My Courses"}
        </Link>
      </div>

      <ToastBanner
        toast={toastNotification}
        onDismiss={() => setToastNotification(null)}
      />

      {isLoadingQuiz ? (
        <div className="space-y-4">
          <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          <div className="h-56 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        </div>
      ) : !quiz ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <h2 className="text-lg font-semibold text-slate-900">Quiz unavailable</h2>
          <p className="mt-1 text-sm text-slate-500">
            This quiz may have been deleted or you do not have ownership access.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Quiz Header & Guardrail Bar */}
          <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="max-w-3xl">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${statusMeta.classes}`}
                  >
                    <StatusIcon className="h-3.5 w-3.5" />
                    {statusMeta.label}
                  </span>
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${
                      DIFFICULTY_BADGE_MAP[quiz.difficulty] ||
                      "bg-slate-50 text-slate-700 border-slate-200"
                    }`}
                  >
                    {quiz.difficulty}
                  </span>
                  <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600 tabular-nums">
                    {quiz.totalMarks} Total Marks
                  </span>
                  <label className="inline-flex items-center gap-1.5 rounded-full border border-light-outline-variant bg-light-surface-container-low px-2.5 py-0.5 text-xs font-medium text-light-on-surface">
                    <Clock className="h-3.5 w-3.5 text-light-primary" />
                    <span className="sr-only">Time limit</span>
                    <select
                      aria-label="Quiz time limit"
                      value={
                        quiz.timeLimitMinutes === null ||
                        quiz.timeLimitMinutes === undefined
                          ? "none"
                          : String(quiz.timeLimitMinutes)
                      }
                      disabled={isUpdatingTimeLimit}
                      onChange={handleTimeLimitChange}
                      className="cursor-pointer bg-transparent font-mono text-xs font-semibold text-light-on-surface focus:outline-none disabled:opacity-60"
                    >
                      <option value="5">5 mins</option>
                      <option value="10">10 mins</option>
                      <option value="15">15 mins</option>
                      <option value="30">30 mins</option>
                      <option value="60">60 mins</option>
                      {quiz.timeLimitMinutes !== null &&
                        ![5, 10, 15, 30, 60].includes(
                          Number(quiz.timeLimitMinutes)
                        ) && (
                          <option value={String(quiz.timeLimitMinutes)}>
                            {formatTimeLimitLabel(quiz.timeLimitMinutes)}
                          </option>
                        )}
                      <option value="none">No Limit</option>
                    </select>
                  </label>
                  {parentCourse && (
                    <span
                      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        parentCourse.status === "published"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      Course: {parentCourse.status === "published" ? "Published" : "Draft"}
                    </span>
                  )}
                </div>

                <h2 className="mt-3 font-headline text-headline-lg text-light-on-surface">
                  {quiz.title}
                </h2>
                <p className="mt-1 font-body text-body-md text-light-on-surface-variant">
                  Topic focus:{" "}
                  <span className="font-label text-light-on-surface">{quiz.topic}</span>
                  {quiz.publishedAt && (
                    <span className="ml-3 font-mono text-mono-sm text-light-outline">
                      · Published {formatShortDate(quiz.publishedAt)}
                    </span>
                  )}
                </p>

                {/* Approval Progress Counter */}
                <div className="mt-4 max-w-md">
                  <div className="mb-1.5 flex items-center justify-between text-xs font-medium">
                    <span className="text-slate-600">Review Progress</span>
                    <span className="font-semibold text-slate-900 tabular-nums">
                      {approvalSummary.approvedQuestions} /{" "}
                      {approvalSummary.totalQuestions} Questions Approved
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        approvalSummary.allQuestionsApproved
                          ? "bg-emerald-500"
                          : "bg-brand-600"
                      }`}
                      style={{ width: `${approvalPercentage}%` }}
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {quiz.status !== "published" && (
                  <button
                    type="button"
                    disabled={isApprovingQuiz || quiz.questions.length === 0}
                    onClick={handleApproveAllQuiz}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3.5 py-2 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {isApprovingQuiz ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4" />
                    )}
                    Approve All &amp; Mark Quiz Approved
                  </button>
                )}

                <button
                  type="button"
                  disabled={
                    isPublishingQuiz ||
                    quiz.status === "published" ||
                    !canPublishQuiz
                  }
                  onClick={handlePublishQuiz}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isPublishingQuiz ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Globe className="h-4 w-4" />
                  )}
                  {quiz.status === "published" ? "Published" : "Publish Quiz"}
                </button>
              </div>
            </div>

            {/* Guardrail Callouts */}
            {quiz.status !== "published" && isParentCourseDraft && (
              <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">
                    Parent course is still in Draft mode
                  </p>
                  <p className="mt-0.5 text-xs text-amber-800">
                    You can review, edit, and approve all questions now, but this
                    quiz cannot be published until{" "}
                    <Link
                      to={`/instructor/courses/${parentCourse._id}`}
                      className="font-semibold underline hover:text-amber-950"
                    >
                      {parentCourse.title}
                    </Link>{" "}
                    is published.
                  </p>
                </div>
              </div>
            )}

            {quiz.status === "draft" && !approvalSummary.allQuestionsApproved && (
              <div className="mt-3 flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-600">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                <p>
                  Human-in-the-loop guardrail: Publishing requires{" "}
                  <strong>all questions approved</strong> and quiz status set to{" "}
                  <strong>Approved</strong>.
                </p>
              </div>
            )}
          </section>

          {/* Question Cards */}
          <section className="space-y-4">
            {(quiz.questions || []).map((questionItem, questionIndex) => {
              const isEditingThis = editingQuestionId === questionItem._id;
              const isRegeneratingThis = Boolean(
                regeneratingQuestionIds[questionItem._id]
              );
              const isTogglingApproval = Boolean(
                togglingApprovalIds[questionItem._id]
              );
              const isCitationCollapsed = Boolean(
                collapsedCitationIds[questionItem._id]
              );
              const sourceChunks = Array.isArray(questionItem.sourceChunks)
                ? questionItem.sourceChunks
                : [];

              return (
                <article
                  key={questionItem._id}
                  className={`overflow-hidden rounded-lg border bg-light-surface-container-lowest transition-colors ${
                    questionItem.isApproved
                      ? "border-emerald-200"
                      : "border-light-outline-variant"
                  }`}
                >
                  {/* Card Top Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline-variant bg-light-surface-container-low px-gutter-lg py-gutter-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-slate-500 tabular-nums">
                        Question {questionIndex + 1}
                      </span>
                      <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-600 ring-1 ring-inset ring-slate-200">
                        {questionItem.questionType === "mcq"
                          ? "MCQ"
                          : "True / False"}
                      </span>
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${
                          DIFFICULTY_BADGE_MAP[questionItem.difficulty] ||
                          "bg-slate-50 text-slate-600 border-slate-200"
                        }`}
                      >
                        {questionItem.difficulty}
                      </span>
                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 tabular-nums">
                        {questionItem.marks}{" "}
                        {questionItem.marks === 1 ? "mark" : "marks"}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isTogglingApproval || isRegeneratingThis}
                        onClick={() => handleToggleQuestionApproval(questionItem)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                          questionItem.isApproved
                            ? "bg-emerald-100 text-emerald-800 hover:bg-emerald-200"
                            : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        {isTogglingApproval ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        {questionItem.isApproved ? "Approved" : "Approve"}
                      </button>

                      {!isEditingThis && (
                        <>
                          <button
                            type="button"
                            disabled={isRegeneratingThis}
                            onClick={() => handleStartEditing(questionItem)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>

                          <button
                            type="button"
                            disabled={
                              isRegeneratingThis || quiz.status === "published"
                            }
                            onClick={() => handleRegenerateQuestion(questionItem)}
                            title={
                              quiz.status === "published"
                                ? "Edit or unpublish before regenerating"
                                : "Regenerate this question with AI"
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1.5 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`h-3.5 w-3.5 ${
                                isRegeneratingThis ? "animate-spin" : ""
                              }`}
                            />
                            {isRegeneratingThis ? "Regenerating..." : "Regenerate"}
                          </button>

                          <button
                            type="button"
                            disabled={
                              quiz.questions.length <= 1 || isRegeneratingThis
                            }
                            onClick={() =>
                              setQuestionPendingDeletion(questionItem)
                            }
                            title={
                              quiz.questions.length <= 1
                                ? "Cannot delete the last remaining question"
                                : "Delete question"
                            }
                            className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white p-1.5 text-red-600 transition-colors hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Body: View vs Inline Edit */}
                  <div className="p-6">
                    {isEditingThis && editDraft ? (
                      <div className="space-y-4">
                        {editValidationError && (
                          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                            {editValidationError}
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Question Text
                          </label>
                          <textarea
                            rows={3}
                            value={editDraft.questionText}
                            onChange={(event) =>
                              setEditDraft((prev) => ({
                                ...prev,
                                questionText: event.target.value,
                              }))
                            }
                            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                          />
                        </div>

                        <div>
                          <div className="mb-1.5 flex items-center justify-between">
                            <label className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              Options &amp; Correct Answer
                            </label>
                            {editDraft.questionType === "mcq" &&
                              editDraft.options.length < 6 && (
                                <button
                                  type="button"
                                  onClick={handleAddOption}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                  Add Option
                                </button>
                              )}
                          </div>
                          <div className="space-y-2">
                            {editDraft.options.map((optionText, optionIndex) => {
                              const isSelectedCorrect =
                                editDraft.correctAnswer === optionText &&
                                optionText.trim().length > 0;
                              return (
                                <div
                                  key={optionIndex}
                                  className="flex items-center gap-2"
                                >
                                  <input
                                    type="radio"
                                    name={`correctAnswer-${questionItem._id}`}
                                    checked={isSelectedCorrect}
                                    onChange={() =>
                                      setEditDraft((prev) => ({
                                        ...prev,
                                        correctAnswer: optionText,
                                      }))
                                    }
                                    className="h-4 w-4 accent-emerald-600"
                                    title="Mark as correct answer"
                                  />
                                  <input
                                    type="text"
                                    value={optionText}
                                    onChange={(event) =>
                                      handleOptionTextChange(
                                        optionIndex,
                                        event.target.value
                                      )
                                    }
                                    className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                                  />
                                  {editDraft.options.length > 2 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveOption(optionIndex)}
                                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                                      title="Remove option"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Explanation
                          </label>
                          <textarea
                            rows={2}
                            value={editDraft.explanation}
                            onChange={(event) =>
                              setEditDraft((prev) => ({
                                ...prev,
                                explanation: event.target.value,
                              }))
                            }
                            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                          />
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                          <div>
                            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                              Difficulty
                            </label>
                            <select
                              value={editDraft.difficulty}
                              onChange={(event) =>
                                setEditDraft((prev) => ({
                                  ...prev,
                                  difficulty: event.target.value,
                                }))
                              }
                              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                            >
                              <option value="easy">Easy</option>
                              <option value="medium">Medium</option>
                              <option value="hard">Hard</option>
                            </select>
                          </div>

                          <div>
                            <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                              Marks
                            </label>
                            <input
                              type="number"
                              min="1"
                              max="20"
                              value={editDraft.marks}
                              onChange={(event) =>
                                setEditDraft((prev) => ({
                                  ...prev,
                                  marks: Math.max(
                                    1,
                                    Math.min(20, Number(event.target.value) || 1)
                                  ),
                                }))
                              }
                              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                            />
                          </div>

                          <div className="flex items-end pb-2">
                            <label className="inline-flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                              <input
                                type="checkbox"
                                checked={editDraft.isApproved}
                                onChange={(event) =>
                                  setEditDraft((prev) => ({
                                    ...prev,
                                    isApproved: event.target.checked,
                                  }))
                                }
                                className="h-4 w-4 rounded border-slate-300 accent-emerald-600"
                              />
                              Mark approved on save
                            </label>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-2">
                          <button
                            type="button"
                            onClick={handleCancelEditing}
                            className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            disabled={isSavingEdit}
                            onClick={() => handleSaveQuestionEdit(questionItem._id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
                          >
                            {isSavingEdit ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Save className="h-4 w-4" />
                            )}
                            Save Changes
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="text-base font-semibold leading-relaxed text-slate-900">
                          {questionItem.questionText}
                        </p>

                        <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                          {(questionItem.options || []).map(
                            (optionText, optionIndex) => {
                              const isCorrectOption =
                                optionText === questionItem.correctAnswer;
                              return (
                                <li
                                  key={optionIndex}
                                  className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm ${
                                    isCorrectOption
                                      ? "border-emerald-300 bg-emerald-50/70 font-medium text-emerald-950"
                                      : "border-slate-200 bg-slate-50/50 text-slate-700"
                                  }`}
                                >
                                  <span
                                    className={`mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                                      isCorrectOption
                                        ? "bg-emerald-600 text-white"
                                        : "bg-slate-200 text-slate-600"
                                    }`}
                                  >
                                    {String.fromCharCode(65 + optionIndex)}
                                  </span>
                                  <span className="flex-1">{optionText}</span>
                                  {isCorrectOption && (
                                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                                  )}
                                </li>
                              );
                            }
                          )}
                        </ul>

                        <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                          <span className="font-semibold text-slate-900">
                            Explanation:{" "}
                          </span>
                          {questionItem.explanation}
                        </div>
                      </>
                    )}

                    {/* Source Citation Evidence Panel */}
                    <div className="mt-5 rounded-md border border-light-primary/20 bg-light-primary-container/50">
                      <button
                        type="button"
                        onClick={() => handleToggleCitationPanel(questionItem._id)}
                        className="flex w-full items-center justify-between px-4 py-2.5 text-left"
                      >
                        <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wide text-light-on-primary-container">
                          <FileText className="h-4 w-4 text-light-primary" />
                          Source Citation Evidence ({sourceChunks.length}{" "}
                          {sourceChunks.length === 1 ? "chunk" : "chunks"})
                        </div>
                        {isCitationCollapsed ? (
                          <ChevronDown className="h-4 w-4 text-light-primary" />
                        ) : (
                          <ChevronUp className="h-4 w-4 text-light-primary" />
                        )}
                      </button>

                      {!isCitationCollapsed && (
                        <div className="space-y-2.5 border-t border-indigo-100 px-4 py-3">
                          {sourceChunks.length === 0 ? (
                            <p className="text-xs text-slate-500">
                              No source chunk citation details are available for this
                              question.
                            </p>
                          ) : (
                            sourceChunks.map((chunkItem, chunkIdx) => {
                              const sourceDocument =
                                chunkItem?.documentId &&
                                typeof chunkItem.documentId === "object"
                                  ? chunkItem.documentId
                                  : null;
                              const fileName =
                                sourceDocument?.originalFileName ||
                                "Source Document";
                              const pageRangeText = formatPageRange(
                                chunkItem?.pageStart,
                                chunkItem?.pageEnd
                              );

                              return (
                                <div
                                  key={chunkItem?._id || chunkIdx}
                                  className="rounded-lg border border-indigo-100 bg-white p-3"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                    <span className="font-semibold text-slate-900">
                                      {fileName}
                                    </span>
                                    <div className="flex items-center gap-2">
                                      <span className="rounded-full bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700">
                                        {pageRangeText}
                                      </span>
                                      {chunkItem?.chunkIndex !== undefined && (
                                        <span className="text-[11px] text-slate-400 tabular-nums">
                                          Chunk #{chunkItem.chunkIndex + 1}
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                  <blockquote className="mt-2 border-l-2 border-indigo-300 bg-indigo-50/40 px-3 py-2 text-xs leading-relaxed text-slate-700">
                                    {chunkItem?.text || "Chunk excerpt unavailable."}
                                  </blockquote>
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(questionPendingDeletion)}
        title="Delete Quiz Question?"
        description="Removing this question will permanently delete it from the quiz and automatically recalculate total marks."
        confirmLabel="Delete Question"
        isProcessing={isDeletingQuestion}
        onConfirm={handleConfirmDeleteQuestion}
        onClose={() => setQuestionPendingDeletion(null)}
      />
    </DashboardLayout>
  );
}
