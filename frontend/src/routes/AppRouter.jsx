/**
 * @AUTHOR: Garima Mittal
 * @FILE: AppRouter.jsx
 * @RESPONSIBILITY: Declares public, instructor-only, and student-only routes with automatic role-based redirects.
 * @DEPENDENCIES: react-router-dom, AuthContext, ProtectedRoute, LoginPage, RegisterPage, InstructorDashboardPage, StudentDashboardPage
 */

import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import ProtectedRoute from "../components/common/ProtectedRoute";
import LoginPage from "../pages/auth/LoginPage";
import RegisterPage from "../pages/auth/RegisterPage";
import InstructorDashboardPage from "../pages/instructor/InstructorDashboardPage";
import InstructorCoursesPage from "../pages/instructor/InstructorCoursesPage";
import InstructorCourseDetailPage from "../pages/instructor/InstructorCourseDetailPage";
import InstructorQuizGeneratorPage from "../pages/instructor/InstructorQuizGeneratorPage";
import InstructorQuizReviewPage from "../pages/instructor/InstructorQuizReviewPage";
import StudentDashboardPage from "../pages/student/StudentDashboardPage";
import StudentCatalogPage from "../pages/student/StudentCatalogPage";
import StudentCourseDetailPage from "../pages/student/StudentCourseDetailPage";
import StudentQuizAttemptPage from "../pages/student/StudentQuizAttemptPage";

function RootRedirect() {
  const { currentUser, isAuthenticated, isInitializingSession } = useAuth();
  if (isInitializingSession) {
    return null;
  }
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return (
    <Navigate
      to={
        currentUser.role === "instructor"
          ? "/instructor/dashboard"
          : "/student/dashboard"
      }
      replace
    />
  );
}

export default function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />

      <Route
        path="/instructor/dashboard"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <InstructorDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/instructor/courses"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <InstructorCoursesPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/instructor/courses/:id"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <InstructorCourseDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/instructor/ai-generator"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <InstructorQuizGeneratorPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/instructor/quizzes/:id"
        element={
          <ProtectedRoute allowedRoles={["instructor"]}>
            <InstructorQuizReviewPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/student/dashboard"
        element={
          <ProtectedRoute allowedRoles={["student"]}>
            <StudentDashboardPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/student/catalog"
        element={
          <ProtectedRoute allowedRoles={["student"]}>
            <StudentCatalogPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/student/courses/:id"
        element={
          <ProtectedRoute allowedRoles={["student"]}>
            <StudentCourseDetailPage />
          </ProtectedRoute>
        }
      />

      <Route
        path="/student/quizzes/:id/attempt"
        element={
          <ProtectedRoute allowedRoles={["student"]}>
            <StudentQuizAttemptPage mode="attempt" />
          </ProtectedRoute>
        }
      />

      <Route
        path="/student/attempts/:attemptId"
        element={
          <ProtectedRoute allowedRoles={["student"]}>
            <StudentQuizAttemptPage mode="review" />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  );
}
