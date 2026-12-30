import { useState } from "react";
import { Link } from "react-router-dom";

import RegisterForm from "@/components/forms/register-form";
import AuthLayout from "@/layouts/auth-layout";

type RegistrationStep = "account" | "merchant";

export default function RegisterPage() {
  const [step, setStep] = useState<RegistrationStep>("account");
  const isAccountStep = step === "account";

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

      <RegisterForm step={step} onStepChange={setStep} />

      <p className="mt-6 border-t border-[#EFECE7] pt-5 text-center text-[13px] text-[#858078]">
        Already have an account?{" "}
        <Link
          to="/login"
          className="font-medium text-brand-orange transition hover:text-[#C94E11]"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
