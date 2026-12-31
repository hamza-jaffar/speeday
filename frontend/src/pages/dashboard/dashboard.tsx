import { useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw, ShieldCheck, Truck } from "lucide-react";
import { Link } from "react-router-dom";

import { DashboardActivity } from "@/components/dashboard/dashboard-activity";
import { DashboardCharts } from "@/components/dashboard/dashboard-charts";
import { DashboardStatsGrid } from "@/components/dashboard/dashboard-stats";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { extractApiError } from "@/lib/axios";
import { dashboardService } from "@/services/dashboard.service";
import type {
  DashboardOverviewResponse,
  DashboardRange,
} from "@/types/dashboard";
import Heading from "@/components/ui/heading";

export default function DashboardPage() {
  const { user, merchant } = useAuth();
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
            onClick={() => void fetchDashboard(range, true)}
            disabled={loading || refreshing}
            className="h-9 rounded-lg"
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
            className="h-9 rounded-lg"
            render={<Link to="/shipments/pickups" />}
          >
            <Truck size={14} />
            Pickups
          </Button>
          <Button
            size="sm"
            className="h-9 rounded-lg"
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
