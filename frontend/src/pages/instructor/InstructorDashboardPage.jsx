/**
 * @AUTHOR: Garima Mittal
 * @FILE: InstructorDashboardPage.jsx
 * @RESPONSIBILITY: Initial Instructor Portal shell confirming role-based access and preparing the course/RAG workspace.
 * @DEPENDENCIES: lucide-react, DashboardLayout, AuthContext
 */

import { Link } from "react-router-dom";
import { LayoutDashboard, BookOpen, Sparkles, CheckSquare, ArrowRight } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../context/AuthContext";

const INSTRUCTOR_NAVIGATION_ITEMS = [
  { label: "Dashboard", to: "/instructor/dashboard", icon: LayoutDashboard },
  { label: "My Courses", to: "/instructor/courses", icon: BookOpen },
  { label: "AI Quiz Generator", to: "/instructor/ai-generator", icon: Sparkles },
];

export default function InstructorDashboardPage() {
  const { currentUser } = useAuth();

  return (
    <DashboardLayout
      navigationItems={INSTRUCTOR_NAVIGATION_ITEMS}
      pageTitle="Instructor Dashboard"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Welcome, {currentUser?.name}
        </h2>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
          Your LearnSphere instructor workspace is ready. Create courses, upload
          secure private study materials, and manage student visibility.
        </p>

        <div className="mt-5">
          <Link
            to="/instructor/courses"
            className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700"
          >
            Go to My Courses
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { label: "Courses", value: "0", icon: BookOpen },
            { label: "RAG Quizzes", value: "0", icon: Sparkles },
            { label: "Pending Review", value: "0", icon: CheckSquare },
          ].map((metricCard) => {
            const IconComponent = metricCard.icon;
            return (
              <div
                key={metricCard.label}
                className="rounded-xl border border-slate-200 bg-slate-50 p-4"
              >
                <div className="flex items-center justify-between text-slate-500">
                  <span className="text-xs font-medium uppercase tracking-wide">
                    {metricCard.label}
                  </span>
                  <IconComponent className="h-4 w-4 text-brand-600" />
                </div>
                <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
                  {metricCard.value}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </DashboardLayout>
  );
}
