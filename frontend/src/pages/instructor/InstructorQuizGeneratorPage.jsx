/**
 * @AUTHOR: Garima Mittal
 * @FILE: InstructorQuizGeneratorPage.jsx
 * @RESPONSIBILITY: Provides the Instructor AI Quiz Generator workspace for configuring RAG parameters, handling insufficient-context refusals, and previewing/linking generated draft quizzes.
 * @DEPENDENCIES: react, react-router-dom, lucide-react, DashboardLayout, ToastBanner, courseService, aiService
 */

import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  ArrowRight,
  Layers,
  FileQuestion,
} from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import ToastBanner from "../../components/common/ToastBanner";
import { fetchCourses } from "../../services/courseService";
import { generateGroundedQuiz } from "../../services/aiService";

const INSTRUCTOR_NAVIGATION_ITEMS = [
  { label: "Dashboard", to: "/instructor/dashboard", icon: LayoutDashboard },
  { label: "My Courses", to: "/instructor/courses", icon: BookOpen },
  { label: "AI Quiz Generator", to: "/instructor/ai-generator", icon: Sparkles },
];

export default function InstructorQuizGeneratorPage() {
  const [searchParams] = useSearchParams();
  const initialCourseIdFromQuery = searchParams.get("courseId") || "";

  const [courses, setCourses] = useState([]);
  const [isLoadingCourses, setIsLoadingCourses] = useState(true);

  const [selectedCourseId, setSelectedCourseId] = useState(initialCourseIdFromQuery);
  const [quizTitle, setQuizTitle] = useState("");
  const [topicFocus, setTopicFocus] = useState("");
  const [questionCount, setQuestionCount] = useState(5);
  const [difficulty, setDifficulty] = useState("medium");
  const [questionType, setQuestionType] = useState("mcq");
  const [marksPerQuestion, setMarksPerQuestion] = useState(2);
  const [timeLimitMinutes, setTimeLimitMinutes] = useState("15");

  const [isGeneratingQuiz, setIsGeneratingQuiz] = useState(false);
  const [insufficientContextResult, setInsufficientContextResult] = useState(null);
  const [generationResult, setGenerationResult] = useState(null);
  const [toastNotification, setToastNotification] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function loadInstructorCourses() {
      setIsLoadingCourses(true);
      try {
        const fetchedCourses = await fetchCourses();
        if (!isMounted) {
          return;
        }
        setCourses(fetchedCourses);
        if (!selectedCourseId && fetchedCourses.length > 0) {
          setSelectedCourseId(fetchedCourses[0]._id);
        }
      } catch (requestError) {
        if (!isMounted) {
          return;
        }
        setToastNotification({
          type: "error",
          message:
            requestError?.response?.data?.message ||
            "Unable to load your courses for quiz generation.",
        });
      } finally {
        if (isMounted) {
          setIsLoadingCourses(false);
        }
      }
    }

    loadInstructorCourses();
    return () => {
      isMounted = false;
    };
  }, [selectedCourseId]);

  const handleGenerateQuizSubmit = async (event) => {
    event.preventDefault();
    setInsufficientContextResult(null);
    setGenerationResult(null);

    if (!selectedCourseId) {
      setToastNotification({
        type: "error",
        message: "Please select a course before generating a quiz.",
      });
      return;
    }

    if (topicFocus.trim().length < 2) {
      setToastNotification({
        type: "error",
        message: "Please enter a topic focus (at least 2 characters).",
      });
      return;
    }

    setIsGeneratingQuiz(true);
    try {
      const payload = {
        courseId: selectedCourseId,
        topic: topicFocus.trim(),
        questionCount: Number(questionCount),
        difficulty,
        questionType,
        marksPerQuestion: Number(marksPerQuestion),
        timeLimitMinutes:
          timeLimitMinutes === "none" ? null : Number(timeLimitMinutes),
      };
      if (quizTitle.trim().length >= 3) {
        payload.title = quizTitle.trim();
      }

      const responseData = await generateGroundedQuiz(payload);
      if (responseData.status === "insufficient_context") {
        setInsufficientContextResult(responseData);
        setToastNotification({
          type: "warning",
          message:
            "Insufficient grounded context found. The generator refused to hallucinate.",
        });
      } else {
        setGenerationResult(responseData);
        setToastNotification({
          type: "success",
          message: "Draft quiz generated and saved with chunk-level source citations.",
        });
      }
    } catch (requestError) {
      setToastNotification({
        type: "error",
        message:
          requestError?.response?.data?.message ||
          "Quiz generation failed. Please verify your Gemini API configuration and try again.",
      });
    } finally {
      setIsGeneratingQuiz(false);
    }
  };

  const generatedQuiz = generationResult?.quiz || null;
  const totalEstimatedMarks = Number(questionCount) * Number(marksPerQuestion);

  return (
    <DashboardLayout
      navigationItems={INSTRUCTOR_NAVIGATION_ITEMS}
      pageTitle="AI Quiz Generator"
    >
      <ToastBanner
        toast={toastNotification}
        onDismiss={() => setToastNotification(null)}
      />

      <div className="mb-6 rounded-lg border border-light-primary/20 bg-light-primary-container p-gutter-lg">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-light-primary text-light-on-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-headline text-headline-md text-light-on-primary-container">
                Grounded RAG Quiz Generator
              </h2>
              <p className="mt-0.5 font-body text-body-md text-light-on-primary-container/85">
                Generates draft quizzes exclusively from your uploaded course
                chunks with XML prompt-injection guardrails and Zod citation
                verification.
              </p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-200 bg-light-tertiary-container px-3 py-1 font-label text-[11px] text-light-on-tertiary-container">
            <ShieldCheck className="h-3.5 w-3.5" />
            Draft-Only Safety Gate
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-12">
        {/* Configuration Form */}
        <section className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg lg:col-span-5">
          <h3 className="font-headline text-headline-sm text-light-on-surface">
            Quiz Configuration
          </h3>
          <p className="mt-0.5 font-body text-[13px] text-light-on-surface-variant">
            Select a course with processed study materials and specify your
            assessment focus.
          </p>

          <form onSubmit={handleGenerateQuizSubmit} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="courseId"
                className="block text-sm font-medium text-slate-700"
              >
                Course
              </label>
              <select
                id="courseId"
                value={selectedCourseId}
                onChange={(event) => setSelectedCourseId(event.target.value)}
                disabled={isLoadingCourses || isGeneratingQuiz}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20 disabled:bg-slate-50"
              >
                {courses.length === 0 ? (
                  <option value="">No courses available</option>
                ) : (
                  courses.map((courseItem) => (
                    <option key={courseItem._id} value={courseItem._id}>
                      {courseItem.title} ({courseItem.status})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="topicFocus"
                className="block text-sm font-medium text-slate-700"
              >
                Topic Focus <span className="text-red-500">*</span>
              </label>
              <input
                id="topicFocus"
                type="text"
                required
                value={topicFocus}
                onChange={(event) => setTopicFocus(event.target.value)}
                disabled={isGeneratingQuiz}
                placeholder="e.g., Process Scheduling & Deadlocks"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="quizTitle"
                className="block text-sm font-medium text-slate-700"
              >
                Quiz Title <span className="text-xs text-slate-400">(Optional)</span>
              </label>
              <input
                id="quizTitle"
                type="text"
                value={quizTitle}
                onChange={(event) => setQuizTitle(event.target.value)}
                disabled={isGeneratingQuiz}
                placeholder="Auto-generated from topic if left blank"
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="questionCount"
                  className="flex items-center justify-between text-sm font-medium text-slate-700"
                >
                  <span>Questions</span>
                  <span className="rounded bg-brand-50 px-1.5 py-0.5 text-xs font-semibold text-brand-700 tabular-nums">
                    {questionCount}
                  </span>
                </label>
                <input
                  id="questionCount"
                  type="range"
                  min="3"
                  max="15"
                  value={questionCount}
                  onChange={(event) => setQuestionCount(Number(event.target.value))}
                  disabled={isGeneratingQuiz}
                  className="mt-2.5 w-full accent-brand-600"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-400 tabular-nums">
                  <span>3</span>
                  <span>15</span>
                </div>
              </div>

              <div>
                <label
                  htmlFor="marksPerQuestion"
                  className="block text-sm font-medium text-slate-700"
                >
                  Marks / Question
                </label>
                <input
                  id="marksPerQuestion"
                  type="number"
                  min="1"
                  max="20"
                  value={marksPerQuestion}
                  onChange={(event) =>
                    setMarksPerQuestion(
                      Math.max(1, Math.min(20, Number(event.target.value) || 1))
                    )
                  }
                  disabled={isGeneratingQuiz}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="difficulty"
                  className="block text-sm font-medium text-slate-700"
                >
                  Difficulty
                </label>
                <select
                  id="difficulty"
                  value={difficulty}
                  onChange={(event) => setDifficulty(event.target.value)}
                  disabled={isGeneratingQuiz}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                >
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="questionType"
                  className="block text-sm font-medium text-slate-700"
                >
                  Question Type
                </label>
                <select
                  id="questionType"
                  value={questionType}
                  onChange={(event) => setQuestionType(event.target.value)}
                  disabled={isGeneratingQuiz}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                >
                  <option value="mcq">Multiple Choice (MCQ)</option>
                  <option value="true_false">True / False</option>
                  <option value="mixed">Mixed</option>
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="timeLimitMinutes"
                className="flex items-center justify-between text-sm font-medium text-slate-700"
              >
                <span>Time Limit (Minutes)</span>
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
                  {timeLimitMinutes === "none"
                    ? "Untimed"
                    : `${timeLimitMinutes} mins`}
                </span>
              </label>
              <select
                id="timeLimitMinutes"
                value={timeLimitMinutes}
                onChange={(event) => setTimeLimitMinutes(event.target.value)}
                disabled={isGeneratingQuiz}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
              >
                <option value="5">5 minutes</option>
                <option value="10">10 minutes</option>
                <option value="15">15 minutes (Recommended)</option>
                <option value="30">30 minutes</option>
                <option value="60">60 minutes</option>
                <option value="none">No Limit (Untimed)</option>
              </select>
              <p className="mt-1 text-[11px] text-slate-500">
                Students will see a live countdown timer and auto-submit when
                time expires.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <span>Estimated Total Marks</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {totalEstimatedMarks} marks
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Generated quizzes always save as <strong>Draft</strong> until
                every question is reviewed and approved.
              </p>
            </div>

            <button
              type="submit"
              disabled={isGeneratingQuiz || isLoadingCourses || courses.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-md border border-light-primary bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isGeneratingQuiz ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Retrieving Chunks & Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  Generate Grounded Draft Quiz
                </>
              )}
            </button>
          </form>
        </section>

        {/* Results / Feedback Panel */}
        <section className="lg:col-span-7">
          {isGeneratingQuiz ? (
            <div className="flex h-full min-h-[360px] flex-col items-center justify-center rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-8 text-center">
              <Loader2 className="h-9 w-9 animate-spin text-light-primary" />
              <h3 className="mt-4 font-headline text-headline-sm text-light-on-surface">
                Running Grounded RAG Pipeline
              </h3>
              <p className="mt-1.5 max-w-md font-body text-body-md text-light-on-surface-variant">
                Embedding your topic query, retrieving course-scoped document
                chunks, wrapping untrusted text in XML delimiters, and
                validating Gemini JSON citations with Zod...
              </p>
            </div>
          ) : insufficientContextResult ? (
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-gutter-lg">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                  <AlertTriangle className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                    insufficient_context
                  </span>
                  <h3 className="mt-2 text-lg font-bold text-slate-900">
                    Generation Refused to Prevent Hallucination
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-700">
                    {insufficientContextResult.reason}
                  </p>

                  {insufficientContextResult.retrieval && (
                    <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <div className="rounded-lg border border-amber-200/80 bg-white p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                          Stage
                        </p>
                        <p className="mt-0.5 text-sm font-semibold capitalize text-slate-900">
                          {insufficientContextResult.stage}
                        </p>
                      </div>
                      <div className="rounded-lg border border-amber-200/80 bg-white p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                          Threshold
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                          {Number(
                            insufficientContextResult.retrieval.threshold || 0
                          ).toFixed(2)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-amber-200/80 bg-white p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                          Top Similarity
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                          {Number(
                            insufficientContextResult.retrieval.highestSimilarity || 0
                          ).toFixed(2)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-amber-200/80 bg-white p-3">
                        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
                          Course Chunks
                        </p>
                        <p className="mt-0.5 text-sm font-semibold text-slate-900 tabular-nums">
                          {insufficientContextResult.retrieval.totalCourseChunks ?? 0}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="mt-5 flex flex-wrap gap-2">
                    <Link
                      to={`/instructor/courses/${selectedCourseId}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
                    >
                      Upload More Study Material
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          ) : generatedQuiz ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-card">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Saved as Draft
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                        Model: {generationResult.modelUsed}
                      </span>
                    </div>
                    <h3 className="mt-2.5 text-xl font-bold text-slate-900">
                      {generatedQuiz.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Topic: {generatedQuiz.topic} ·{" "}
                      {generatedQuiz.questions?.length || 0} questions ·{" "}
                      {generatedQuiz.totalMarks} total marks
                    </p>
                  </div>

                  <Link
                    to={`/instructor/quizzes/${generatedQuiz._id}`}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
                  >
                    Review Draft Quiz
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>

                {generationResult.retrieval && (
                  <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Layers className="h-3.5 w-3.5 text-brand-600" />
                      Method:{" "}
                      <strong className="text-slate-800">
                        {generationResult.retrieval.method}
                      </strong>
                    </span>
                    <span>
                      Matched chunks:{" "}
                      <strong className="text-slate-800 tabular-nums">
                        {generationResult.retrieval.matchedChunkCount}
                      </strong>
                    </span>
                    <span>
                      Highest similarity:{" "}
                      <strong className="text-slate-800 tabular-nums">
                        {Number(
                          generationResult.retrieval.highestSimilarity || 0
                        ).toFixed(2)}
                      </strong>
                    </span>
                  </div>
                )}
              </div>

              {/* Quick Preview of Generated Questions */}
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card">
                <h4 className="mb-3 text-sm font-semibold text-slate-900">
                  Draft Questions Preview
                </h4>
                <div className="space-y-3">
                  {(generatedQuiz.questions || []).map((questionItem, index) => (
                    <div
                      key={questionItem._id || index}
                      className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wide text-brand-700">
                          Question {index + 1} ·{" "}
                          {questionItem.questionType === "mcq"
                            ? "MCQ"
                            : "True / False"}
                        </span>
                        <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 tabular-nums">
                          {questionItem.sourceChunks?.length || 0}{" "}
                          {questionItem.sourceChunks?.length === 1
                            ? "citation"
                            : "citations"}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium text-slate-900">
                        {questionItem.questionText}
                      </p>
                      <ul className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                        {questionItem.options.map((optionText) => (
                          <li
                            key={optionText}
                            className={`rounded-lg border px-2.5 py-1.5 text-xs ${
                              optionText === questionItem.correctAnswer
                                ? "border-emerald-300 bg-emerald-50 font-semibold text-emerald-800"
                                : "border-slate-200 bg-white text-slate-600"
                            }`}
                          >
                            {optionText}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex h-full min-h-[360px] flex-col items-center justify-center rounded-lg border border-dashed border-light-outline-variant bg-light-surface-container-lowest p-8 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-light-primary-container text-light-primary">
                <FileQuestion className="h-6 w-6" />
              </div>
              <h3 className="mt-4 font-headline text-headline-sm text-light-on-surface">
                Ready to Generate Grounded Questions
              </h3>
              <p className="mt-1.5 max-w-md font-body text-body-md text-light-on-surface-variant">
                Configure your course, topic focus, question count (3–15), and
                difficulty on the left. LearnSphere will refuse to hallucinate
                if your study materials do not meet the similarity threshold.
              </p>
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
