/**
 * @AUTHOR: Garima Mittal
 * @FILE: StudentDashboardPage.jsx
 * @RESPONSIBILITY: Displays live student KPI metrics, enrolled course progress bars, pending quizzes, score trend chart, and recent attempt activity.
 * @DEPENDENCIES: react, react-router-dom, lucide-react, recharts, DashboardLayout, AuthContext, studentService, studentNavigation, formatters
 */

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BookOpen,
  ClipboardCheck,
  Award,
  Clock,
  ArrowRight,
  Compass,
  TrendingUp,
  CheckCircle2,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../context/AuthContext";
import { fetchStudentProgress } from "../../services/studentService";
import { STUDENT_NAVIGATION_ITEMS } from "../../utils/studentNavigation";
import { formatShortDate } from "../../utils/formatters";

export default function StudentDashboardPage() {
  const { currentUser } = useAuth();
  const [progressData, setProgressData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadProgress() {
      try {
        setIsLoading(true);
        const responseData = await fetchStudentProgress();
        if (isMounted) {
          setProgressData(responseData);
          setErrorMessage("");
        }
      } catch (fetchError) {
        if (isMounted) {
          setErrorMessage(
            fetchError?.response?.data?.message ||
              "Unable to load your learning progress right now."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadProgress();
    return () => {
      isMounted = false;
    };
  }, []);

  const summary = progressData?.summary || {
    enrolledCoursesCount: 0,
    quizzesAttemptedCount: 0,
    pendingQuizzesCount: 0,
    averageScore: 0,
  };
  const courseProgressList = progressData?.courseProgress || [];
  const pendingQuizzes = progressData?.pendingQuizzes || [];
  const scoreTrend = progressData?.scoreTrend || [];
  const recentActivity = progressData?.recentActivity || [];

  const kpiCards = [
    {
      label: "Enrolled Courses",
      value: summary.enrolledCoursesCount,
      icon: BookOpen,
      tone: "text-brand-600 bg-brand-50",
    },
    {
      label: "Quizzes Attempted",
      value: summary.quizzesAttemptedCount,
      icon: ClipboardCheck,
      tone: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "Average Score",
      value: summary.quizzesAttemptedCount > 0 ? `${summary.averageScore}%` : "—",
      icon: Award,
      tone: "text-violet-600 bg-violet-50",
    },
    {
      label: "Pending Quizzes",
      value: summary.pendingQuizzesCount,
      icon: Clock,
      tone: "text-amber-600 bg-amber-50",
    },
  ];

  return (
    <DashboardLayout
      navigationItems={STUDENT_NAVIGATION_ITEMS}
      pageTitle="Student Dashboard"
    >
      <div className="space-y-6">
        {/* Welcome Banner */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Welcome back, {currentUser?.name}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Track your course progress, review study materials, and tackle pending AI-grounded quizzes.
            </p>
          </div>
          <Link
            to="/student/catalog"
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-700"
          >
            <Compass className="h-4 w-4" />
            Explore Course Catalog
          </Link>
        </div>

        {errorMessage && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMessage}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {kpiCards.map((cardItem) => {
            const IconComponent = cardItem.icon;
            return (
              <div
                key={cardItem.label}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-card"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {cardItem.label}
                  </span>
                  <span className={`rounded-lg p-2 ${cardItem.tone}`}>
                    <IconComponent className="h-4 w-4" />
                  </span>
                </div>
                {isLoading ? (
                  <div className="mt-3 h-8 w-20 animate-pulse rounded bg-slate-200" />
                ) : (
                  <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                    {cardItem.value}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* Chart & Pending Quizzes Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          {/* Score Trend Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Score Trend
                </h3>
                <p className="text-xs text-slate-500">
                  Your percentage performance across recent quiz attempts
                </p>
              </div>
              <TrendingUp className="h-4 w-4 text-brand-600" />
            </div>

            {isLoading ? (
              <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
            ) : scoreTrend.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-6 text-center">
                <Award className="h-8 w-8 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  No quiz scores yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Complete your first quiz to unlock your score trend chart.
                </p>
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={scoreTrend}
                    margin={{ top: 10, right: 12, left: -16, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="studentScoreFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#4F46E5" stopOpacity={0.28} />
                        <stop offset="95%" stopColor="#4F46E5" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#64748B" }} />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 12, fill: "#64748B" }}
                      unit="%"
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "10px",
                        borderColor: "#E2E8F0",
                        fontSize: "12px",
                      }}
                      formatter={(value) => [`${value}%`, "Score"]}
                      labelFormatter={(_label, payload) =>
                        payload?.[0]?.payload?.quizTitle || "Quiz Attempt"
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="score"
                      stroke="#4F46E5"
                      strokeWidth={2.5}
                      fill="url(#studentScoreFill)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Pending Quizzes */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <h3 className="text-base font-semibold text-slate-900">
              Pending Quizzes
            </h3>
            <p className="text-xs text-slate-500">
              Published quizzes you have not attempted yet
            </p>

            <div className="mt-4 space-y-3">
              {isLoading ? (
                [1, 2, 3].map((skeletonKey) => (
                  <div
                    key={skeletonKey}
                    className="h-16 animate-pulse rounded-xl bg-slate-100"
                  />
                ))
              ) : pendingQuizzes.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-8 text-center">
                  <CheckCircle2 className="h-7 w-7 text-emerald-500" />
                  <p className="mt-2 text-sm font-medium text-slate-700">
                    All caught up!
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Enroll in more courses to discover new quizzes.
                  </p>
                </div>
              ) : (
                pendingQuizzes.map((quizItem) => (
                  <Link
                    key={quizItem._id}
                    to={`/student/quizzes/${quizItem._id}/attempt`}
                    className="group block rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 transition-colors hover:border-brand-300 hover:bg-brand-50/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-brand-700">
                          {quizItem.title}
                        </p>
                        <p className="truncate text-xs text-slate-500">
                          {quizItem.courseTitle}
                        </p>
                      </div>
                      <ArrowRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600" />
                    </div>
                    <div className="mt-2 flex items-center gap-2 text-[11px] font-medium text-slate-600">
                      <span className="rounded bg-white px-1.5 py-0.5 capitalize ring-1 ring-slate-200">
                        {quizItem.difficulty}
                      </span>
                      <span>{quizItem.questionCount} questions</span>
                      <span>•</span>
                      <span>{quizItem.totalMarks} marks</span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Enrolled Courses Progress & Recent Activity */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">
                My Enrolled Courses
              </h3>
              <Link
                to="/student/catalog"
                className="text-xs font-medium text-brand-600 hover:text-brand-700"
              >
                Browse more
              </Link>
            </div>

            {isLoading ? (
              <div className="space-y-3">
                {[1, 2].map((skeletonKey) => (
                  <div
                    key={skeletonKey}
                    className="h-20 animate-pulse rounded-xl bg-slate-100"
                  />
                ))}
              </div>
            ) : courseProgressList.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
                <BookOpen className="mx-auto h-7 w-7 text-slate-400" />
                <p className="mt-2 text-sm font-medium text-slate-700">
                  No enrolled courses yet
                </p>
                <Link
                  to="/student/catalog"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-brand-600 hover:text-brand-700"
                >
                  Open Course Catalog
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            ) : (
              <div className="space-y-4">
                {courseProgressList.map((courseItem) => (
                  <Link
                    key={courseItem.courseId}
                    to={`/student/courses/${courseItem.courseId}`}
                    className="block rounded-xl border border-slate-200 p-4 transition-colors hover:border-brand-300 hover:bg-slate-50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {courseItem.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {courseItem.category} • {courseItem.instructorName}
                        </p>
                      </div>
                      <span className="shrink-0 text-xs font-semibold text-brand-700 tabular-nums">
                        {courseItem.progressPercentage}%
                      </span>
                    </div>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-brand-600 transition-all"
                        style={{ width: `${courseItem.progressPercentage}%` }}
                      />
                    </div>
                    <p className="mt-1.5 text-[11px] text-slate-500 tabular-nums">
                      {courseItem.completedQuizzes} of {courseItem.totalQuizzes} quizzes completed
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Recent Attempts */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <h3 className="text-base font-semibold text-slate-900">
              Recent Activity
            </h3>
            <p className="text-xs text-slate-500">
              Click any graded attempt to review explanations
            </p>

            <div className="mt-4 space-y-3">
              {isLoading ? (
                <div className="space-y-3">
                  {[1, 2, 3].map((skeletonKey) => (
                    <div
                      key={skeletonKey}
                      className="h-14 animate-pulse rounded-xl bg-slate-100"
                    />
                  ))}
                </div>
              ) : recentActivity.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-500">
                  Your completed quiz attempts will appear here.
                </div>
              ) : (
                recentActivity.map((activityItem) => (
                  <Link
                    key={activityItem._id}
                    to={`/student/attempts/${activityItem._id}`}
                    className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3 transition-colors hover:border-brand-300 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {activityItem.title}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {activityItem.subtitle} • {formatShortDate(activityItem.timestamp)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          activityItem.score >= 70
                            ? "text-emerald-600"
                            : activityItem.score >= 40
                            ? "text-amber-600"
                            : "text-red-600"
                        }`}
                      >
                        {activityItem.score}%
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {activityItem.marksObtained}/{activityItem.totalMarks}
                      </p>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
