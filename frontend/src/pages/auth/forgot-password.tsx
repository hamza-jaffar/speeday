import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, CheckCircle2, LoaderCircle, Mail, Send } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";

import FormInput from "@/components/forms/form-input";
import { Button } from "@/components/ui/button";
import AuthLayout from "@/layouts/auth-layout";
import { extractApiError } from "@/lib/axios";
import {
  forgotPasswordSchema,
  type ForgotPasswordFormValues,
} from "@/schemas/auth.schema";
import { authService } from "@/services/auth.service";

export default function ForgotPasswordPage() {
  const [formError, setFormError] = useState("");
  const [submittedMessage, setSubmittedMessage] = useState("");

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: {
      email: "",
    },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    setFormError("");
    setSubmittedMessage("");

    try {
      const response = await authService.forgotPassword(values.email);
      setSubmittedMessage(
        response.message ||
          "If an account exists for that email address, a password reset link has been sent.",
      );
    } catch (error) {
      const apiError = extractApiError<keyof ForgotPasswordFormValues>(
        error,
        "Unable to process your request right now. Please try again.",
      );

      for (const [field, message] of Object.entries(apiError.fieldErrors)) {
        if (message) {
          setError(field as keyof ForgotPasswordFormValues, { message });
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
            Account recovery
          </span>
        </div>

        <h1 className="text-[30px] font-bold leading-[1.2] tracking-[-1px] text-[#171717]">
          Forgot password<span className="text-brand-orange">?</span>
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#858078]">
          Enter your registered email address and we&apos;ll send you a secure
          link to reset your password.
        </p>
      </div>

      {submittedMessage ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3.5 text-sm text-emerald-800">
            <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold">Check your inbox</p>
              <p className="mt-1 text-xs leading-5 text-emerald-700">
                {submittedMessage} The link will expire in 60 minutes.
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => setSubmittedMessage("")}
            className="h-11 w-full text-sm font-medium"
          >
            Send another reset link
          </Button>
        </div>
      ) : (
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
              id="email"
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              leftIcon={<Mail size={18} />}
              autoComplete="email"
              error={errors.email?.message}
              {...register("email")}
            />

            <Button
              type="submit"
              disabled={isSubmitting}
              className="mt-1 h-12 w-full text-[15px] font-semibold shadow-[0_12px_28px_rgba(235,97,25,.22)]"
            >
              {isSubmitting ? (
                <LoaderCircle size={18} className="animate-spin" />
              ) : (
                <Send size={16} />
              )}
              <span>
                {isSubmitting ? "Sending reset link..." : "Send reset link"}
              </span>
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
