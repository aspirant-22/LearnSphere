/**
 * @AUTHOR: Garima Mittal
 * @FILE: InstructorDashboardPage.jsx
 * @RESPONSIBILITY: Renders live instructor analytics KPI cards, Recharts enrollment and quiz performance visualizations, and recent activity feed.
 * @DEPENDENCIES: react, react-router-dom, lucide-react, recharts, DashboardLayout, AuthContext, studentService, formatters, mediaAssets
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
import { MEDIA_ASSETS, SafeImage } from "../../utils/mediaAssets";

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
      tone: "bg-light-primary-container text-light-primary",
      metaTone: "text-light-on-surface-variant",
    },
    {
      label: "Enrolled Students",
      value: summary.totalStudentsEnrolled,
      meta: `${summary.totalEnrollments} enrollments`,
      icon: Users,
      tone: "bg-light-tertiary-container text-light-tertiary",
      metaTone: "text-light-tertiary",
    },
    {
      label: "RAG Quizzes",
      value: summary.totalQuizzes,
      meta: `${summary.publishedQuizzes} live • ${summary.pendingReviewQuizzes} draft`,
      icon: Sparkles,
      tone: "bg-light-secondary-container text-light-secondary",
      metaTone: "text-light-secondary",
    },
    {
      label: "Avg Quiz Score",
      value: summary.totalAttempts > 0 ? `${summary.averageQuizScore}%` : "—",
      meta: `${summary.totalAttempts} graded`,
      icon: Award,
      tone: "bg-light-tertiary-container text-light-tertiary",
      metaTone: "text-light-on-surface-variant",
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
      <div className="flex flex-col gap-gutter-lg">
        {/* Stitch Indigo Hero Welcome Banner with Photographic Workspace */}
        <section
          aria-label="Welcome banner"
          className="flex flex-col items-center justify-between gap-gutter-lg overflow-hidden rounded-lg border border-light-primary/20 bg-light-primary-container p-gutter-lg md:flex-row"
        >
          <div className="flex max-w-xl flex-col gap-gutter-xs">
            <span className="font-mono text-mono-sm uppercase text-light-primary">
              WELCOME BACK, {currentUser?.name || "INSTRUCTOR"}
            </span>
            <h2 className="font-headline text-headline-lg text-light-on-primary-container">
              Turn Study Materials into Smarter Learning
            </h2>
            <p className="font-body text-body-md text-light-on-primary-container/90">
              {summary.pendingReviewQuizzes > 0
                ? `${summary.pendingReviewQuizzes} draft ${
                    summary.pendingReviewQuizzes === 1 ? "quiz is" : "quizzes are"
                  } awaiting human-in-the-loop citation review before publishing to students.`
                : "Live overview of your published courses, student enrollments, and grounded quiz performance."}
            </p>
            <div className="mt-gutter-sm flex flex-wrap gap-gutter-sm">
              <Link
                to="/instructor/courses"
                className="inline-flex items-center gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-label text-label-md text-light-on-surface transition-colors duration-state-change hover:bg-light-surface-container"
              >
                Manage Courses
              </Link>
              <Link
                to="/instructor/ai-generator"
                className="inline-flex items-center gap-gutter-xs rounded-md border border-light-primary bg-light-primary px-gutter-md py-gutter-sm font-label text-label-md text-light-on-primary transition-colors duration-state-change hover:bg-brand-700"
              >
                <Sparkles className="h-4 w-4" />
                Generate AI Quiz
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="relative h-36 w-full shrink-0 overflow-hidden rounded-md border border-light-primary/20 bg-slate-900 shadow-card md:w-72">
            <SafeImage
              src={MEDIA_ASSETS.instructorBanner}
              alt="Modern AI and tech study workspace"
              loading="eager"
              className="h-full w-full object-cover"
              fallbackText="AI"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-indigo-950/60 via-transparent to-violet-900/20" />
            <span className="absolute bottom-2.5 left-2.5 rounded-full border border-white/25 bg-slate-950/65 px-2.5 py-0.5 font-mono text-[10px] text-white backdrop-blur-sm">
              RAG • Zod Verified
            </span>
          </div>
        </section>

        {errorMessage && (
          <div className="rounded-lg border border-red-200 bg-light-error-container px-4 py-3 text-sm text-light-on-error-container">
            {errorMessage}
          </div>
        )}

        {/* 4 Compact KPI Stat Cards */}
        <section
          aria-label="Key performance indicators"
          className="grid grid-cols-1 gap-gutter-md sm:grid-cols-2 xl:grid-cols-4"
        >
          {kpiCards.map((cardItem) => {
            const IconComponent = cardItem.icon;
            return (
              <article
                key={cardItem.label}
                className="flex flex-col gap-gutter-sm rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg"
              >
                <div className="flex items-center justify-between gap-gutter-xs">
                  <span className="truncate font-label text-label-md text-light-on-surface-variant">
                    {cardItem.label}
                  </span>
                  <span
                    className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${cardItem.tone}`}
                  >
                    <IconComponent className="h-[18px] w-[18px]" />
                  </span>
                </div>
                {isLoading ? (
                  <div className="h-8 w-20 animate-pulse rounded bg-light-surface-container" />
                ) : (
                  <div className="flex items-baseline justify-between gap-gutter-sm">
                    <span className="font-display text-headline-lg text-light-on-surface tabular-nums">
                      {cardItem.value}
                    </span>
                    <span
                      className={`whitespace-nowrap font-mono text-[11px] ${cardItem.metaTone}`}
                    >
                      {cardItem.meta}
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </section>

        {/* Analytics Charts Grid */}
        <div className="grid grid-cols-1 gap-gutter-lg lg:grid-cols-2">
          {/* Course Enrollments Chart */}
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-headline text-headline-sm text-light-on-surface">
                  Course Enrollments
                </h3>
                <p className="font-body text-[13px] text-light-on-surface-variant">
                  Active enrolled students per course
                </p>
              </div>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-light-primary-container text-light-primary">
                <BarChart3 className="h-4 w-4" />
              </span>
            </div>

            {isLoading ? (
              <div className="h-64 animate-pulse rounded-md bg-light-surface-container" />
            ) : courseEnrollmentChart.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-md border border-dashed border-light-outline-variant bg-light-surface-container-low text-center font-body text-body-md text-light-on-surface-variant">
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
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: "#475569" }}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "8px",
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
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Quiz Performance Chart */}
          <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="font-headline text-headline-sm text-light-on-surface">
                  Quiz Average Scores
                </h3>
                <p className="font-body text-[13px] text-light-on-surface-variant">
                  Mean student score percentage across published quizzes
                </p>
              </div>
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-light-secondary-container text-light-secondary">
                <Award className="h-4 w-4" />
              </span>
            </div>

            {isLoading ? (
              <div className="h-64 animate-pulse rounded-md bg-light-surface-container" />
            ) : quizPerformanceChart.length === 0 ? (
              <div className="flex h-64 flex-col items-center justify-center rounded-md border border-dashed border-light-outline-variant bg-light-surface-container-low text-center font-body text-body-md text-light-on-surface-variant">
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
                    <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#475569" }} />
                    <YAxis
                      domain={[0, 100]}
                      tick={{ fontSize: 12, fill: "#475569" }}
                      unit="%"
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "8px",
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
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity Feed */}
        <div className="rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-headline text-headline-sm text-light-on-surface">
                Recent Activity
              </h3>
              <p className="font-body text-[13px] text-light-on-surface-variant">
                Latest student enrollments, quiz attempts, and quiz updates
              </p>
            </div>
            <Activity className="h-4 w-4 text-light-outline" />
          </div>

          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((skeletonKey) => (
                <div
                  key={skeletonKey}
                  className="h-14 animate-pulse rounded-md bg-light-surface-container"
                />
              ))}
            </div>
          ) : recentActivity.length === 0 ? (
            <div className="rounded-md border border-dashed border-light-outline-variant bg-light-surface-container-low p-8 text-center font-body text-body-md text-light-on-surface-variant">
              No recent enrollments or quiz attempts yet.
            </div>
          ) : (
            <div className="divide-y divide-light-outline-variant">
              {recentActivity.map((activityItem) => (
                <div
                  key={activityItem.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-light-outline-variant bg-light-surface-container-low">
                      {getActivityIcon(activityItem.type)}
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-label text-label-md text-light-on-surface">
                        {activityItem.title}
                      </p>
                      <p className="truncate font-body text-[13px] text-light-on-surface-variant">
                        {activityItem.subtitle}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 font-mono text-mono-sm text-light-outline">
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
