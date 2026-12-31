import { Building2, Mail, Package, ShieldCheck, UserRound } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";

export default function DashboardPage() {
  const { user, merchant } = useAuth();

  return (
    <div>
      <div className="mb-8">
        <div className="mb-2 flex items-center gap-2">
          <ShieldCheck size={16} className="text-primary" />
          <span className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">
            Merchant Portal
          </span>
        </div>
        <h1 className="text-2xl font-bold tracking-[-0.03em] text-foreground sm:text-3xl">
          Welcome, {user?.name}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Manage your courier shipments and merchant account from here.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-6">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Building2 size={20} />
            </div>
            <p className="text-xs font-medium text-muted-foreground">Business</p>
            <p className="mt-1 text-lg font-semibold text-foreground">
              {merchant?.business_name}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Code: {merchant?.merchant_code}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-6">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <UserRound size={20} />
            </div>
            <p className="text-xs font-medium text-muted-foreground">
              Account Owner
            </p>
            <p className="mt-1 text-lg font-semibold text-foreground">
              {user?.name}
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-muted-foreground">
              <Mail size={13} />
              {user?.email}
            </p>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-6">
            <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Package size={20} />
            </div>
            <p className="text-xs font-medium text-muted-foreground">
              Portal Status
            </p>
            <p className="mt-1 text-lg font-semibold capitalize text-foreground">
              {merchant?.status ?? "active"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Authenticated session active
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
