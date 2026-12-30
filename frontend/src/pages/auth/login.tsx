import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Mail, LockKeyhole } from "lucide-react";

import AuthLayout from "@/layouts/auth-layout";
import Input from "@/components/ui/input";
import Button from "@/components/ui/button";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    setLoading(true);

    try {
      // Connect your login API here.
      console.log({
        email,
        password,
        rememberMe,
      });
    } finally {
      setLoading(false);
    }
  };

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

      <form onSubmit={handleSubmit} className="space-y-4">
        <Input
          id="email"
          label="Email Address"
          type="email"
          placeholder="you@example.com"
          leftIcon={<Mail size={19} />}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="email"
          required
        />

        <Input
          id="password"
          label="Password"
          type="password"
          placeholder="Enter your password"
          leftIcon={<LockKeyhole size={19} />}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />

        <div className="flex items-center justify-between gap-3 pt-0.5">
          <label className="flex cursor-pointer items-center gap-2 text-[13px] text-[#68645D]">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(e) => setRememberMe(e.target.checked)}
              className="h-4 w-4 rounded accent-brand-orange"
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
          loading={loading}
          className="mt-1 h-13 rounded-xl text-[15px] shadow-[0_12px_28px_rgba(235,97,25,.22)]"
        >
          <span>{loading ? "Signing in..." : "Sign in"}</span>
          {!loading && <ArrowRight size={18} strokeWidth={2.2} />}
        </Button>
      </form>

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
