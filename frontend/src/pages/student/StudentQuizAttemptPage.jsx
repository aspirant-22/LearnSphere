/**
 * @AUTHOR: Garima Mittal
 * @FILE: StudentQuizAttemptPage.jsx
 * @RESPONSIBILITY: Implements the student quiz attempt engine (navigator pills, MCQ/True-False cards, progress bar, submit modal) and the post-submission results & explanation review view.
 * @DEPENDENCIES: react, react-router-dom, lucide-react, DashboardLayout, ConfirmModal, ToastBanner, studentService, studentNavigation, formatters
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  XCircle,
  Send,
  Award,
  RotateCcw,
  Loader2,
  ShieldCheck,
  Clock,
  AlertTriangle,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import ConfirmModal from "../../components/common/ConfirmModal";
import ToastBanner from "../../components/common/ToastBanner";
import {
  fetchStudentQuizForAttempt,
  submitStudentQuizAttempt,
  fetchStudentAttemptById,
} from "../../services/studentService";
import { STUDENT_NAVIGATION_ITEMS } from "../../utils/studentNavigation";
import {
  formatShortDate,
  formatDurationMMSS,
  formatTimeLimitLabel,
} from "../../utils/formatters";

function getPerformanceSummary(percentage) {
  if (percentage >= 85) {
    return {
      label: "Excellent Mastery",
      badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
      description: "Outstanding work! You demonstrated strong command of this topic.",
    };
  }
  if (percentage >= 60) {
    return {
      label: "Passed — Solid Understanding",
      badgeClass: "bg-brand-50 text-brand-700 border-brand-200",
      description: "Good job! Review any missed explanations below to sharpen your recall.",
    };
  }
  return {
    label: "Needs Review",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200",
    description: "Revisit the course study materials and try again when ready.",
  };
}

export default function StudentQuizAttemptPage({ mode = "attempt" }) {
  const { id: quizId, attemptId } = useParams();
  const navigate = useNavigate();

  const [quizData, setQuizData] = useState(null);
  const [selectedAnswersMap, setSelectedAnswersMap] = useState({});
  const [activeQuestionIndex, setActiveQuestionIndex] = useState(0);
  const [gradedAttempt, setGradedAttempt] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [toastState, setToastState] = useState(null);

  const [totalDurationSeconds, setTotalDurationSeconds] = useState(null);
  const [remainingSeconds, setRemainingSeconds] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const hasAutoSubmittedRef = useRef(false);
  const attemptStartedAtRef = useRef(null);
  const selectedAnswersRef = useRef({});
  const isSubmittingRef = useRef(false);

  useEffect(() => {
    selectedAnswersRef.current = selectedAnswersMap;
  }, [selectedAnswersMap]);

  useEffect(() => {
    isSubmittingRef.current = isSubmitting;
  }, [isSubmitting]);

  useEffect(() => {
    let isMounted = true;

    async function initializeView() {
      try {
        setIsLoading(true);
        setErrorMessage("");

        if (mode === "review" && attemptId) {
          const attemptRecord = await fetchStudentAttemptById(attemptId);
          if (isMounted) {
            setGradedAttempt(attemptRecord);
          }
        } else if (quizId) {
          const fetchedQuiz = await fetchStudentQuizForAttempt(quizId);
          if (isMounted) {
            setQuizData(fetchedQuiz);
            setGradedAttempt(null);
            setSelectedAnswersMap({});
            setActiveQuestionIndex(0);
            hasAutoSubmittedRef.current = false;
            attemptStartedAtRef.current = Date.now();
            setElapsedSeconds(0);

            if (
              fetchedQuiz.timeLimitMinutes !== null &&
              fetchedQuiz.timeLimitMinutes !== undefined &&
              Number(fetchedQuiz.timeLimitMinutes) > 0
            ) {
              const durationInSeconds = Number(fetchedQuiz.timeLimitMinutes) * 60;
              setTotalDurationSeconds(durationInSeconds);
              setRemainingSeconds(durationInSeconds);
            } else {
              setTotalDurationSeconds(null);
              setRemainingSeconds(null);
            }
          }
        }
      } catch (fetchError) {
        if (isMounted) {
          setErrorMessage(
            fetchError?.response?.data?.message ||
              "Unable to load this quiz right now."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    initializeView();
    return () => {
      isMounted = false;
    };
  }, [mode, quizId, attemptId]);

  const questionList = useMemo(() => quizData?.questions || [], [quizData]);
  const answeredCount = Object.keys(selectedAnswersMap).filter(
    (key) => selectedAnswersMap[key] !== ""
  ).length;
  const totalQuestions = questionList.length;
  const unansweredCount = Math.max(0, totalQuestions - answeredCount);
  const completionPercentage =
    totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  const activeQuestion = questionList[activeQuestionIndex] || null;

  const handleSelectOption = (questionId, optionValue) => {
    setSelectedAnswersMap((previousMap) => ({
      ...previousMap,
      [questionId]: optionValue,
    }));
  };

  const performAttemptSubmission = useCallback(
    async ({ autoSubmitted = false } = {}) => {
      if (!quizData || isSubmittingRef.current) return;

      const latestAnswersMap = selectedAnswersRef.current || {};
      const answersPayload = questionList.map((questionItem) => ({
        questionId: questionItem._id,
        selectedAnswer: latestAnswersMap[questionItem._id] || "",
      }));

      const rawElapsedSeconds = attemptStartedAtRef.current
        ? Math.max(0, Math.round((Date.now() - attemptStartedAtRef.current) / 1000))
        : elapsedSeconds;

      const computedTimeTakenSeconds =
        autoSubmitted && totalDurationSeconds
          ? totalDurationSeconds
          : totalDurationSeconds
          ? Math.min(rawElapsedSeconds, totalDurationSeconds)
          : rawElapsedSeconds;

      try {
        setIsSubmitting(true);
        isSubmittingRef.current = true;
        setIsSubmitModalOpen(false);
        const responseData = await submitStudentQuizAttempt(
          quizData._id,
          answersPayload,
          {
            timeTakenSeconds: computedTimeTakenSeconds,
            isAutoSubmitted: autoSubmitted,
          }
        );
        setGradedAttempt(responseData.attempt);
        setToastState({
          type: autoSubmitted ? "warning" : "success",
          message: autoSubmitted
            ? "Time expired — your quiz was automatically submitted."
            : "Quiz submitted and graded securely on the backend.",
        });
      } catch (submitError) {
        setIsSubmitModalOpen(false);
        setToastState({
          type: "error",
          message:
            submitError?.response?.data?.message ||
            "Could not submit your quiz attempt. Please try again.",
        });
      } finally {
        setIsSubmitting(false);
        isSubmittingRef.current = false;
      }
    },
    [quizData, questionList, elapsedSeconds, totalDurationSeconds]
  );

  const handleConfirmSubmit = () => {
    performAttemptSubmission({ autoSubmitted: false });
  };

  // Drive live 1-second countdown (or elapsed clock for untimed quizzes) during active attempts.
  const isActiveAttempt = Boolean(quizData && !gradedAttempt && !isLoading && !errorMessage);

  useEffect(() => {
    if (!isActiveAttempt) {
      return undefined;
    }

    const intervalId = window.setInterval(() => {
      const nextElapsed = attemptStartedAtRef.current
        ? Math.max(0, Math.floor((Date.now() - attemptStartedAtRef.current) / 1000))
        : 0;
      setElapsedSeconds(nextElapsed);

      if (totalDurationSeconds !== null) {
        const nextRemaining = Math.max(0, totalDurationSeconds - nextElapsed);
        setRemainingSeconds(nextRemaining);

        if (nextRemaining <= 0 && !hasAutoSubmittedRef.current) {
          hasAutoSubmittedRef.current = true;
          window.clearInterval(intervalId);
          performAttemptSubmission({ autoSubmitted: true });
        }
      }
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [isActiveAttempt, totalDurationSeconds, performAttemptSubmission]);

  // Warn students before closing or refreshing the tab mid-attempt on a timed assessment.
  useEffect(() => {
    if (!isActiveAttempt || totalDurationSeconds === null) {
      return undefined;
    }

    const handleBeforeUnload = (event) => {
      event.preventDefault();
      event.returnValue =
        "Your timed quiz is still in progress. Leaving this page may affect your attempt.";
      return event.returnValue;
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [isActiveAttempt, totalDurationSeconds]);

  const isTimedQuiz = totalDurationSeconds !== null && remainingSeconds !== null;
  const isTimerWarning =
    isTimedQuiz &&
    (remainingSeconds <= totalDurationSeconds * 0.2 || remainingSeconds < 60);

  const pageTitle = gradedAttempt
    ? `Results: ${gradedAttempt.quizTitle || "Quiz Review"}`
    : quizData?.title || "Quiz Attempt";

  const backCourseId =
    gradedAttempt?.courseId || quizData?.courseId?._id || quizData?.courseId;

  return (
    <DashboardLayout navigationItems={STUDENT_NAVIGATION_ITEMS} pageTitle={pageTitle}>
      <div className="space-y-6">
        <div className="sticky top-0 z-20 -mx-1 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-light-outline-variant/80 bg-light-surface-container-lowest/95 px-3 py-2.5 backdrop-blur">
          <Link
            to={backCourseId ? `/student/courses/${backCourseId}` : "/student/dashboard"}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            {backCourseId ? "Back to Course" : "Back to Dashboard"}
          </Link>

          {!gradedAttempt && quizData && (
            <div className="flex flex-wrap items-center gap-2.5">
              {isTimedQuiz ? (
                <div
                  role="timer"
                  aria-live="polite"
                  className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 font-mono text-sm font-bold tabular-nums transition-colors ${
                    isTimerWarning
                      ? "animate-pulse border-rose-300 bg-rose-50 text-rose-700 ring-2 ring-rose-200/70"
                      : "border-light-primary/25 bg-light-primary-container text-light-on-primary-container"
                  }`}
                >
                  {isTimerWarning ? (
                    <AlertTriangle className="h-4 w-4 text-rose-600" />
                  ) : (
                    <Clock className="h-4 w-4 text-light-primary" />
                  )}
                  <span>{formatDurationMMSS(remainingSeconds)}</span>
                  <span className="font-sans text-[11px] font-medium opacity-75">
                    {isTimerWarning ? "Hurry" : "remaining"}
                  </span>
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs font-semibold text-slate-600 tabular-nums">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  {formatTimeLimitLabel(null)} · {formatDurationMMSS(elapsedSeconds)}
                </span>
              )}

              <span className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700 sm:inline-flex">
                <ShieldCheck className="h-3.5 w-3.5" />
                Backend-graded
              </span>
            </div>
          )}
        </div>

        <ToastBanner toast={toastState} onDismiss={() => setToastState(null)} />

        {isLoading ? (
          <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white">
            <Loader2 className="h-7 w-7 animate-spin text-brand-600" />
          </div>
        ) : errorMessage ? (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
            <p className="text-sm font-medium text-red-700">{errorMessage}</p>
            <Link
              to="/student/dashboard"
              className="mt-4 inline-flex items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
            >
              Return to Dashboard
            </Link>
          </div>
        ) : gradedAttempt ? (
          /* Post-Submission Results & Review View */
          <div className="space-y-6">
            {(() => {
              const summaryMeta = getPerformanceSummary(gradedAttempt.percentage);
              const correctAnswersCount = (gradedAttempt.answers || []).filter(
                (answerItem) => answerItem.isCorrect
              ).length;
              const totalAnswersCount = (gradedAttempt.answers || []).length;

              return (
                <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
                  {gradedAttempt.isAutoSubmitted && (
                    <div className="mb-5 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
                      <p className="font-medium">
                        Time expired — your quiz was automatically submitted
                        {gradedAttempt.timeTakenSeconds > 0
                          ? ` (${formatDurationMMSS(gradedAttempt.timeTakenSeconds)} taken).`
                          : "."}
                      </p>
                    </div>
                  )}

                  <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
                    <div>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${summaryMeta.badgeClass}`}
                      >
                        <Award className="h-3.5 w-3.5" />
                        {summaryMeta.label}
                      </span>
                      <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                        {gradedAttempt.quizTitle}
                      </h2>
                      <p className="mt-1 text-sm text-slate-600">
                        {summaryMeta.description}
                      </p>
                      <p className="mt-2 text-xs text-slate-500">
                        Submitted on {formatShortDate(gradedAttempt.submittedAt)}
                        {gradedAttempt.courseTitle
                          ? ` • ${gradedAttempt.courseTitle}`
                          : ""}
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-3">
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-center">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Score
                        </p>
                        <p className="mt-1 text-3xl font-bold text-slate-900 tabular-nums">
                          {gradedAttempt.percentage}%
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                          {gradedAttempt.marksObtained} / {gradedAttempt.totalMarks} marks
                        </p>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-center">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Accuracy
                        </p>
                        <p className="mt-1 text-3xl font-bold text-emerald-600 tabular-nums">
                          {correctAnswersCount}/{totalAnswersCount}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">correct</p>
                      </div>
                      <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4 text-center">
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Time Taken
                        </p>
                        <p className="mt-1 font-mono text-3xl font-bold text-light-primary tabular-nums">
                          {gradedAttempt.timeTakenSeconds > 0
                            ? formatDurationMMSS(gradedAttempt.timeTakenSeconds)
                            : "—"}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {gradedAttempt.isAutoSubmitted ? "auto-submitted" : "mm:ss"}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 flex flex-wrap gap-3 border-t border-slate-100 pt-4">
                    <button
                      type="button"
                      onClick={() =>
                        navigate(`/student/quizzes/${gradedAttempt.quizId}/attempt`)
                      }
                      className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
                    >
                      <RotateCcw className="h-4 w-4" />
                      Retake Quiz
                    </button>
                    {backCourseId && (
                      <Link
                        to={`/student/courses/${backCourseId}`}
                        className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Back to Course Workspace
                      </Link>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Per-Question Breakdown */}
            <div className="space-y-4">
              <h3 className="text-base font-semibold text-slate-900">
                Question-by-Question Review
              </h3>

              {(gradedAttempt.answers || []).map((answerItem, index) => (
                <article
                  key={`${answerItem.questionId}-${index}`}
                  className={`rounded-2xl border bg-white p-5 shadow-card ${
                    answerItem.isCorrect
                      ? "border-emerald-200"
                      : "border-red-200"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      {answerItem.isCorrect ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                      )}
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Question {index + 1}
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {answerItem.questionText}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                        answerItem.isCorrect
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-red-50 text-red-700"
                      }`}
                    >
                      {answerItem.marksAwarded} / {answerItem.marksPossible} marks
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                        Your Answer
                      </p>
                      <p
                        className={`mt-1 text-sm font-medium ${
                          answerItem.isCorrect ? "text-emerald-700" : "text-red-700"
                        }`}
                      >
                        {answerItem.selectedAnswer || "No answer selected"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                        Correct Answer
                      </p>
                      <p className="mt-1 text-sm font-semibold text-emerald-900">
                        {answerItem.correctAnswer}
                      </p>
                    </div>
                  </div>

                  {answerItem.explanation && (
                    <div className="mt-3 rounded-xl border border-brand-100 bg-brand-50/50 p-3.5 text-xs leading-relaxed text-slate-700">
                      <span className="font-semibold text-brand-800">
                        Explanation:{" "}
                      </span>
                      {answerItem.explanation}
                    </div>
                  )}
                </article>
              ))}
            </div>
          </div>
        ) : quizData && activeQuestion ? (
          /* Active Quiz Attempt View */
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
            {/* Left Sidebar: Question Navigator & Progress */}
            <aside className="space-y-4 lg:col-span-1">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                  <span>Progress</span>
                  <span className="text-brand-700 tabular-nums">
                    {answeredCount}/{totalQuestions}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-brand-600 transition-all"
                    style={{ width: `${completionPercentage}%` }}
                  />
                </div>
                <p className="mt-2 text-xs text-slate-500">
                  {unansweredCount === 0
                    ? "All questions answered!"
                    : `${unansweredCount} remaining`}
                </p>

                <div className="mt-4 grid grid-cols-5 gap-2">
                  {questionList.map((questionItem, index) => {
                    const isAnswered = Boolean(selectedAnswersMap[questionItem._id]);
                    const isActive = index === activeQuestionIndex;

                    return (
                      <button
                        key={questionItem._id}
                        type="button"
                        onClick={() => setActiveQuestionIndex(index)}
                        className={`flex h-9 items-center justify-center rounded-lg border text-xs font-semibold tabular-nums transition-colors ${
                          isActive
                            ? "border-brand-600 bg-brand-600 text-white"
                            : isAnswered
                            ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                            : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        {index + 1}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={answeredCount === 0 || isSubmitting}
                  onClick={() => setIsSubmitModalOpen(true)}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  Submit Quiz
                </button>
              </div>
            </aside>

            {/* Right Main Card: Active Question */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card lg:col-span-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-brand-50 px-3 py-0.5 text-xs font-semibold text-brand-700">
                    Question {activeQuestionIndex + 1} of {totalQuestions}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium uppercase text-slate-600">
                    {activeQuestion.questionType === "true_false"
                      ? "True / False"
                      : "Multiple Choice"}
                  </span>
                </div>
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  {activeQuestion.marks}{" "}
                  {activeQuestion.marks === 1 ? "mark" : "marks"}
                </span>
              </div>

              <h2 className="mt-5 text-lg font-semibold leading-snug text-slate-900">
                {activeQuestion.questionText}
              </h2>

              <div className="mt-5 space-y-3">
                {activeQuestion.options.map((optionText, optionIndex) => {
                  const isSelected =
                    selectedAnswersMap[activeQuestion._id] === optionText;
                  const optionLetter = String.fromCharCode(65 + optionIndex);

                  return (
                    <label
                      key={optionText}
                      className={`flex cursor-pointer items-center gap-3.5 rounded-xl border p-4 transition-all ${
                        isSelected
                          ? "border-brand-600 bg-brand-50/70 ring-1 ring-brand-600"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <input
                        type="radio"
                        name={`question-${activeQuestion._id}`}
                        value={optionText}
                        checked={isSelected}
                        onChange={() =>
                          handleSelectOption(activeQuestion._id, optionText)
                        }
                        className="sr-only"
                      />
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-bold ${
                          isSelected
                            ? "border-brand-600 bg-brand-600 text-white"
                            : "border-slate-300 bg-slate-50 text-slate-600"
                        }`}
                      >
                        {optionLetter}
                      </span>
                      <span className="text-sm font-medium text-slate-800">
                        {optionText}
                      </span>
                    </label>
                  );
                })}
              </div>

              {/* Navigation Footer */}
              <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
                <button
                  type="button"
                  disabled={activeQuestionIndex === 0}
                  onClick={() =>
                    setActiveQuestionIndex((current) => Math.max(0, current - 1))
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <ArrowLeft className="h-4 w-4" />
                  Previous
                </button>

                {activeQuestionIndex < totalQuestions - 1 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setActiveQuestionIndex((current) =>
                        Math.min(totalQuestions - 1, current + 1)
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                  >
                    Next Question
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={answeredCount === 0 || isSubmitting}
                    onClick={() => setIsSubmitModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                    Finish & Submit
                  </button>
                )}
              </div>
            </div>
          </div>
        ) : null}

        <ConfirmModal
          isOpen={isSubmitModalOpen}
          title="Submit Quiz Attempt?"
          description={
            unansweredCount > 0
              ? `You still have ${unansweredCount} unanswered ${
                  unansweredCount === 1 ? "question" : "questions"
                }. Are you sure you want to submit now? Your quiz will be graded immediately on the backend.`
              : "You have answered all questions. Submit your quiz now to receive your backend-graded score and explanations."
          }
          confirmLabel={isSubmitting ? "Grading..." : "Submit Quiz"}
          isProcessing={isSubmitting}
          onConfirm={handleConfirmSubmit}
          onClose={() => setIsSubmitModalOpen(false)}
        />
      </div>
    </DashboardLayout>
  );
}
