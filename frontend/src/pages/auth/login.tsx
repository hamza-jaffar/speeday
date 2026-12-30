import { Link } from "react-router-dom";

import LoginForm from "@/components/forms/login-form";
import AuthLayout from "@/layouts/auth-layout";

export default function LoginPage() {
  return (
    <AuthLayout>
      <div className="mb-6">
        <div className="mb-4 flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-brand-orange shadow-[0_0_0_5px_rgba(235,97,25,.10)]" />
          <span className="text-[10px] font-bold uppercase tracking-[0.19em] text-brand-orange">
            Merchant portal
          </span>
        </div>

        <h1 className="text-[34px] font-bold leading-tight tracking-[-0.035em] text-[#171717]">
          Welcome back
        </h1>
        <p className="mt-2 text-sm leading-6 text-[#858078]">
          Sign in to manage your shipping operations.
        </p>
      </div>

      <LoginForm />

      <p className="mt-5 border-t border-[#EFECE7] pt-4 text-center text-[13px] text-[#858078]">
        Don't have an account?{" "}
        <Link
          to="/register"
          className="font-bold text-brand-orange transition hover:text-[#C94E11]"
        >
          Create account
        </Link>
      </p>
    </AuthLayout>
  );
}
