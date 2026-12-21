/**
 * @AUTHOR: Garima Mittal
 * @FILE: StudentDashboardPage.jsx
 * @RESPONSIBILITY: Initial Student Portal shell confirming role-based access and preparing the catalog/quiz engine.
 * @DEPENDENCIES: lucide-react, DashboardLayout, AuthContext
 */

import { LayoutDashboard, BookOpen, ClipboardCheck, Award } from "lucide-react";
import DashboardLayout from "../../layouts/DashboardLayout";
import { useAuth } from "../../context/AuthContext";

const STUDENT_NAVIGATION_ITEMS = [
  { label: "Dashboard", to: "/student/dashboard", icon: LayoutDashboard },
];

export default function StudentDashboardPage() {
  const { currentUser } = useAuth();

  return (
    <DashboardLayout
      navigationItems={STUDENT_NAVIGATION_ITEMS}
      pageTitle="Student Dashboard"
    >
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-card">
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          Welcome, {currentUser?.name}
        </h2>
        <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
          Your LearnSphere student workspace is authenticated and protected by backend
          RBAC. Course catalog, authorized study materials, and the backend-graded quiz
          engine connect here in Milestone 6.
        </p>

        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { label: "Enrolled Courses", value: "0", icon: BookOpen },
            { label: "Quizzes Attempted", value: "0", icon: ClipboardCheck },
            { label: "Average Score", value: "—", icon: Award },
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
