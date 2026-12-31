import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Banknote,
  Clock,
  History,
  Landmark,
  ReceiptText,
  RefreshCw,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Heading from "@/components/ui/heading";
import { Skeleton } from "@/components/ui/skeleton";
import { extractApiError } from "@/lib/axios";
import { financeService, formatMoney } from "@/services/finance.service";
import type { FinanceOverviewResponse } from "@/types/finance";

export default function FinanceOverviewPage() {
  const [data, setData] = useState<FinanceOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeService.getOverview();
      setData(res);
      setError("");
    } catch (err) {
      setError(
        extractApiError(err, "Failed to load finance overview.").message,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const currency = data?.currency ?? "PKR";

  const cards = [
    {
      label: "Available Balance",
      value: formatMoney(data?.ledger.available_balance ?? 0, currency),
      subtitle: "Ready for settlement payout",
      href: "/finance/settlements",
      icon: Wallet,
      iconClass: "bg-emerald-50 text-emerald-600",
    },
    {
      label: "Pending COD",
      value: formatMoney(data?.cod.pending_amount ?? 0, currency),
      subtitle: `${data?.cod.pending_count ?? 0} awaiting collection`,
      href: "/finance/cod-collections",
      icon: Clock,
      iconClass: "bg-amber-50 text-amber-600",
    },
    {
      label: "COD Collected",
      value: formatMoney(data?.cod.total_collected ?? 0, currency),
      subtitle: `${data?.cod.collected_count ?? 0} collected shipments`,
      href: "/finance/cod-collections",
      icon: Banknote,
      iconClass: "bg-sky-50 text-sky-600",
    },
    {
      label: "Paid This Month",
      value: formatMoney(data?.settlements.paid_this_month ?? 0, currency),
      subtitle: `${formatMoney(data?.settlements.total_paid ?? 0, currency)} total paid`,
      href: "/finance/settlements",
      icon: ReceiptText,
      iconClass: "bg-violet-50 text-violet-600",
    },
    {
      label: "Courier Charges",
      value: formatMoney(
        (data?.ledger.total_shipping_charges ?? 0) +
          (data?.ledger.total_other_charges ?? 0),
        currency,
      ),
      subtitle: "Shipping & other fees",
      href: "/finance/transactions",
      icon: Landmark,
      iconClass: "bg-rose-50 text-rose-600",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="Finance Overview"
          description="Monitor COD collections, available balances, courier charges, payouts, and bank accounts."
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="h-9 rounded-lg"
          >
            <RefreshCw
              size={14}
              className={loading ? "animate-spin" : undefined}
            />
            <span>Refresh</span>
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-9 rounded-lg"
            render={<Link to="/audit-logs" />}
          >
            <History size={14} />
            <span>Finance Audit Logs</span>
          </Button>
          <Button
            size="sm"
            className="h-9 rounded-lg"
            render={<Link to="/finance/settlements" />}
          >
            <Wallet size={14} />
            <span>Request Settlement</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} to={card.href} className="group block">
              <Card className="h-full rounded-2xl border-border/80 py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)] transition hover:-translate-y-0.5 hover:border-primary/30">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-medium text-muted-foreground">
                      {card.label}
                    </span>
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${card.iconClass}`}
                    >
                      <Icon size={18} />
                    </div>
                  </div>
                  {loading && !data ? (
                    <Skeleton className="mt-4 h-7 w-24" />
                  ) : (
                    <p className="mt-3 truncate text-xl font-bold tabular-nums text-foreground">
                      {card.value}
                    </p>
                  )}
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    {card.subtitle}
                  </p>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Default Bank & Last Payout Strip */}
      <div className="grid gap-5 md:grid-cols-2">
        <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base">Default Payout Account</CardTitle>
              <CardDescription>
                {data?.bank_accounts_count ?? 0} active bank account(s)
              </CardDescription>
            </div>
            <Link
              to="/finance/bank-accounts"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Manage
              <ArrowRight size={13} />
            </Link>
          </CardHeader>
          <CardContent className="pt-1">
            {data?.default_bank_account ? (
              <div className="flex items-center justify-between rounded-xl border border-border bg-muted/20 p-4">
                <div>
                  <p className="font-semibold text-foreground">
                    {data.default_bank_account.bank_name}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {data.default_bank_account.account_title}
                  </p>
                  <p className="mt-1 font-mono text-xs text-foreground">
                    {data.default_bank_account.account_number_masked}
                  </p>
                </div>
                <ShipmentStatusBadge status={data.default_bank_account.status} />
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4 text-center text-xs text-muted-foreground">
                No bank account added yet.{" "}
                <Link
                  to="/finance/bank-accounts"
                  className="font-semibold text-primary hover:underline"
                >
                  Add one now
                </Link>
                .
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base">Last Completed Payout</CardTitle>
              <CardDescription>
                {data?.settlements.pending_count ?? 0} pending ·{" "}
                {formatMoney(data?.settlements.pending_amount ?? 0, currency)}{" "}
                in queue
              </CardDescription>
            </div>
            <Link
              to="/finance/settlements"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              View all
              <ArrowRight size={13} />
            </Link>
          </CardHeader>
          <CardContent className="pt-1">
            {data?.settlements.last_payout ? (
              <div className="flex items-center justify-between rounded-xl border border-border bg-muted/20 p-4">
                <div>
                  <Link
                    to={`/finance/settlements/${data.settlements.last_payout.settlement_reference}`}
                    className="font-mono text-xs font-semibold text-primary hover:underline"
                  >
                    {data.settlements.last_payout.settlement_reference}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {data.settlements.last_payout.bank_name}{" "}
                    {data.settlements.last_payout.account_number_masked}
                  </p>
                  {data.settlements.last_payout.paid_at && (
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Paid{" "}
                      {new Date(
                        data.settlements.last_payout.paid_at,
                      ).toLocaleDateString()}
                    </p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold tabular-nums text-emerald-700">
                    {formatMoney(
                      data.settlements.last_payout.net_payable_amount,
                      data.settlements.last_payout.currency,
                    )}
                  </p>
                  <ShipmentStatusBadge status="paid" />
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4 text-center text-xs text-muted-foreground">
                No completed payouts yet.
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Recent Activity */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Recent Settlements</CardTitle>
            <Link
              to="/finance/settlements"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              All settlements
              <ArrowRight size={13} />
            </Link>
          </CardHeader>
          <CardContent className="pt-0">
            {!data || data.recent_settlements.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No settlement requests yet.
              </p>
            ) : (
              <div className="divide-y divide-border/60">
                {data.recent_settlements.map((s) => (
                  <Link
                    key={s.id}
                    to={`/finance/settlements/${s.settlement_reference}`}
                    className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-3 hover:bg-muted/40"
                  >
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-semibold text-foreground">
                        {s.settlement_reference}
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {s.bank_name} · {s.total_shipments} shipment(s)
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-semibold tabular-nums text-foreground">
                        {formatMoney(s.net_payable_amount, s.currency)}
                      </span>
                      <ShipmentStatusBadge status={s.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base">Recent Transactions</CardTitle>
            <Link
              to="/finance/transactions"
              className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
            >
              Full ledger
              <ArrowRight size={13} />
            </Link>
          </CardHeader>
          <CardContent className="pt-0">
            {!data || data.recent_transactions.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No financial transactions recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-border/60">
                {data.recent_transactions.map((tx) => (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium capitalize text-foreground">
                        {tx.transaction_type.replace(/_/g, " ")}
                      </p>
                      <p className="truncate text-[11px] text-muted-foreground">
                        {tx.description || tx.transaction_reference}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 text-xs font-semibold tabular-nums ${
                        tx.direction === "credit"
                          ? "text-emerald-700"
                          : "text-rose-600"
                      }`}
                    >
                      {tx.direction === "credit" ? "+" : "-"}
                      {formatMoney(tx.amount, tx.currency)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
