/**
 * @AUTHOR: Garima Mittal
 * @FILE: InstructorDashboardPage.jsx
 * @RESPONSIBILITY: Renders live instructor analytics KPI cards, Recharts enrollment and quiz performance visualizations, and recent activity feed.
 * @DEPENDENCIES: react, react-router-dom, lucide-react, recharts, DashboardLayout, AuthContext, studentService, formatters
 */

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  LayoutDashboard,
  BookOpen,
  Sparkles,
  Users,
  ClipboardCheck,
  Award,
  ArrowRight,
  BarChart3,
  Activity,
  UserPlus,
  FileCheck2,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../context/AuthContext";
import { fetchInstructorAnalytics } from "../../services/studentService";
import { formatShortDate } from "../../utils/formatters";

const INSTRUCTOR_NAVIGATION_ITEMS = [
  { label: "Dashboard", to: "/instructor/dashboard", icon: LayoutDashboard },
  { label: "My Courses", to: "/instructor/courses", icon: BookOpen },
  { label: "AI Quiz Generator", to: "/instructor/ai-generator", icon: Sparkles },
];

export default function InstructorDashboardPage() {
  const { currentUser } = useAuth();
  const [analyticsData, setAnalyticsData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    let isMounted = true;

    async function loadAnalytics() {
      try {
        setIsLoading(true);
        const responseData = await fetchInstructorAnalytics();
        if (isMounted) {
          setAnalyticsData(responseData);
          setErrorMessage("");
        }
      } catch (fetchError) {
        if (isMounted) {
          setErrorMessage(
            fetchError?.response?.data?.message ||
              "Unable to load instructor analytics right now."
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadAnalytics();
    return () => {
      isMounted = false;
    };
  }, []);

  const summary = analyticsData?.summary || {
    totalCourses: 0,
    publishedCourses: 0,
    draftCourses: 0,
    totalStudentsEnrolled: 0,
    totalEnrollments: 0,
    totalQuizzes: 0,
    publishedQuizzes: 0,
    pendingReviewQuizzes: 0,
    totalAttempts: 0,
    averageQuizScore: 0,
  };
  const courseEnrollmentChart = analyticsData?.courseEnrollmentChart || [];
  const quizPerformanceChart = analyticsData?.quizPerformanceChart || [];
  const recentActivity = analyticsData?.recentActivity || [];

  const kpiCards = [
    {
      label: "Total Courses",
      value: summary.totalCourses,
      meta: `${summary.publishedCourses} published • ${summary.draftCourses} draft`,
      icon: BookOpen,
      tone: "text-brand-600 bg-brand-50",
    },
    {
      label: "Enrolled Students",
      value: summary.totalStudentsEnrolled,
      meta: `${summary.totalEnrollments} total course enrollments`,
      icon: Users,
      tone: "text-emerald-600 bg-emerald-50",
    },
    {
      label: "RAG Quizzes",
      value: summary.totalQuizzes,
      meta: `${summary.publishedQuizzes} live • ${summary.pendingReviewQuizzes} draft`,
      icon: Sparkles,
      tone: "text-violet-600 bg-violet-50",
    },
    {
      label: "Avg Quiz Score",
      value: summary.totalAttempts > 0 ? `${summary.averageQuizScore}%` : "—",
      meta: `${summary.totalAttempts} student attempts graded`,
      icon: Award,
      tone: "text-amber-600 bg-amber-50",
    },
  ];

  const getActivityIcon = (activityType) => {
    if (activityType === "enrollment") {
      return <UserPlus className="h-4 w-4 text-emerald-600" />;
    }
    if (activityType === "attempt") {
      return <ClipboardCheck className="h-4 w-4 text-brand-600" />;
    }
    return <FileCheck2 className="h-4 w-4 text-violet-600" />;
  };

  return (
    <DashboardLayout
      navigationItems={INSTRUCTOR_NAVIGATION_ITEMS}
      pageTitle="Instructor Dashboard"
    >
      <div className="space-y-6">
        {/* Header CTA Banner */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-card sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Welcome back, {currentUser?.name}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Live overview of your courses, student enrollments, and grounded quiz performance.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/instructor/courses"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Manage Courses
            </Link>
            <Link
              to="/instructor/ai-generator"
              className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700"
            >
              <Sparkles className="h-4 w-4" />
              Generate Quiz
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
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
                  <>
                    <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
                      {cardItem.value}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{cardItem.meta}</p>
                  </>
                )}
              </div>
            );
          })}
        </div>

        {/* Analytics Charts Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Course Enrollments Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Course Enrollments
                </h3>
                <p className="text-xs text-slate-500">
                  Active enrolled students per course
                </p>
              </div>
              <BarChart3 className="h-4 w-4 text-brand-600" />
            </div>

            {isLoading ? (
              <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
            ) : courseEnrollmentChart.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center text-sm text-slate-500">
                Create your first course to track enrollments.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={courseEnrollmentChart}
                    margin={{ top: 10, right: 10, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: "#64748B" }}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "10px",
                        borderColor: "#E2E8F0",
                        fontSize: "12px",
                      }}
                      labelFormatter={(_label, payload) =>
                        payload?.[0]?.payload?.fullTitle || "Course"
                      }
                    />
                    <Bar
                      dataKey="enrollments"
                      name="Students Enrolled"
                      fill="#4F46E5"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Quiz Performance Chart */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Quiz Average Scores
                </h3>
                <p className="text-xs text-slate-500">
                  Mean student score percentage across published quizzes
                </p>
              </div>
              <Award className="h-4 w-4 text-violet-600" />
            </div>

            {isLoading ? (
              <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
            ) : quizPerformanceChart.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-center text-sm text-slate-500">
                Publish a quiz to visualize student performance.
              </div>
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={quizPerformanceChart}
                    margin={{ top: 10, right: 10, left: -18, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748B" }} />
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
                      formatter={(value) => [`${value}%`, "Avg Score"]}
                      labelFormatter={(_label, payload) =>
                        payload?.[0]?.payload?.fullTitle || "Quiz"
                      }
                    />
                    <Bar
                      dataKey="averageScore"
                      name="Average Score"
                      fill="#7C3AED"
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity Feed */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Recent Activity
              </h3>
              <p className="text-xs text-slate-500">
                Latest student enrollments, quiz attempts, and quiz updates
              </p>
            </div>
            <Activity className="h-4 w-4 text-slate-400" />
          </div>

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
              No recent enrollments or quiz attempts yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentActivity.map((activityItem) => (
                <div
                  key={activityItem.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-50 ring-1 ring-slate-200">
                      {getActivityIcon(activityItem.type)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {activityItem.title}
                      </p>
                      <p className="truncate text-xs text-slate-500">
                        {activityItem.subtitle}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs text-slate-400">
                    {formatShortDate(activityItem.timestamp)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
