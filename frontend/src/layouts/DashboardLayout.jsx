/**
 * @AUTHOR: Garima Mittal
 * @FILE: DashboardLayout.jsx
 * @RESPONSIBILITY: Provides the responsive Stitch-styled SaaS sidebar and topbar shell shared by Instructor and Student portals.
 * @DEPENDENCIES: react, react-router-dom, lucide-react, AuthContext, BrandLogo, mediaAssets
 */

import { useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import { LogOut, Menu, X, ChevronRight, ShieldCheck } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import BrandLogo from "../components/common/BrandLogo";
import { SafeImage, getInitials, getUserAvatarUrl } from "../utils/mediaAssets";

export default function DashboardLayout({ navigationItems = [], pageTitle = "", children }) {
  const { currentUser, signOutCurrentUser } = useAuth();
  const navigate = useNavigate();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const handleSignOut = async () => {
    await signOutCurrentUser();
    navigate("/login", { replace: true });
  };

  const isInstructorRole = currentUser?.role === "instructor";
  const roleBadgeLabel = isInstructorRole ? "INSTRUCTOR RBAC" : "STUDENT PORTAL";

  const userInitials = getInitials(currentUser?.name || "U");
  const userAvatarUrl = getUserAvatarUrl(currentUser);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-light-surface-container-lowest p-gutter-md">
      <div className="flex flex-col gap-gutter-lg">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-gutter-sm py-gutter-xs">
          <BrandLogo />
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(false)}
            className="rounded-md p-1.5 text-light-on-surface-variant hover:bg-light-surface-container lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Sidebar navigation" className="flex flex-col gap-gutter-xs">
          {navigationItems.map((navItem) => {
            const IconComponent = navItem.icon;
            return (
              <NavLink
                key={navItem.to}
                to={navItem.to}
                onClick={() => setIsMobileSidebarOpen(false)}
                className={({ isActive }) =>
                  `group flex items-center justify-between rounded-md px-gutter-sm py-gutter-sm text-label-md font-label transition-colors duration-state-change ease-state-change ${
                    isActive
                      ? "bg-light-primary-container text-light-on-primary-container"
                      : "text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-on-surface"
                  }`
                }
              >
                <span className="flex items-center gap-gutter-sm">
                  <IconComponent className="h-[18px] w-[18px] shrink-0" />
                  <span>{navItem.label}</span>
                </span>
                <ChevronRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-60" />
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom Guardrail Status & Account Controls */}
      <div className="flex flex-col gap-gutter-sm">
        <div className="flex flex-col gap-gutter-xs rounded-lg border border-light-outline-variant bg-light-surface-container-low p-gutter-md">
          <div className="flex items-center gap-gutter-xs text-light-primary">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span className="font-label text-label-md text-light-on-surface">
              {isInstructorRole ? "RAG Guardrails Active" : "Tamper-Safe Portal"}
            </span>
          </div>
          <p className="font-mono text-mono-sm text-light-on-surface-variant">
            {isInstructorRole ? "min_sim: 0.45 • Zod ON" : "Backend-Graded • Zero Leaks"}
          </p>
        </div>

        <div className="border-t border-light-outline-variant pt-gutter-sm">
          <div className="mb-gutter-sm flex items-center gap-gutter-sm rounded-md bg-light-surface-container-low px-gutter-sm py-gutter-sm">
            <SafeImage
              src={userAvatarUrl}
              alt={currentUser?.name || "User avatar"}
              className="h-8 w-8 shrink-0 rounded-full border border-light-outline-variant object-cover"
              fallbackText={userInitials}
              fallbackClassName="h-8 w-8 shrink-0 rounded-full text-xs"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate font-label text-label-md text-light-on-surface">
                {currentUser?.name}
              </p>
              <p className="truncate font-mono text-[11px] text-light-on-surface-variant">
                {currentUser?.email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center justify-center gap-gutter-sm rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-sm font-label text-label-md text-light-on-surface-variant transition-colors duration-state-change ease-state-change hover:border-red-200 hover:bg-red-50 hover:text-light-error"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-light-surface text-light-on-surface">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-light-outline-variant bg-light-surface-container-lowest lg:fixed lg:inset-y-0 lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {isMobileSidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] border-r border-light-outline-variant bg-light-surface-container-lowest shadow-elevated">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-gutter-md border-b border-light-outline-variant bg-light-surface-container-lowest/95 px-gutter-md backdrop-blur sm:px-gutter-lg lg:px-gutter-xl">
          <div className="flex min-w-0 items-center gap-gutter-md">
            <button
              type="button"
              onClick={() => setIsMobileSidebarOpen(true)}
              className="rounded-md border border-light-outline-variant p-2 text-light-on-surface-variant hover:bg-light-surface-container lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="truncate font-headline text-headline-md text-light-on-surface">
              {pageTitle}
            </h1>
            <span
              role="status"
              className={`hidden shrink-0 items-center rounded-full px-gutter-sm py-gutter-xs font-label text-[11px] tracking-wide sm:inline-flex ${
                isInstructorRole
                  ? "bg-light-surface-variant text-light-on-primary-container"
                  : "bg-light-tertiary-container text-light-on-tertiary-container"
              }`}
            >
              {roleBadgeLabel}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-gutter-sm border-l border-light-outline-variant pl-gutter-md">
            <SafeImage
              src={userAvatarUrl}
              alt={currentUser?.name || "User avatar"}
              className="h-8 w-8 shrink-0 rounded-full border border-light-outline-variant object-cover"
              fallbackText={userInitials}
              fallbackClassName="h-8 w-8 shrink-0 rounded-full text-xs"
            />
            <div className="hidden flex-col sm:flex">
              <span className="font-label text-label-md text-light-on-surface">
                {currentUser?.name}
              </span>
              <span className="font-mono text-[11px] text-light-on-surface-variant">
                {currentUser?.email}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto flex w-full max-w-[1280px] flex-1 flex-col gap-gutter-lg px-gutter-md py-gutter-lg sm:px-gutter-lg lg:px-gutter-xl">
          {children}
        </main>
      </div>
    </div>
  );
}
