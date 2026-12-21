/**
 * @AUTHOR: Garima Mittal
 * @FILE: RegisterPage.jsx
 * @RESPONSIBILITY: Renders the Stitch-styled LearnSphere account registration form with role selection and Zod validation.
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
  GraduationCap,
  BookOpenCheck,
  ShieldCheck,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import BrandLogo from "../../components/common/BrandLogo";

const registerFormSchema = z.object({
  name: z.string().trim().min(2, "Full name must be at least 2 characters."),
  email: z.string().trim().email("Please enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters long."),
  role: z.enum(["instructor", "student"]),
});

export default function RegisterPage() {
  const { registerNewAccount } = useAuth();
  const navigate = useNavigate();
  const [serverErrorMessage, setServerErrorMessage] = useState("");

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "student",
    },
  });

  const selectedRole = watch("role");

  const handleRegistrationSubmit = async (formValues) => {
    setServerErrorMessage("");
    try {
      const createdUser = await registerNewAccount(formValues);
      const destinationPath =
        createdUser.role === "instructor"
          ? "/instructor/dashboard"
          : "/student/dashboard";
      navigate(destinationPath, { replace: true });
    } catch (registrationError) {
      setServerErrorMessage(
        registrationError?.response?.data?.message ||
          "Could not create your account. Please try again."
      );
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-light-surface text-light-on-surface lg:grid-cols-12">
      {/* Left Indigo-to-Violet Brand Panel */}
      <section className="relative hidden flex-col justify-between gap-gutter-xl overflow-hidden bg-gradient-to-br from-light-primary to-light-secondary p-gutter-xl text-light-on-primary lg:col-span-6 lg:flex lg:p-section">
        <div className="flex flex-col gap-gutter-lg">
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
              ROLE-BASED ACCESS • SECURE ONBOARDING
            </span>
            <h1 className="text-balance font-display text-display-lg text-light-on-primary">
              Join the Grounded AI Learning Studio
            </h1>
            <p className="max-w-prose text-pretty font-body text-body-lg text-white/90">
              Whether you are authoring citation-backed quizzes from lecture PDFs
              or mastering courses through instant backend-graded feedback,
              LearnSphere keeps every assessment verifiable.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-gutter-sm pt-gutter-sm sm:grid-cols-2">
            <div className="flex flex-col gap-gutter-xs rounded-lg border border-white/20 bg-black/15 p-gutter-md">
              <BookOpenCheck className="h-5 w-5 text-white" />
              <span className="font-label text-label-md text-white">For Instructors</span>
              <span className="font-body text-[13px] leading-snug text-white/85">
                Upload PDFs/DOCX, generate RAG quizzes, verify citations, and publish.
              </span>
            </div>
            <div className="flex flex-col gap-gutter-xs rounded-lg border border-white/20 bg-black/15 p-gutter-md">
              <GraduationCap className="h-5 w-5 text-white" />
              <span className="font-label text-label-md text-white">For Students</span>
              <span className="font-body text-[13px] leading-snug text-white/85">
                Enroll in published courses, take assessments, and track progress charts.
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-lg font-mono text-mono-sm text-white/90">
          <span className="inline-flex items-center gap-gutter-xs">
            <ShieldCheck className="h-4 w-4 text-white" />
            Strict RBAC Isolation
          </span>
          <span className="inline-flex items-center gap-gutter-xs">
            <CheckCircle2 className="h-4 w-4 text-white" />
            Zod Schema Validation
          </span>
          <span className="inline-flex items-center gap-gutter-xs">
            <Lock className="h-4 w-4 text-white" />
            Hashed Credentials
          </span>
        </div>
      </section>

      {/* Right Crisp White Registration Card */}
      <main className="flex flex-col items-center justify-center bg-light-surface p-gutter-lg lg:col-span-6 lg:p-section">
        <div className="mb-6 lg:hidden">
          <BrandLogo />
        </div>

        <div className="flex w-full max-w-md flex-col gap-gutter-lg rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-gutter-xl shadow-card">
          <header className="flex flex-col gap-gutter-xs">
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-headline-lg text-light-on-surface">
                Create account
              </h2>
              <span
                role="status"
                className="inline-flex items-center rounded-full bg-light-surface-variant px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-primary-container"
              >
                {selectedRole === "instructor" ? "INSTRUCTOR" : "STUDENT"}
              </span>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Choose your role to get started with LearnSphere.
            </p>
          </header>

          {serverErrorMessage && (
            <div className="flex items-start gap-2.5 rounded-md border border-red-200 bg-light-error-container px-3.5 py-2.5 text-sm text-light-on-error-container">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-light-error" />
              <span>{serverErrorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit(handleRegistrationSubmit)} className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">Account role</span>
              <div className="grid grid-cols-2 gap-gutter-xs rounded-md border border-light-outline-variant bg-light-surface-container p-gutter-xs">
                {[
                  { value: "student", label: "Student", icon: GraduationCap },
                  { value: "instructor", label: "Instructor", icon: BookOpenCheck },
                ].map((roleOption) => {
                  const IconComponent = roleOption.icon;
                  const isSelected = selectedRole === roleOption.value;
                  return (
                    <button
                      key={roleOption.value}
                      type="button"
                      onClick={() => setValue("role", roleOption.value)}
                      className={`flex items-center justify-center gap-gutter-sm rounded px-gutter-sm py-gutter-sm font-label text-label-md transition-colors duration-state-change ease-state-change ${
                        isSelected
                          ? "border border-light-outline-variant bg-light-surface-container-lowest text-light-primary shadow-card"
                          : "border border-transparent text-light-on-surface-variant hover:text-light-on-surface"
                      }`}
                    >
                      <IconComponent className="h-4 w-4" />
                      {roleOption.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="register-name" className="font-label text-label-md text-light-on-surface">
                Full name
              </label>
              <input
                id="register-name"
                type="text"
                placeholder="e.g. Aarav Sharma"
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                {...register("name")}
              />
              {errors.name && <p className="text-xs text-light-error">{errors.name.message}</p>}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label htmlFor="register-email" className="font-label text-label-md text-light-on-surface">
                Email address
              </label>
              <input
                id="register-email"
                type="email"
                placeholder="you@university.edu"
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                {...register("email")}
              />
              {errors.email && <p className="text-xs text-light-error">{errors.email.message}</p>}
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="register-password"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Password
                </label>
                <span className="font-mono text-[11px] text-light-on-surface-variant">
                  min 8 chars
                </span>
              </div>
              <input
                id="register-password"
                type="password"
                placeholder="At least 8 characters"
                className="w-full rounded-md border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                {...register("password")}
              />
              {errors.password && (
                <p className="text-xs text-light-error">{errors.password.message}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center gap-gutter-sm rounded-md border border-light-primary bg-light-primary px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-brand-700 disabled:opacity-60"
            >
              <span>{isSubmitting ? "Creating account..." : "Create account"}</span>
              <ArrowRight className="h-[18px] w-[18px]" />
            </button>
          </form>

          <p className="text-center font-body text-body-md text-light-on-surface-variant">
            Already have an account?{" "}
            <Link to="/login" className="font-label text-light-primary hover:underline">
              Sign in
            </Link>
          </p>

          <footer className="flex items-center justify-between border-t border-light-outline-variant pt-gutter-md font-mono text-mono-sm">
            <span className="text-light-on-surface-variant">POST /api/auth/register</span>
            <span className="text-light-primary">bcryptjs</span>
          </footer>
        </div>
      </main>
    </div>
  );
}
