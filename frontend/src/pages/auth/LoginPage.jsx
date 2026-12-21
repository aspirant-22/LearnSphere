/**
 * @AUTHOR: Garima Mittal
 * @FILE: LoginPage.jsx
 * @RESPONSIBILITY: Renders the LearnSphere sign-in screen with Zod form validation and 1-Click Demo Persona switcher buttons.
 * @DEPENDENCIES: react, react-router-dom, react-hook-form, @hookform/resolvers/zod, zod, lucide-react, AuthContext, BrandLogo
 */

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, GraduationCap, ShieldCheck, BookOpenCheck, AlertCircle } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import BrandLogo from "../../components/common/BrandLogo";

const loginFormSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(1, "Password is required."),
});

const DEMO_PERSONAS = [
  {
    id: "demo-instructor",
    label: "Demo Instructor",
    subtitle: "Dr. Garima Mittal",
    email: "instructor@learnsphere.ai",
    password: "Instructor@123",
    role: "instructor",
    icon: BookOpenCheck,
  },
  {
    id: "demo-student-1",
    label: "Student 1",
    subtitle: "Aarav Sharma",
    email: "student1@learnsphere.ai",
    password: "Student@123",
    role: "student",
    icon: GraduationCap,
  },
  {
    id: "demo-student-2",
    label: "Student 2",
    subtitle: "Priya Nair",
    email: "student2@learnsphere.ai",
    password: "Student@123",
    role: "student",
    icon: GraduationCap,
  },
];

export default function LoginPage() {
  const { signInWithCredentials } = useAuth();
  const navigate = useNavigate();
  const [serverErrorMessage, setServerErrorMessage] = useState("");
  const [isSubmittingDemoId, setIsSubmittingDemoId] = useState("");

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

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Left Brand Panel */}
      <div className="hidden w-[46%] flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <BrandLogo compact />
          <span className="text-lg font-bold tracking-tight">LearnSphere</span>
        </div>

        <div className="max-w-md space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-200">
            <ShieldCheck className="h-3.5 w-3.5" />
            Grounded RAG Assessment Engine
          </div>
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Turn Study Materials into Smarter Learning.
          </h1>
          <p className="text-sm leading-relaxed text-slate-300">
            Upload PDF or DOCX lecture notes, generate citation-backed quizzes with
            Gemini AI, enforce human-in-the-loop review, and deliver secure assessments
            with backend-only grading.
          </p>
          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-sm font-semibold text-white">Source Citations</p>
              <p className="mt-1 text-xs text-slate-400">
                Every question links back to verified chunk IDs and page ranges.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-sm font-semibold text-white">Zero Leaks</p>
              <p className="mt-1 text-xs text-slate-400">
                Private uploads and answer-key stripping protect every exam.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          © {new Date().getFullYear()} LearnSphere. Built with React, Express, MongoDB &amp; Gemini AI.
        </p>
      </div>

      {/* Right Sign-In Form */}
      <div className="flex flex-1 items-center justify-center px-6 py-12">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden">
            <BrandLogo />
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Welcome back
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Sign in to your LearnSphere workspace or launch a 1-click demo persona.
          </p>

          {/* 1-Click Demo Persona Switcher */}
          <div className="mt-6 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {DEMO_PERSONAS.map((persona) => {
              const IconComponent = persona.icon;
              const isPersonaLoading = isSubmittingDemoId === persona.id;
              return (
                <button
                  key={persona.id}
                  type="button"
                  disabled={Boolean(isSubmittingDemoId) || isSubmitting}
                  onClick={() => handleDemoPersonaLogin(persona)}
                  className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-left shadow-card transition-all hover:border-brand-300 hover:bg-brand-50/40 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                    <IconComponent className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-slate-900">
                      {isPersonaLoading ? "Signing in..." : persona.label}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">{persona.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Or continue with email
            </span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          {serverErrorMessage && (
            <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{serverErrorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(handleLoginSubmit)} className="space-y-4">
            <div>
              <label
                htmlFor="login-email"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                placeholder="you@university.edu"
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                {...register("email")}
              />
              {errors.email && (
                <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
                {...register("password")}
              />
              {errors.password && (
                <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting || Boolean(isSubmittingDemoId)}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? "Signing in..." : "Sign in"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Don&apos;t have an account?{" "}
            <Link
              to="/register"
              className="font-semibold text-brand-600 hover:text-brand-700"
            >
              Create account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
