/**
 * @AUTHOR: Garima Mittal
 * @FILE: ProtectedRoute.jsx
 * @RESPONSIBILITY: Guards authenticated and role-specific frontend routes against unauthorized navigation.
 * @DEPENDENCIES: react-router-dom, AuthContext, LoadingScreen
 */

import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import LoadingScreen from "./LoadingScreen";

export default function ProtectedRoute({ allowedRoles = [], children }) {
  const { currentUser, isAuthenticated, isInitializingSession } = useAuth();
  const currentLocation = useLocation();

  if (isInitializingSession) {
    return <LoadingScreen message="Verifying your session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: currentLocation }} replace />;
  }

  // Redirect users back to their own role dashboard if they attempt to open another role's area.
  if (allowedRoles.length > 0 && !allowedRoles.includes(currentUser.role)) {
    const fallbackRoute =
      currentUser.role === "instructor" ? "/instructor/dashboard" : "/student/dashboard";
    return <Navigate to={fallbackRoute} replace />;
  }

  return children;
}
