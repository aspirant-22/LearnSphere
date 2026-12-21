/**
 * @AUTHOR: Garima Mittal
 * @FILE: RegisterPage.jsx
 * @RESPONSIBILITY: Renders the LearnSphere account registration form with role selection and Zod validation.
 * @DEPENDENCIES: react, react-router-dom, react-hook-form, @hookform/resolvers/zod, zod, lucide-react, AuthContext, BrandLogo
 */

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { ArrowRight, AlertCircle, GraduationCap, BookOpenCheck } from "lucide-react";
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
    <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-elevated">
        <div className="mb-6 flex justify-center">
          <BrandLogo />
        </div>

        <h1 className="text-center text-2xl font-bold tracking-tight text-slate-900">
          Create your account
        </h1>
        <p className="mt-1.5 text-center text-sm text-slate-500">
          Choose your role to get started with LearnSphere.
        </p>

        {serverErrorMessage && (
          <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{serverErrorMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit(handleRegistrationSubmit)} className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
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
                  className={`flex items-center justify-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium transition ${
                    isSelected
                      ? "border-brand-600 bg-brand-50 text-brand-700"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  <IconComponent className="h-4 w-4" />
                  {roleOption.label}
                </button>
              );
            })}
          </div>

          <div>
            <label htmlFor="register-name" className="mb-1.5 block text-sm font-medium text-slate-700">
              Full name
            </label>
            <input
              id="register-name"
              type="text"
              placeholder="e.g. Aarav Sharma"
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              {...register("name")}
            />
            {errors.name && <p className="mt-1 text-xs text-red-600">{errors.name.message}</p>}
          </div>

          <div>
            <label htmlFor="register-email" className="mb-1.5 block text-sm font-medium text-slate-700">
              Email address
            </label>
            <input
              id="register-email"
              type="email"
              placeholder="you@university.edu"
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              {...register("email")}
            />
            {errors.email && <p className="mt-1 text-xs text-red-600">{errors.email.message}</p>}
          </div>

          <div>
            <label htmlFor="register-password" className="mb-1.5 block text-sm font-medium text-slate-700">
              Password
            </label>
            <input
              id="register-password"
              type="password"
              placeholder="At least 8 characters"
              className="w-full rounded-lg border border-slate-200 px-3.5 py-2.5 text-sm outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              {...register("password")}
            />
            {errors.password && (
              <p className="mt-1 text-xs text-red-600">{errors.password.message}</p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-700 disabled:opacity-60"
          >
            {isSubmitting ? "Creating account..." : "Create account"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
