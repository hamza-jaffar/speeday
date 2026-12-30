import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, LockKeyhole, Mail } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";

import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { extractApiError } from "@/lib/axios";
import { loginSchema, type LoginFormValues } from "@/schemas/auth.schema";

interface LocationState {
  from?: {
    pathname?: string;
  };
}

export default function LoginForm() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
      remember_me: false,
    },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setFormError("");

    try {
      await login(values);
      const state = location.state as LocationState | null;
      const redirectTo = state?.from?.pathname || "/dashboard";
      navigate(redirectTo, { replace: true });
    } catch (error) {
      const apiError = extractApiError<keyof LoginFormValues>(
        error,
        "Unable to sign in. Please check your credentials and try again.",
      );

      for (const [field, message] of Object.entries(apiError.fieldErrors)) {
        if (message) {
          setError(field as keyof LoginFormValues, { message });
        }
      }

      setFormError(apiError.message);
    }
  };

  return (
    <>
      {formError && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Input
          id="email"
          label="Email Address"
          type="email"
          placeholder="you@example.com"
          leftIcon={<Mail size={19} />}
          autoComplete="email"
          error={errors.email?.message}
          {...register("email")}
        />

        <Input
          id="password"
          label="Password"
          type="password"
          placeholder="Enter your password"
          leftIcon={<LockKeyhole size={19} />}
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />

        <div className="flex items-center justify-between gap-3 pt-0.5">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#68645D]">
            <input
              type="checkbox"
              className="h-4 w-4 rounded accent-brand-orange"
              {...register("remember_me")}
            />
            Remember me
          </label>

          <Link
            to="/forgot-password"
            className="text-[13px] font-bold text-brand-orange transition hover:text-[#C94E11]"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          loading={isSubmitting}
          className="mt-1 h-13 rounded-xl text-[15px] shadow-[0_12px_28px_rgba(235,97,25,.22)]"
        >
          <span>{isSubmitting ? "Signing in..." : "Sign in"}</span>
          {!isSubmitting && <ArrowRight size={18} strokeWidth={2.2} />}
        </Button>
      </form>
    </>
  );
}
