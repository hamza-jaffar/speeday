import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  LockKeyhole,
  Mail,
  MapPin,
  Phone,
  UserRound,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";

import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import { useAuth } from "@/hooks/use-auth";
import { extractApiError } from "@/lib/axios";
import {
  registerSchema,
  type RegisterFormValues,
} from "@/schemas/auth.schema";

type RegistrationStep = "account" | "merchant";
type RegistrationField = keyof RegisterFormValues;

const accountFields: RegistrationField[] = [
  "name",
  "email",
  "password",
  "password_confirmation",
];

interface RegisterFormProps {
  step: RegistrationStep;
  onStepChange: (step: RegistrationStep) => void;
}

export default function RegisterForm({
  step,
  onStepChange,
}: RegisterFormProps) {
  const navigate = useNavigate();
  const { register: registerMerchant } = useAuth();
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const {
    register,
    handleSubmit,
    trigger,
    getValues,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    mode: "onTouched",
    defaultValues: {
      business_name: "",
      business_email: "",
      business_phone: "",
      business_address: "",
      city: "",
      name: "",
      email: "",
      password: "",
      password_confirmation: "",
    },
  });

  const isAccountStep = step === "account";

  const handleContinue = async () => {
    setFormError("");
    const isStepValid = await trigger(accountFields);

    if (!isStepValid) {
      return;
    }

    const { password, password_confirmation } = getValues();
    if (password !== password_confirmation) {
      setError("password_confirmation", {
        type: "manual",
        message: "Passwords do not match.",
      });
      return;
    }

    onStepChange("merchant");
  };

  const onSubmit = async (values: RegisterFormValues) => {
    setFormError("");
    setSuccessMessage("");

    try {
      const session = await registerMerchant(values);
      setSuccessMessage("Your account has been created successfully.");
      reset();

      if (session && !session.is_active) {
        navigate("/pending-approval", { replace: true });
      } else {
        navigate("/dashboard", { replace: true });
      }
    } catch (error) {
      const apiError = extractApiError<RegistrationField>(
        error,
        "We couldn't create your account. Please try again.",
      );

      for (const [field, message] of Object.entries(apiError.fieldErrors)) {
        if (message) {
          setError(field as RegistrationField, { message });
        }
      }

      if (accountFields.some((field) => apiError.fieldErrors[field])) {
        onStepChange("account");
      }

      setFormError(apiError.message);
    }
  };

  let submitLabel = "Create account";
  if (isSubmitting) {
    submitLabel = "Creating account...";
  } else if (isAccountStep) {
    submitLabel = "Continue";
  }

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

      {successMessage && (
        <div
          role="status"
          className="mb-5 flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
        >
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <form
        onSubmit={
          isAccountStep
            ? (e) => {
                e.preventDefault();
                void handleContinue();
              }
            : handleSubmit(onSubmit)
        }
        noValidate
      >
        {isAccountStep ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="name"
              label="Your name"
              placeholder="Full name"
              leftIcon={<UserRound size={17} />}
              error={errors.name?.message}
              maxLength={150}
              autoComplete="name"
              {...register("name")}
            />
            <Input
              id="email"
              label="Login email"
              type="email"
              placeholder="you@example.com"
              leftIcon={<Mail size={17} />}
              error={errors.email?.message}
              maxLength={191}
              autoComplete="username"
              {...register("email")}
            />
            <Input
              id="password"
              label="Password"
              type="password"
              placeholder="At least 8 characters"
              leftIcon={<LockKeyhole size={17} />}
              error={errors.password?.message}
              maxLength={72}
              autoComplete="new-password"
              {...register("password")}
            />
            <Input
              id="password_confirmation"
              label="Confirm password"
              type="password"
              placeholder="Enter it again"
              leftIcon={<LockKeyhole size={17} />}
              error={errors.password_confirmation?.message}
              maxLength={72}
              autoComplete="new-password"
              {...register("password_confirmation")}
            />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="business_name"
              label="Business name"
              placeholder="Your business name"
              leftIcon={<Building2 size={17} />}
              error={errors.business_name?.message}
              maxLength={150}
              autoComplete="organization"
              {...register("business_name")}
            />
            <Input
              id="business_email"
              label="Business email"
              type="email"
              placeholder="hello@business.com"
              leftIcon={<Mail size={17} />}
              error={errors.business_email?.message}
              maxLength={191}
              autoComplete="email"
              {...register("business_email")}
            />
            <Input
              id="business_phone"
              label="Business phone"
              type="tel"
              placeholder="+1 555 123 4567"
              leftIcon={<Phone size={17} />}
              error={errors.business_phone?.message}
              maxLength={30}
              autoComplete="tel"
              {...register("business_phone")}
            />
            <Input
              id="city"
              label="City"
              placeholder="City"
              leftIcon={<MapPin size={17} />}
              error={errors.city?.message}
              maxLength={100}
              autoComplete="address-level2"
              {...register("city")}
            />
            <div className="space-y-2 sm:col-span-2">
              <label
                htmlFor="business_address"
                className="block text-sm font-semibold text-[#252525]"
              >
                Business address
              </label>
              <textarea
                id="business_address"
                rows={2}
                placeholder="Street address, building, suite..."
                maxLength={500}
                autoComplete="street-address"
                aria-invalid={Boolean(errors.business_address)}
                className={`min-h-19 w-full resize-y rounded-xl border bg-white px-4 py-3 text-sm text-[#111] outline-none transition placeholder:text-gray-400 focus:border-brand-orange focus:ring-2 focus:ring-orange-100 ${
                  errors.business_address
                    ? "border-red-400 focus:ring-red-100"
                    : "border-gray-200"
                }`}
                {...register("business_address")}
              />
              {errors.business_address?.message && (
                <p className="text-xs text-red-500">
                  {errors.business_address.message}
                </p>
              )}
            </div>
          </div>
        )}

        <div className="mt-6 flex items-center gap-3">
          {!isAccountStep && (
            <button
              type="button"
              onClick={() => {
                onStepChange("account");
                setFormError("");
              }}
              className="flex h-12 items-center justify-center gap-2 rounded-xl border border-[#E5E0D9] px-4 text-sm font-semibold text-[#514C45] transition hover:bg-[#F8F6F2]"
            >
              <ArrowLeft size={17} />
              Back
            </button>
          )}
          <Button
            type="submit"
            loading={isSubmitting}
            className="h-10 flex-1 rounded-xl text-sm shadow-[0_8px_20px_rgba(235,97,25,.18)]"
          >
            <span>{submitLabel}</span>
            {!isSubmitting && <ArrowRight size={17} />}
          </Button>
        </div>
      </form>
    </>
  );
}
