/**
 * @AUTHOR: Garima Mittal
 * @FILE: studentNavigation.js
 * @RESPONSIBILITY: Defines shared sidebar navigation items for the LearnSphere Student Portal.
 * @DEPENDENCIES: lucide-react
 */

import { LayoutDashboard, Compass } from "lucide-react";

export const STUDENT_NAVIGATION_ITEMS = [
  { label: "Dashboard", to: "/student/dashboard", icon: LayoutDashboard },
  { label: "Course Catalog", to: "/student/catalog", icon: Compass },
];
