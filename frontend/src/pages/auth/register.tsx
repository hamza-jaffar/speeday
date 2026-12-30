import { useState } from "react";
import { Link } from "react-router-dom";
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

import AuthLayout from "@/layouts/auth-layout";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";

type RegistrationForm = {
  business_name: string;
  business_email: string;
  business_phone: string;
  business_address: string;
  city: string;
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
};

type RegistrationField = keyof RegistrationForm;
type RegistrationStep = "account" | "merchant";
type ApiResponse = {
  success?: boolean;
  message?: string;
  errors?: Partial<Record<RegistrationField, string[]>> | null;
};

const initialForm: RegistrationForm = {
  business_name: "",
  business_email: "",
  business_phone: "",
  business_address: "",
  city: "",
  name: "",
  email: "",
  password: "",
  password_confirmation: "",
};

const registrationFields: RegistrationField[] = [
  "business_name",
  "business_email",
  "business_phone",
  "business_address",
  "city",
  "name",
  "email",
  "password",
  "password_confirmation",
];

const accountFields: RegistrationField[] = [
  "name",
  "email",
  "password",
  "password_confirmation",
];

function isRegistrationField(field: string): field is RegistrationField {
  return registrationFields.some(
    (registeredField) => registeredField === field,
  );
}

function isApiResponse(value: unknown): value is ApiResponse {
  if (typeof value !== "object" || value === null) {
    return false;
  }

  const response = value as Record<string, unknown>;

  if (
    (response.success !== undefined && typeof response.success !== "boolean") ||
    (response.message !== undefined && typeof response.message !== "string")
  ) {
    return false;
  }

  if (response.errors === undefined || response.errors === null) {
    return true;
  }

  return (
    typeof response.errors === "object" &&
    Object.values(response.errors).every(
      (messages) =>
        Array.isArray(messages) &&
        messages.every((message) => typeof message === "string"),
    )
  );
}

export default function RegisterPage() {
  const [form, setForm] = useState(initialForm);
  const [step, setStep] = useState<RegistrationStep>("account");
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<RegistrationField, string>>
  >({});
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const updateField = (field: RegistrationField, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({
      ...current,
      [field]: undefined,
      ...(field === "password" ? { password_confirmation: undefined } : {}),
    }));
    setFormError("");
    setSuccessMessage("");
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    setSuccessMessage("");

    if (step === "account") {
      if (form.password !== form.password_confirmation) {
        setFieldErrors((current) => ({
          ...current,
          password_confirmation: "Passwords do not match.",
        }));
        return;
      }

      setStep("merchant");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/speeday/backend/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const result: unknown = await response.json();

      if (!isApiResponse(result)) {
        throw new Error("The server returned an invalid response.");
      }

      if (!response.ok || result.success !== true) {
        const errors: Partial<Record<RegistrationField, string>> = {};
        for (const [field, messages] of Object.entries(result.errors ?? {})) {
          const message = messages?.[0];
          if (isRegistrationField(field) && message) {
            errors[field] = message;
          }
        }

        setFieldErrors(errors);
        if (accountFields.some((field) => errors[field])) {
          setStep("account");
        }
        setFormError(
          result.message ??
            "We couldn't create your account. Please try again.",
        );
        return;
      }

      setSuccessMessage(
        result.message ?? "Your account has been created successfully.",
      );
      setForm(initialForm);
      setStep("account");
      setFieldErrors({});
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Unable to complete registration. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  };

  const isAccountStep = step === "account";
  let submitLabel = "Create account";
  if (loading) {
    submitLabel = "Creating account...";
  } else if (isAccountStep) {
    submitLabel = "Continue";
  }

  return (
    <AuthLayout size="wide">
      <div className="mb-6">
        <div
          className="mb-5"
          role="progressbar"
          aria-label="Registration progress"
          aria-valuemin={1}
          aria-valuemax={2}
          aria-valuenow={isAccountStep ? 1 : 2}
        >
          <div className="mb-3 flex items-center justify-between text-xs">
            <span className="font-semibold text-[#4F4A43]">
              Step {isAccountStep ? "1" : "2"} of 2
            </span>
            <span className="text-[#8A847B]">
              {isAccountStep ? "Account details" : "Business details"}
            </span>
          </div>
          <div className="h-1 overflow-hidden rounded-full bg-[#EEEAE4]">
            <div
              className={`h-full rounded-full bg-brand-orange transition-all duration-300 ${
                isAccountStep ? "w-1/2" : "w-full"
              }`}
            />
          </div>
        </div>

        <h1 className="text-2xl font-semibold leading-tight tracking-[-0.035em] text-[#171717]">
          {isAccountStep ? "Your login details" : "Your business"}
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#858078]">
          {isAccountStep
            ? "First, create the details you'll use to sign in."
            : "Now add the details for your merchant profile."}
        </p>
      </div>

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

      <form onSubmit={handleSubmit}>
        {isAccountStep ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="name"
              name="name"
              label="Your name"
              placeholder="Full name"
              leftIcon={<UserRound size={17} />}
              value={form.name}
              onChange={(event) => updateField("name", event.target.value)}
              error={fieldErrors.name}
              maxLength={150}
              autoComplete="name"
              required
            />
            <Input
              id="email"
              name="email"
              label="Login email"
              type="email"
              placeholder="you@example.com"
              leftIcon={<Mail size={17} />}
              value={form.email}
              onChange={(event) => updateField("email", event.target.value)}
              error={fieldErrors.email}
              maxLength={191}
              autoComplete="username"
              required
            />
            <Input
              id="password"
              name="password"
              label="Password"
              type="password"
              placeholder="At least 8 characters"
              leftIcon={<LockKeyhole size={17} />}
              value={form.password}
              onChange={(event) => updateField("password", event.target.value)}
              error={fieldErrors.password}
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              required
            />
            <Input
              id="password_confirmation"
              name="password_confirmation"
              label="Confirm password"
              type="password"
              placeholder="Enter it again"
              leftIcon={<LockKeyhole size={17} />}
              value={form.password_confirmation}
              onChange={(event) =>
                updateField("password_confirmation", event.target.value)
              }
              error={fieldErrors.password_confirmation}
              maxLength={72}
              autoComplete="new-password"
              required
            />
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              id="business_name"
              name="business_name"
              label="Business name"
              placeholder="Your business name"
              leftIcon={<Building2 size={17} />}
              value={form.business_name}
              onChange={(event) =>
                updateField("business_name", event.target.value)
              }
              error={fieldErrors.business_name}
              maxLength={150}
              autoComplete="organization"
              required
            />
            <Input
              id="business_email"
              name="business_email"
              label="Business email"
              type="email"
              placeholder="hello@business.com"
              leftIcon={<Mail size={17} />}
              value={form.business_email}
              onChange={(event) =>
                updateField("business_email", event.target.value)
              }
              error={fieldErrors.business_email}
              maxLength={191}
              autoComplete="email"
              required
            />
            <Input
              id="business_phone"
              name="business_phone"
              label="Business phone"
              type="tel"
              placeholder="+1 555 123 4567"
              leftIcon={<Phone size={17} />}
              value={form.business_phone}
              onChange={(event) =>
                updateField("business_phone", event.target.value)
              }
              error={fieldErrors.business_phone}
              maxLength={30}
              autoComplete="tel"
              required
            />
            <Input
              id="city"
              name="city"
              label="City"
              placeholder="City"
              leftIcon={<MapPin size={17} />}
              value={form.city}
              onChange={(event) => updateField("city", event.target.value)}
              error={fieldErrors.city}
              maxLength={100}
              autoComplete="address-level2"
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
                name="business_address"
                rows={2}
                placeholder="Street address, building, suite..."
                value={form.business_address}
                onChange={(event) =>
                  updateField("business_address", event.target.value)
                }
                maxLength={500}
                autoComplete="street-address"
                required
                aria-invalid={Boolean(fieldErrors.business_address)}
                className={`min-h-19 w-full resize-y rounded-xl border bg-white px-4 py-3 text-sm text-[#111] outline-none transition placeholder:text-gray-400 focus:border-brand-orange focus:ring-2 focus:ring-orange-100 ${
                  fieldErrors.business_address
                    ? "border-red-400 focus:ring-red-100"
                    : "border-gray-200"
                }`}
              />
              {fieldErrors.business_address && (
                <p className="text-xs text-red-500">
                  {fieldErrors.business_address}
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
                setStep("account");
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
            loading={loading}
            className="h-12 flex-1 rounded-xl text-sm shadow-[0_8px_20px_rgba(235,97,25,.18)]"
          >
            <span>{submitLabel}</span>
            {!loading && <ArrowRight size={17} />}
          </Button>
        </div>
      </form>

      <p className="mt-6 border-t border-[#EFECE7] pt-5 text-center text-[13px] text-[#858078]">
        Already have an account?{" "}
        <Link
          to="/login"
          className="font-bold text-brand-orange transition hover:text-[#C94E11]"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
