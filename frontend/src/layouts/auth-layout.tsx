import { ShieldCheck } from "lucide-react";
import { Link, Outlet } from "react-router-dom";
import type { ReactNode } from "react";

import Logo from "@/components/logo";

interface AuthLayoutProps {
  children?: ReactNode;
  size?: "default" | "wide";
}

export default function AuthLayout({
  children,
  size = "default",
}: AuthLayoutProps) {
  return (
    <main className="flex min-h-dvh flex-col overflow-x-clip bg-[#F7F5F1] text-ink">
      <header className="mx-auto flex h-16 w-full max-w-6xl shrink-0 items-center justify-between border-b border-[#E8E2DA] px-5 sm:px-8">
        <Link to="/login" aria-label="Speeday home">
          <Logo className="text-xl" />
        </Link>

        <div className="flex items-center gap-2 text-xs font-medium text-[#716D65]">
          <ShieldCheck size={15} className="text-brand-orange" />
          <span className="hidden sm:inline">Secure merchant access</span>
          <span className="sm:hidden">Secure</span>
        </div>
      </header>

      <div className="flex flex-1 items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
        <section
          className={`w-full ${
            size === "wide" ? "max-w-150" : "max-w-110"
          }`}
        >
          <div className="rounded-2xl border border-[#EAE5DE] bg-white p-6 shadow-[0_12px_36px_rgba(47,37,26,.07)] sm:p-8">
            {children ?? <Outlet />}
          </div>
        </section>
      </div>

      <footer className="mx-auto flex h-12 w-full max-w-6xl shrink-0 items-center justify-between border-t border-[#E8E2DA] px-5 text-[11px] text-[#938D84] sm:px-8">
        <span>© {new Date().getFullYear()} SPEEDAY</span>
        <span>Smart shipping. Seamless business.</span>
      </footer>
    </main>
  );
}
