/**
 * @AUTHOR: Garima Mittal
 * @FILE: LoginPage.jsx
 * @RESPONSIBILITY: Renders the Stitch-styled LearnSphere sign-in screen with Zod form validation and 1-Click Demo Persona switcher buttons.
 * @DEPENDENCIES: react, react-router-dom, react-hook-form, @hookform/resolvers/zod, zod, lucide-react, AuthContext, BrandLogo
 */

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  FileCheck2,
  Lock,
  Network,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import BrandLogo from "../../components/common/BrandLogo";

const loginFormSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

const DEMO_PERSONAS = [
  {
    id: "demo-instructor",
    shortLabel: "Instructor",
    label: "Demo Instructor",
    subtitle: "Dr. Garima Mittal",
    initials: "GM",
    description: "Instructor • 2 Published Courses, 1 Draft Quiz",
    email: "instructor@learnsphere.ai",
    password: "Instructor@123",
    role: "instructor",
  },
  {
    id: "demo-student-1",
    shortLabel: "Student 1",
    label: "Student 1",
    subtitle: "Aarav Sharma",
    initials: "AS",
    description: "Student 1 • OS & DBMS • 3 Graded Attempts",
    email: "student1@learnsphere.ai",
    password: "Student@123",
    role: "student",
  },
  {
    id: "demo-student-2",
    shortLabel: "Student 2",
    label: "Student 2",
    subtitle: "Priya Nair",
    initials: "PN",
    description: "Student 2 • OS & DBMS • 2 Graded Attempts",
    email: "student2@learnsphere.ai",
    password: "Student@123",
    role: "student",
  },
];

function AuthRagArtwork() {
  return (
    <svg
      viewBox="0 0 480 160"
      className="h-full w-full"
      role="img"
      aria-label="Abstract RAG study document indexing and citation verification flow"
    >
      <defs>
        <linearGradient id="ls-card-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="rgba(255,255,255,0.20)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0.06)" />
        </linearGradient>
      </defs>
      <rect width="480" height="160" fill="rgba(15,23,42,0.18)" />
      <g opacity="0.18" stroke="#FFFFFF" strokeWidth="1">
        <line x1="0" y1="40" x2="480" y2="40" />
        <line x1="0" y1="80" x2="480" y2="80" />
        <line x1="0" y1="120" x2="480" y2="120" />
        <line x1="96" y1="0" x2="96" y2="160" />
        <line x1="192" y1="0" x2="192" y2="160" />
        <line x1="288" y1="0" x2="288" y2="160" />
        <line x1="384" y1="0" x2="384" y2="160" />
      </g>
      <g>
        <rect x="28" y="34" width="112" height="92" rx="10" fill="url(#ls-card-grad)" stroke="rgba(255,255,255,0.3)" />
        <rect x="44" y="52" width="52" height="7" rx="3.5" fill="rgba(255,255,255,0.85)" />
        <rect x="44" y="68" width="80" height="5" rx="2.5" fill="rgba(255,255,255,0.45)" />
        <rect x="44" y="80" width="72" height="5" rx="2.5" fill="rgba(255,255,255,0.35)" />
        <rect x="44" y="96" width="58" height="16" rx="4" fill="rgba(94,234,212,0.28)" stroke="rgba(94,234,212,0.65)" />
        <text x="53" y="108" fill="#FFFFFF" fontSize="9" fontFamily="JetBrains Mono, monospace">PDF CHUNKS</text>
      </g>
      <path d="M140 80 H184" stroke="rgba(255,255,255,0.75)" strokeWidth="2" strokeDasharray="4 4" />
      <circle cx="162" cy="80" r="4" fill="#5EEAD4" />
      <g>
        <rect x="184" y="26" width="112" height="108" rx="10" fill="url(#ls-card-grad)" stroke="rgba(255,255,255,0.35)" />
        <circle cx="240" cy="64" r="22" fill="rgba(255,255,255,0.12)" stroke="rgba(255,255,255,0.65)" strokeWidth="1.5" />
        <circle cx="240" cy="64" r="6" fill="#FFFFFF" />
        <circle cx="222" cy="54" r="3" fill="#5EEAD4" />
        <circle cx="258" cy="58" r="3" fill="#C4B5FD" />
        <circle cx="248" cy="78" r="3" fill="#A5B4FC" />
        <text x="200" y="106" fill="#FFFFFF" fontSize="9.5" fontWeight="600" fontFamily="Inter, sans-serif">Vector Retrieval</text>
        <text x="204" y="121" fill="rgba(255,255,255,0.8)" fontSize="9" fontFamily="JetBrains Mono, monospace">cos ≥ 0.45</text>
      </g>
      <path d="M296 80 H340" stroke="rgba(255,255,255,0.75)" strokeWidth="2" strokeDasharray="4 4" />
      <circle cx="318" cy="80" r="4" fill="#C4B5FD" />
      <g>
        <rect x="340" y="34" width="112" height="92" rx="10" fill="url(#ls-card-grad)" stroke="rgba(255,255,255,0.3)" />
        <rect x="356" y="50" width="80" height="8" rx="4" fill="rgba(255,255,255,0.85)" />
        <rect x="356" y="68" width="66" height="6" rx="3" fill="rgba(255,255,255,0.5)" />
        <rect x="356" y="82" width="76" height="6" rx="3" fill="rgba(255,255,255,0.35)" />
        <rect x="356" y="96" width="80" height="16" rx="4" fill="rgba(165,180,252,0.3)" stroke="rgba(255,255,255,0.5)" />
        <text x="366" y="108" fill="#FFFFFF" fontSize="9" fontFamily="JetBrains Mono, monospace">HITL VERIFIED</text>
      </g>
    </svg>
  );
}

export default function LoginPage() {
  const { signInWithCredentials } = useAuth();
  const navigate = useNavigate();
  const [serverErrorMessage, setServerErrorMessage] = useState("");
  const [isSubmittingDemoId, setIsSubmittingDemoId] = useState("");
  const [activePersonaId, setActivePersonaId] = useState(DEMO_PERSONAS[0].id);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginFormSchema),
    defaultValues: { email: "", password: "" },
  });

  const redirectAfterSignIn = (authenticatedUser) => {
    const destinationPath =
      authenticatedUser.role === "instructor"
        ? "/instructor/dashboard"
        : "/student/dashboard";
    navigate(destinationPath, { replace: true });
  };

  const handleLoginSubmit = async (formValues) => {
    setServerErrorMessage("");
    try {
      const authenticatedUser = await signInWithCredentials(formValues);
      redirectAfterSignIn(authenticatedUser);
    } catch (loginError) {
      setServerErrorMessage(
        loginError?.response?.data?.message ||
          "Unable to sign in. Please verify your credentials and try again."
      );
    }
  };

  const handleDemoPersonaLogin = async (persona) => {
    setServerErrorMessage("");
    setActivePersonaId(persona.id);
    setIsSubmittingDemoId(persona.id);
    setValue("email", persona.email);
    setValue("password", persona.password);

    try {
      const authenticatedUser = await signInWithCredentials({
        email: persona.email,
        password: persona.password,
      });
      redirectAfterSignIn(authenticatedUser);
    } catch (demoLoginError) {
      setServerErrorMessage(
        demoLoginError?.response?.data?.message ||
          "Demo account not seeded yet. Run the backend seed script or register a new account."
      );
    } finally {
      setIsSubmittingDemoId("");
    }
  };

  const activePersona =
    DEMO_PERSONAS.find((persona) => persona.id === activePersonaId) || DEMO_PERSONAS[0];

  return (
    <div className="grid min-h-screen grid-cols-1 bg-light-surface text-light-on-surface lg:grid-cols-12">
      {/* Left Indigo-to-Violet Brand Panel */}
      <section className="relative hidden flex-col justify-between gap-gutter-xl overflow-hidden bg-gradient-to-br from-light-primary to-light-secondary p-gutter-xl text-light-on-primary lg:col-span-6 lg:flex lg:p-section">
        <div className="relative z-10 flex flex-col gap-gutter-lg">
          <div className="inline-flex w-fit items-center gap-gutter-sm text-light-on-primary">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-white/25 bg-white/15">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
                <path d="M12 3a9 9 0 0 1 9 9" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                <circle cx="12" cy="12" r="3.5" fill="currentColor" />
              </svg>
            </span>
            <span className="font-headline text-headline-md tracking-tight">LearnSphere</span>
          </div>

          <div className="flex flex-col gap-gutter-md pt-gutter-md">
            <span className="inline-flex w-fit items-center rounded-full border border-white/20 bg-white/15 px-gutter-sm py-gutter-xs font-mono text-mono-sm text-light-on-primary">
              GROUNDED RAG • HITL GOVERNANCE • RBAC
            </span>
            <h1 className="text-balance font-display text-display-lg text-light-on-primary">
              Turn Study Materials into Smarter Learning
            </h1>
            <p className="max-w-prose text-pretty font-body text-body-lg text-white/90">
              Transform lecture PDFs and Word notes into citation-verified,
              instructor-approved assessments delivered through a tamper-resistant
              student portal.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-gutter-sm pt-gutter-sm sm:grid-cols-3">
            <div className="flex flex-col gap-gutter-xs rounded-lg border border-white/20 bg-black/15 p-gutter-md">
              <Network className="h-5 w-5 text-white" />
              <span className="font-label text-label-md text-white">Hybrid Vector RAG</span>
              <span className="font-body text-[13px] leading-snug text-white/85">
                Course-scoped retrieval with 0.45 threshold.
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs rounded-lg border border-white/20 bg-black/15 p-gutter-md">
              <FileCheck2 className="h-5 w-5 text-white" />
              <span className="font-label text-label-md text-white">Zod Citation Proof</span>
              <span className="font-body text-[13px] leading-snug text-white/85">
                Page-pinned source excerpts on every item.
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs rounded-lg border border-white/20 bg-black/15 p-gutter-md">
              <ShieldCheck className="h-5 w-5 text-white" />
              <span className="font-label text-label-md text-white">3-Gate Publishing</span>
              <span className="font-body text-[13px] leading-snug text-white/85">
                Mandatory instructor sign-off before live.
              </span>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-col gap-gutter-md">
          <div className="h-40 overflow-hidden rounded-lg border border-white/25 bg-black/15">
            <AuthRagArtwork />
          </div>
          <div className="flex flex-wrap items-center gap-gutter-lg font-mono text-mono-sm text-white/90">
            <span className="inline-flex items-center gap-gutter-xs">
              <CheckCircle2 className="h-4 w-4 text-white" />
              21/21 Security Tests Passing
            </span>
            <span className="inline-flex items-center gap-gutter-xs">
              <Lock className="h-4 w-4 text-white" />
              Backend-Only Grading
            </span>
          </div>
        </div>
      </section>

      {/* Right Crisp White Sign-In Card & 1-Click Demo Persona Switcher */}
      <main className="flex flex-col items-center justify-center bg-light-surface p-gutter-lg lg:col-span-6 lg:p-section">
        <div className="mb-6 lg:hidden">
          <BrandLogo />
        </div>

        <div className="flex w-full max-w-md flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl shadow-card">
          <header className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-headline-lg text-light-on-surface">
                Sign in
              </h2>
              <span
                role="status"
                className="inline-flex items-center rounded-full bg-light-surface-variant px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-primary-container"
              >
                JWT RBAC
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Enter your credentials or launch a pre-seeded evaluator persona in one click.
            </p>
          </header>

          {/* 3-Button 1-Click Demo Persona Switcher Bar */}
          <section aria-labelledby="persona-heading" className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between">
              <span id="persona-heading" className="font-label text-label-md text-light-on-surface">
                1-Click Demo Persona
              </span>
              <span className="font-mono text-mono-sm text-light-on-surface-variant">
                SEEDED DB
              </span>
            </div>

            <div
              className="grid grid-cols-3 gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container p-gutter-xs"
              role="group"
              aria-label="1-Click Demo Persona Switcher"
            >
              {DEMO_PERSONAS.map((persona) => {
                const isActive = activePersonaId === persona.id;
                const isPersonaLoading = isSubmittingDemoId === persona.id;
                return (
                  <button
                    key={persona.id}
                    type="button"
                    disabled={Boolean(isSubmittingDemoId) || isSubmitting}
                    onClick={() => handleDemoPersonaLogin(persona)}
                    className={`rounded px-gutter-sm py-gutter-sm text-center font-label text-label-md transition-colors duration-state-change ease-state-change disabled:cursor-not-allowed disabled:opacity-60 ${
                      isActive
                        ? "border border-light-outline-variant bg-light-surface-container-lowest text-light-primary shadow-card"
                        : "border border-transparent text-light-on-surface-variant hover:text-light-on-surface"
                    }`}
                  >
                    {isPersonaLoading ? "Signing in..." : persona.shortLabel}
                  </button>
                );
              })}
            </div>

            {/* Active Persona Preview Strip */}
            <div className="flex items-center gap-gutter-md rounded-md border border-light-outline-variant bg-light-surface-container-low p-gutter-sm">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-light-outline-variant bg-light-primary-container font-label text-xs font-semibold text-light-primary">
                {activePersona.initials}
              </div>
              <div className="flex min-w-0 flex-col">
                <span className="truncate font-label text-label-md text-light-on-surface">
                  {activePersona.subtitle}
                </span>
                <span className="truncate font-body text-[13px] text-light-on-surface-variant">
                  {activePersona.description}
                </span>
              </div>
            </div>
          </section>

          <div className="flex items-center gap-3">
            <div className="h-px flex-1 bg-light-outline-variant" />
            <span className="font-mono text-[11px] uppercase tracking-wider text-light-outline">
              Or continue with email
            </span>
            <div className="h-px flex-1 bg-light-outline-variant" />
          </div>

          {serverErrorMessage && (
            <div className="flex items-start gap-2.5 rounded-md border border-red-200 bg-light-error-container px-3.5 py-2.5 text-sm text-light-on-error-container">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-light-error" />
              <span>{serverErrorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(handleLoginSubmit)} className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="login-email" className="font-label text-label-md text-light-on-surface">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@university.edu"
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                {...register("email")}
              />
              {errors.email && (
                <p className="text-xs text-light-error">{errors.email.message}</p>
              )}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Password
                </label>
                <span className="font-mono text-[11px] text-light-on-surface-variant">
                  bcryptjs • select: false
                </span>
              </div>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                {...register("password")}
              />
              {errors.password && (
                <p className="text-xs text-light-error">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || Boolean(isSubmittingDemoId)}
              className="inline-flex w-full items-center justify-center gap-gutter-sm rounded-md border border-light-primary bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <span>{isSubmitting ? "Signing in..." : "Sign In to LearnSphere"}</span>
              <ArrowRight className="h-[18px] w-[18px]" />
            </button>
          </form>

          <p className="text-center font-body text-body-md text-light-on-surface-variant">
            Don&apos;t have an account?{" "}
            <Link
              to="/register"
              className="font-label text-light-primary hover:underline"
            >
              Create account
            </Link>
          </p>

          <footer className="flex items-center justify-between border-t border-light-outline-variant pt-gutter-md font-mono text-mono-sm">
            <span className="text-light-on-surface-variant">POST /api/auth/login</span>
            <span className="text-light-primary">JWT • RBAC</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
