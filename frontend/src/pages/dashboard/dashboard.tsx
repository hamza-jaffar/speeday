import { useState } from "react";
import { Building2, LogOut, Mail, Package, ShieldCheck, UserRound } from "lucide-react";
import { useNavigate } from "react-router-dom";

import Logo from "@/components/logo";
import Button from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export default function DashboardPage() {
  const navigate = useNavigate();
  const { user, merchant, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
      navigate("/login", { replace: true });
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <main className="min-h-dvh bg-[#F7F5F1] text-ink">
      <header className="border-b border-[#E8E2DA] bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Logo className="text-xl" />

          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-semibold text-[#171717]">
                {user?.name}
              </p>
              <p className="text-xs text-[#858078]">{merchant?.business_name}</p>
            </div>

            <Button
              type="button"
              variant="outline"
              loading={loggingOut}
              onClick={handleLogout}
              className="h-10 w-auto px-4 text-xs"
            >
              <LogOut size={15} />
              <span>{loggingOut ? "Signing out..." : "Sign out"}</span>
            </Button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
        <div className="mb-8">
          <div className="mb-2 flex items-center gap-2">
            <ShieldCheck size={16} className="text-brand-orange" />
            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-orange">
              Merchant Portal
            </span>
          </div>
          <h1 className="text-3xl font-bold tracking-[-0.03em] text-[#171717]">
            Welcome, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-[#858078]">
            Manage your courier shipments and merchant account from here.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border border-[#EAE5DE] bg-white p-6 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-brand-orange">
              <Building2 size={20} />
            </div>
            <p className="text-xs font-medium text-[#858078]">Business</p>
            <p className="mt-1 text-lg font-semibold text-[#171717]">
              {merchant?.business_name}
            </p>
            <p className="mt-1 text-xs text-[#68645D]">
              Code: {merchant?.merchant_code}
            </p>
          </div>

          <div className="rounded-2xl border border-[#EAE5DE] bg-white p-6 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-brand-orange">
              <UserRound size={20} />
            </div>
            <p className="text-xs font-medium text-[#858078]">Account Owner</p>
            <p className="mt-1 text-lg font-semibold text-[#171717]">
              {user?.name}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-[#68645D]">
              <Mail size={13} />
              {user?.email}
            </p>
          </div>

          <div className="rounded-2xl border border-[#EAE5DE] bg-white p-6 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-brand-orange">
              <Package size={20} />
            </div>
            <p className="text-xs font-medium text-[#858078]">Portal Status</p>
            <p className="mt-1 text-lg font-semibold capitalize text-[#171717]">
              {merchant?.status ?? "active"}
            </p>
            <p className="mt-1 text-xs text-[#68645D]">
              Authenticated session active
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
