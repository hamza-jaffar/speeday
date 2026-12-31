import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";

import FormInput from "@/components/forms/form-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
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
    control,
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
          className="mb-5 rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {formError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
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

        <FormInput
          id="password"
          label="Password"
          type="password"
          placeholder="Enter your password"
          leftIcon={<LockKeyhole size={18} />}
          autoComplete="current-password"
          error={errors.password?.message}
          {...register("password")}
        />

        <div className="flex items-center justify-between gap-3 pt-0.5">
          <div className="flex items-center gap-2">
            <Controller
              name="remember_me"
              control={control}
              render={({ field }) => (
                <Checkbox
                  id="remember_me"
                  checked={field.value}
                  onCheckedChange={(checked) =>
                    field.onChange(Boolean(checked))
                  }
                />
              )}
            />
            <Label
              htmlFor="remember_me"
              className="cursor-pointer text-[13px] font-normal text-muted-foreground"
            >
              Remember me
            </Label>
          </div>

          <Link
            to="/forgot-password"
            className="text-[13px] font-bold text-primary transition hover:text-primary/80"
          >
            Forgot password?
          </Link>
        </div>

        <Button
          type="submit"
          disabled={isSubmitting}
          className="mt-1 h-12 w-full rounded-xl text-[15px] font-semibold shadow-[0_12px_28px_rgba(235,97,25,.22)]"
        >
          {isSubmitting && <LoaderCircle size={18} className="animate-spin" />}
          <span>{isSubmitting ? "Signing in..." : "Sign in"}</span>
          {!isSubmitting && <ArrowRight size={18} strokeWidth={2.2} />}
        </Button>
      </form>
    </>
  );
}
