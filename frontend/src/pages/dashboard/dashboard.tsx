import { useCallback, useEffect, useState } from "react";
import { FileSpreadsheet, Plus, RefreshCw, Truck } from "lucide-react";
import { Link } from "react-router-dom";

import { DashboardActivity } from "@/components/dashboard/dashboard-activity";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { DashboardStatsGrid } from "@/components/dashboard/dashboard-stats";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/hooks/use-auth";
import { extractApiError } from "@/lib/axios";
import { exportRowsToXlsx } from "@/lib/excel";
import { dashboardService } from "@/services/dashboard.service";
import type {
  DashboardOverviewResponse,
  DashboardRange,
} from "@/types/dashboard";
import Heading from "@/components/ui/heading";

export default function DashboardPage() {
  const { user } = useAuth();
  const [range, setRange] = useState<DashboardRange>(30);
  const [data, setData] = useState<DashboardOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const fetchDashboard = useCallback(
    async (selectedRange: DashboardRange, isManualRefresh = false) => {
      if (isManualRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      try {
        const res = await dashboardService.getOverview(selectedRange);
        setData(res);
        setError("");
      } catch (err) {
        setError(
          extractApiError(err, "Failed to load dashboard overview.").message,
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    void fetchDashboard(range);
  }, [range, fetchDashboard]);

  const handleRangeChange = (nextRange: DashboardRange) => {
    if (nextRange !== range) {
      setRange(nextRange);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <Heading
          title={`Welcome back, ${user?.name}`}
          description="Here is a live overview of your courier shipments, deliveries, COD
            totals, and pickup activity."
        />

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!data || loading}
            onClick={() => {
              if (!data) return;
              exportRowsToXlsx(
                [
                  { Metric: "Total Shipments", Value: data.stats.total_shipments },
                  { Metric: "Pending / Booked", Value: data.stats.pending_shipments },
                  { Metric: "In Transit", Value: data.stats.in_transit_shipments },
                  { Metric: "Delivered", Value: data.stats.delivered_shipments },
                  { Metric: "Returned / Failed", Value: data.stats.returned_rto_shipments },
                  { Metric: "Cancelled", Value: data.stats.cancelled_shipments },
                  { Metric: "Unsettled COD (PKR)", Value: data.cod_overview?.unsettled_cod ?? 0 },
                  { Metric: "Settled This Month (PKR)", Value: data.cod_overview?.settled_this_month ?? 0 },
                  { Metric: "Credit Charges (PKR)", Value: data.credit_overview?.total_charges ?? 0 },
                  { Metric: "Credit Outstanding (PKR)", Value: data.credit_overview?.outstanding_balance ?? 0 },
                ],
                `Dashboard ${range}d`,
                `speeday-dashboard-${range}d.xlsx`,
              );
            }}
          >
            <FileSpreadsheet size={14} />
            Export Excel
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fetchDashboard(range, true)}
            disabled={loading || refreshing}
          >
            <RefreshCw
              size={14}
              className={refreshing ? "animate-spin" : undefined}
            />
            Refresh
          </Button>
          <Button
            variant="outline"
            size="sm"
            render={<Link to="/shipments/pickups" />}
          >
            <Truck size={14} />
            Pickups
          </Button>
          <Button
            size="sm"
            render={<Link to="/shipments/create" />}
          >
            <Plus size={14} />
            New Shipment
          </Button>
        </div>
      </div>

      {error && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive sm:flex-row sm:items-center">
          <span>{error}</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void fetchDashboard(range, true)}
            className="h-8 rounded-md border-destructive/30 text-destructive hover:bg-destructive/10"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Statistics Cards */}
      <DashboardStatsGrid stats={data?.stats ?? null} loading={loading} />

      {/* Separate COD & Credit Overviews */}
      {(data?.cod_overview || data?.credit_overview) && (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.cod_overview && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-semibold">
                  COD Overview (Owed to You)
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  render={<Link to="/finance/cod-collections" />}
                >
                  View COD
                </Button>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4 pt-2 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">Unsettled COD</p>
                  <p className="mt-1 text-sm font-bold tabular-nums">
                    PKR {data.cod_overview.unsettled_cod.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {data.cod_overview.unsettled_count} shipment(s)
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Settled This Month
                  </p>
                  <p className="mt-1 text-sm font-bold text-emerald-600 tabular-nums">
                    PKR {data.cod_overview.settled_this_month.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {data.cod_overview.settled_this_month_count} payout(s)
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Last Payout</p>
                  <p className="mt-1 text-sm font-bold tabular-nums">
                    PKR {data.cod_overview.last_payout_amount.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {data.cod_overview.last_payout_date
                      ? new Date(
                          data.cod_overview.last_payout_date.replace(" ", "T"),
                        ).toLocaleDateString()
                      : "No payouts yet"}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}

          {data.credit_overview && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-semibold">
                  Credit Overview (Courier Charges)
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  render={<Link to="/finance/credit-ledger" />}
                >
                  Credit Ledger
                </Button>
              </CardHeader>
              <CardContent className="grid grid-cols-2 gap-4 pt-2 sm:grid-cols-3">
                <div>
                  <p className="text-xs text-muted-foreground">
                    Total Charges
                  </p>
                  <p className="mt-1 text-sm font-bold tabular-nums">
                    PKR {data.credit_overview.total_charges.toLocaleString()}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">
                    Outstanding Credit
                  </p>
                  <p className="mt-1 text-sm font-bold text-primary tabular-nums">
                    PKR{" "}
                    {data.credit_overview.outstanding_balance.toLocaleString()}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {data.credit_overview.outstanding_invoices_count} invoice(s)
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Overdue</p>
                  <p className="mt-1 text-sm font-bold text-destructive tabular-nums">
                    PKR {data.credit_overview.overdue_amount.toLocaleString()}
                  </p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Needs Attention */}
      {data?.needs_attention && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link
            to="/shipments/advice"
            className="flex items-center justify-between rounded-xl border bg-card p-3.5 text-xs transition hover:bg-muted/50"
          >
            <span className="font-medium">Pending Shipper Advice</span>
            <span className="rounded-md bg-amber-500/10 px-2 py-0.5 font-semibold text-amber-700 tabular-nums">
              {data.needs_attention.pending_advice}
            </span>
          </Link>
          <Link
            to="/shipments/load-sheets"
            className="flex items-center justify-between rounded-xl border bg-card p-3.5 text-xs transition hover:bg-muted/50"
          >
            <span className="font-medium">Unassigned Load Sheet</span>
            <span className="rounded-md bg-muted px-2 py-0.5 font-semibold tabular-nums">
              {data.needs_attention.unassigned_load_sheet_shipments}
            </span>
          </Link>
          <Link
            to="/finance/credit-ledger"
            className="flex items-center justify-between rounded-xl border bg-card p-3.5 text-xs transition hover:bg-muted/50"
          >
            <span className="font-medium">Overdue Credit Invoices</span>
            <span className="rounded-md bg-destructive/10 px-2 py-0.5 font-semibold text-destructive tabular-nums">
              {data.needs_attention.overdue_credit_invoices}
            </span>
          </Link>
          <Link
            to="/complaints"
            className="flex items-center justify-between rounded-xl border bg-card p-3.5 text-xs transition hover:bg-muted/50"
          >
            <span className="font-medium">Unread Support Replies</span>
            <span className="rounded-md bg-primary/10 px-2 py-0.5 font-semibold text-primary tabular-nums">
              {data.needs_attention.unread_complaint_replies}
            </span>
          </Link>
        </div>
      )}

      {/* Charts */}
      <DashboardCharts
        shipmentsOverTime={data?.charts.shipments_over_time ?? []}
        statusDistribution={data?.charts.status_distribution ?? []}
        deliveryOutcome={data?.charts.delivery_outcome ?? null}
        range={range}
        onRangeChange={handleRangeChange}
        loading={loading}
      />

      {/* Recent Activity */}
      <DashboardActivity
        shipments={data?.recent.shipments ?? []}
        trackingUpdates={data?.recent.tracking_updates ?? []}
        pickupRequests={data?.recent.pickup_requests ?? []}
        loading={loading}
      />
    </div>
  );
}
