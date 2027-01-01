import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  LoaderCircle,
  LockKeyhole,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";

import FormInput from "@/components/forms/form-input";
import { Button } from "@/components/ui/button";
import AuthLayout from "@/layouts/auth-layout";
import { extractApiError } from "@/lib/axios";
import {
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from "@/schemas/auth.schema";
import { authService } from "@/services/auth.service";

type TokenState = "checking" | "valid" | "invalid";

export default function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token")?.trim() ?? "";
  const email = searchParams.get("email")?.trim() ?? "";

  const [tokenState, setTokenState] = useState<TokenState>("checking");
  const [tokenError, setTokenError] = useState("");
  const [formError, setFormError] = useState("");
  const [completed, setCompleted] = useState(false);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: "",
      password_confirmation: "",
    },
  });

  useEffect(() => {
    let active = true;

    async function verify() {
      if (!email || !token) {
        if (active) {
          setTokenState("invalid");
          setTokenError(
            "This password reset link is missing required information. Please request a new reset link.",
          );
        }
        return;
      }

      try {
        await authService.verifyResetToken(email, token);
        if (active) {
          setTokenState("valid");
        }
      } catch (err) {
        if (active) {
          setTokenState("invalid");
          setTokenError(
            extractApiError(
              err,
              "This password reset link is invalid or has expired.",
            ).message,
          );
        }
      }
    }

    void verify();
    return () => {
      active = false;
    };
  }, [email, token]);

  const onSubmit = async (values: ResetPasswordFormValues) => {
    setFormError("");

    try {
      await authService.resetPassword({
        email,
        token,
        password: values.password,
        password_confirmation: values.password_confirmation,
      });
      setCompleted(true);
    } catch (error) {
      const apiError = extractApiError<keyof ResetPasswordFormValues>(
        error,
        "Unable to reset password. Please try again or request a new link.",
      );

      for (const [field, message] of Object.entries(apiError.fieldErrors)) {
        if (message) {
          setError(field as keyof ResetPasswordFormValues, { message });
        }
      }

      setFormError(apiError.message);
    }
  };

  return (
    <AuthLayout>
      <div className="mb-6">
        <div className="mb-4 flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-brand-orange shadow-[0_0_0_5px_rgba(235,97,25,.10)]" />
          <span className="text-[10px] font-bold uppercase tracking-[0.19em] text-brand-orange">
            Password reset
          </span>
        </div>

        <h1 className="text-[30px] font-bold leading-[1.2] tracking-[-1px] text-[#171717]">
          Set new password<span className="text-brand-orange">.</span>
        </h1>
        {tokenState === "valid" && !completed && (
          <p className="mt-2 text-sm leading-6 text-[#858078]">
            Choose a strong new password for{" "}
            <span className="font-medium text-[#171717]">{email}</span>.
          </p>
        )}
      </div>

      {tokenState === "checking" && (
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <LoaderCircle size={28} className="animate-spin text-brand-orange" />
          <p className="text-sm text-[#858078]">Verifying your reset link...</p>
        </div>
      )}

      {tokenState === "invalid" && (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3.5 text-sm text-amber-800">
            <AlertTriangle
              size={20}
              className="mt-0.5 shrink-0 text-amber-600"
            />
            <div>
              <p className="font-semibold">Reset link unavailable</p>
              <p className="mt-1 text-xs leading-5 text-amber-700">
                {tokenError}
              </p>
            </div>
          </div>

          <Button
            render={<Link to="/forgot-password" />}
            className="h-12 w-full text-[15px] font-semibold"
          >
            Request a new reset link
          </Button>
        </div>
      )}

      {tokenState === "valid" && completed && (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3.5 text-sm text-emerald-800">
            <CheckCircle2
              size={20}
              className="mt-0.5 shrink-0 text-emerald-600"
            />
            <div>
              <p className="font-semibold">Password updated!</p>
              <p className="mt-1 text-xs leading-5 text-emerald-700">
                Your password has been reset successfully. You can now sign in
                using your new password.
              </p>
            </div>
          </div>

          <Button
            render={<Link to="/login" />}
            className="h-12 w-full text-[15px] font-semibold shadow-[0_12px_28px_rgba(235,97,25,.22)]"
          >
            <span>Go to sign in</span>
            <ArrowRight size={18} strokeWidth={2.2} />
          </Button>
        </div>
      )}

      {tokenState === "valid" && !completed && (
        <>
          {formError && (
            <div
              role="alert"
              className="mb-5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              {formError}
            </div>
          )}

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="space-y-4"
            noValidate
          >
            <FormInput
              id="password"
              label="New Password"
              type="password"
              placeholder="At least 8 characters"
              leftIcon={<LockKeyhole size={18} />}
              autoComplete="new-password"
              error={errors.password?.message}
              {...register("password")}
            />

            <FormInput
              id="password_confirmation"
              label="Confirm New Password"
              type="password"
              placeholder="Re-enter your new password"
              leftIcon={<LockKeyhole size={18} />}
              autoComplete="new-password"
              error={errors.password_confirmation?.message}
              {...register("password_confirmation")}
            />

            <Button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 h-12 w-full text-[15px] font-semibold shadow-[0_12px_28px_rgba(235,97,25,.22)]"
            >
              {isSubmitting && (
                <LoaderCircle size={18} className="animate-spin" />
              )}
              <span>
                {isSubmitting ? "Resetting password..." : "Reset password"}
              </span>
              {!isSubmitting && <ArrowRight size={18} strokeWidth={2.2} />}
            </Button>
          </form>
        </>
      )}

      <p className="mt-5 border-t border-[#EFECE7] pt-4 text-center text-[13px] text-[#858078]">
        <Link
          to="/login"
          className="inline-flex items-center gap-1.5 font-medium text-brand-orange transition hover:text-[#C94E11]"
        >
          <ArrowLeft size={14} />
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
