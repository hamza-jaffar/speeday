import { useCallback, useEffect, useMemo, useState } from "react";
import { format, subDays } from "date-fns";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  RotateCcw,
  TrendingUp,
} from "lucide-react";

import { ReportExportActions } from "@/components/reports/report-export-actions";
import { ReportFiltersBar } from "@/components/reports/report-filters-bar";
import { ReportKpiCard } from "@/components/reports/report-kpi-card";
import { openStandalonePrint } from "@/components/reports/report-print-template";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Heading from "@/components/ui/heading";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { extractApiError } from "@/lib/axios";
import { formatMoney } from "@/services/finance.service";
import {
  formatDateRangeLabel,
  formatDurationHours,
  reportService,
} from "@/services/report.service";
import type {
  DeliveryPerformanceDailyPoint,
  DeliveryPerformanceResponse,
} from "@/types/report";

function DailyPerformanceChart({
  data,
  loading,
}: {
  data: DeliveryPerformanceDailyPoint[];
  loading: boolean;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxVal = useMemo(() => {
    const raw = Math.max(...data.map((d) => d.total), 0);
    if (raw <= 4) return 4;
    return Math.ceil(raw / 4) * 4;
  }, [data]);

  const svgW = 720;
  const svgH = 220;
  const padL = 34;
  const padR = 16;
  const padT = 18;
  const padB = 32;
  const chartW = svgW - padL - padR;
  const chartH = svgH - padT - padB;

  const getX = (i: number) =>
    data.length <= 1 ? padL + chartW / 2 : padL + (i / (data.length - 1)) * chartW;
  const getY = (v: number) =>
    padT + chartH - (maxVal > 0 ? (v / maxVal) * chartH : 0);

  const makePath = (getter: (p: DeliveryPerformanceDailyPoint) => number) =>
    data
      .map(
        (p, i) =>
          `${i === 0 ? "M" : "L"} ${getX(i).toFixed(2)} ${getY(getter(p)).toFixed(2)}`,
      )
      .join(" ");

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxVal * t));
  const step = data.length <= 7 ? 1 : data.length <= 14 ? 2 : data.length <= 31 ? 5 : 12;
  const active = hoveredIdx !== null ? data[hoveredIdx] : null;

  if (loading && data.length === 0) {
    return <Skeleton className="h-[220px] w-full rounded-xl" />;
  }

  if (data.length === 0) {
    return (
      <div className="flex h-[220px] items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 text-xs text-muted-foreground">
        No daily performance data for the selected filters.
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-primary" />
          Total Booked
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          Delivered
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
          Failed / RTO
        </span>
      </div>

      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="h-[220px] w-full overflow-visible"
        role="img"
        aria-label="Daily delivery performance chart"
        onMouseLeave={() => setHoveredIdx(null)}
      >
        {yTicks.map((tick) => {
          const y = getY(tick);
          return (
            <g key={tick}>
              <line
                x1={padL}
                x2={svgW - padR}
                y1={y}
                y2={y}
                stroke="#E8E2DA"
                strokeDasharray={tick === 0 ? undefined : "4 4"}
              />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-muted-foreground text-[10px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        <path
          d={makePath((p) => p.total)}
          fill="none"
          stroke="#EB6119"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={makePath((p) => p.delivered)}
          fill="none"
          stroke="#10B981"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={makePath((p) => p.failed + p.returned)}
          fill="none"
          stroke="#F43F5E"
          strokeWidth="1.8"
          strokeDasharray="4 3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {data.map((p, i) => {
          const x = getX(i);
          const sliceW = data.length > 1 ? chartW / (data.length - 1) : chartW;
          return (
            <g key={p.date}>
              {(i % step === 0 || i === data.length - 1) && (
                <text
                  x={x}
                  y={svgH - 8}
                  textAnchor={
                    i === 0 ? "start" : i === data.length - 1 ? "end" : "middle"
                  }
                  className="fill-muted-foreground text-[10px]"
                >
                  {p.label}
                </text>
              )}
              <rect
                x={x - sliceW / 2}
                y={padT}
                width={Math.max(sliceW, 8)}
                height={chartH}
                fill="transparent"
                className="cursor-crosshair"
                onMouseEnter={() => setHoveredIdx(i)}
              />
            </g>
          );
        })}
      </svg>

      {active && hoveredIdx !== null && (
        <div
          className="pointer-events-none absolute top-2 z-10 min-w-[155px] rounded-xl border border-border bg-card/95 px-3 py-2 text-xs shadow-lg backdrop-blur-xs"
          style={{
            left: `${Math.min(Math.max((getX(hoveredIdx) / svgW) * 100, 14), 76)}%`,
            transform: "translateX(-50%)",
          }}
        >
          <p className="font-semibold text-foreground">
            {active.label} ({active.date})
          </p>
          <div className="mt-1 space-y-0.5 tabular-nums">
            <p className="flex justify-between">
              <span className="text-muted-foreground">Total:</span>
              <span className="font-semibold">{active.total}</span>
            </p>
            <p className="flex justify-between text-emerald-700">
              <span>Delivered:</span>
              <span className="font-semibold">{active.delivered}</span>
            </p>
            <p className="flex justify-between text-rose-600">
              <span>Failed/RTO:</span>
              <span className="font-semibold">
                {active.failed + active.returned}
              </span>
            </p>
            <p className="flex justify-between border-t border-border pt-1">
              <span className="text-muted-foreground">Success:</span>
              <span className="font-bold">{active.success_rate}%</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DeliveryPerformancePage() {
  const defaultFrom = format(subDays(new Date(), 29), "yyyy-MM-dd");
  const defaultTo = format(new Date(), "yyyy-MM-dd");

  const [dateFrom, setDateFrom] = useState(defaultFrom);
  const [dateTo, setDateTo] = useState(defaultTo);
  const [city, setCity] = useState("all");
  const [paymentType, setPaymentType] = useState("all");

  const [data, setData] = useState<DeliveryPerformanceResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reportService.getDeliveryPerformance({
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        city: city === "all" ? undefined : city,
        payment_type: paymentType === "all" ? undefined : paymentType,
      });
      setData(res);
      setError("");
    } catch (err) {
      setError(
        extractApiError(err, "Failed to load delivery performance report.")
          .message,
      );
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, city, paymentType]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleReset = () => {
    setDateFrom("");
    setDateTo("");
    setCity("all");
    setPaymentType("all");
  };

  const summary = data?.summary;
  const currency = summary?.currency ?? "PKR";

  const handlePrint = () => {
    if (!data) return;
    openStandalonePrint({
      title: "Delivery Performance Report",
      subtitle: "Success rates, transit times, and city-wise fulfillment SLA",
      badge: "SLA Report",
      orientation: "portrait",
      metaItems: [
        { label: "Date Range", value: formatDateRangeLabel(dateFrom, dateTo) },
        { label: "City Filter", value: city === "all" ? "All Cities" : city },
        { label: "Payment Type", value: paymentType === "all" ? "All" : paymentType.toUpperCase() },
        { label: "Evaluated Shipments", value: String(data.summary.evaluated) },
      ],
      kpis: [
        { label: "Success Rate", value: `${data.summary.success_rate}%`, sublabel: `${data.summary.delivered} delivered`, tone: "success" },
        { label: "Failure Rate", value: `${data.summary.failure_rate}%`, sublabel: `${data.summary.delivery_failed} failed`, tone: "warning" },
        { label: "RTO Rate", value: `${data.summary.rto_rate}%`, sublabel: `${data.summary.returned} returned`, tone: "danger" },
        { label: "Avg Delivery Time", value: formatDurationHours(data.summary.avg_delivery_hours) },
        { label: "Delivered COD", value: formatMoney(data.summary.delivered_cod, currency), tone: "primary" },
      ],
      sections: [
        {
          title: "City-wise Delivery Performance",
          columns: [
            { label: "City" },
            { label: "Total", align: "right" },
            { label: "Delivered", align: "right" },
            { label: "Failed", align: "right" },
            { label: "Returned", align: "right" },
            { label: "In Progress", align: "right" },
            { label: "Success Rate", align: "right" },
            { label: "RTO Rate", align: "right" },
            { label: "Avg Time", align: "right" },
            { label: "COD Volume", align: "right" },
          ],
          rows: data.city_performance.map((c) => [
            c.city,
            c.total,
            c.delivered,
            c.delivery_failed,
            c.returned,
            c.in_progress,
            `${c.success_rate}%`,
            `${c.rto_rate}%`,
            formatDurationHours(c.avg_delivery_hours),
            formatMoney(c.total_cod, currency),
          ]),
          emptyText: "No city performance data for the selected filters.",
        },
        ...(data.payment_breakdown.length > 0
          ? [
              {
                title: "COD vs Prepaid Comparison",
                columns: [
                  { label: "Payment Type" },
                  { label: "Total", align: "right" as const },
                  { label: "Delivered", align: "right" as const },
                  { label: "Failed / RTO", align: "right" as const },
                  { label: "Cancelled", align: "right" as const },
                  { label: "Success Rate", align: "right" as const },
                ],
                rows: data.payment_breakdown.map((p) => [
                  p.payment_type.toUpperCase(),
                  p.total,
                  p.delivered,
                  p.failed_or_returned,
                  p.cancelled,
                  `${p.success_rate}%`,
                ]),
              },
            ]
          : []),
      ],
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="Delivery Performance"
          description={`Success rates, transit times, and city-wise fulfillment SLA · ${formatDateRangeLabel(dateFrom, dateTo)}`}
        />
        <ReportExportActions
          reportType="delivery-performance"
          onPrint={handlePrint}
          disabled={!data}
          filters={{
            date_from: dateFrom || undefined,
            date_to: dateTo || undefined,
            city,
            payment_type: paymentType,
          }}
        />
      </div>

      <ReportFiltersBar
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateRangeChange={(from, to) => {
          setDateFrom(from);
          setDateTo(to);
        }}
        city={city}
        onCityChange={setCity}
        cities={data?.cities ?? []}
        paymentType={paymentType}
        onPaymentTypeChange={setPaymentType}
        onReset={handleReset}
      />

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ReportKpiCard
          label="Delivery Success Rate"
          value={`${summary?.success_rate ?? 0}%`}
          sublabel={`${summary?.delivered ?? 0} delivered of ${summary?.evaluated ?? 0} evaluated`}
          icon={<CheckCircle2 size={18} />}
          valueClassName="text-emerald-700"
          iconClassName="bg-emerald-50 text-emerald-600"
          loading={loading && !data}
        />
        <ReportKpiCard
          label="Failure / Attempt Rate"
          value={`${summary?.failure_rate ?? 0}%`}
          sublabel={`${summary?.delivery_failed ?? 0} failed · ${summary?.returned ?? 0} returned`}
          icon={<AlertTriangle size={18} />}
          valueClassName="text-orange-600"
          iconClassName="bg-orange-50 text-orange-600"
          loading={loading && !data}
        />
        <ReportKpiCard
          label="RTO Rate"
          value={`${summary?.rto_rate ?? 0}%`}
          sublabel={`Cancellation rate: ${summary?.cancellation_rate ?? 0}%`}
          icon={<RotateCcw size={18} />}
          valueClassName="text-rose-600"
          iconClassName="bg-rose-50 text-rose-600"
          loading={loading && !data}
        />
        <ReportKpiCard
          label="Avg Delivery Time"
          value={formatDurationHours(summary?.avg_delivery_hours ?? null)}
          sublabel={
            summary?.avg_delivery_hours !== null
              ? "Based on recorded delivered events"
              : "No delivered event timestamps yet"
          }
          icon={<Clock size={18} />}
          loading={loading && !data}
        />
      </div>

      {/* Charts Row */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)] lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <TrendingUp size={16} className="text-primary" />
              Daily Delivery Trend
            </CardTitle>
            <CardDescription>
              Daily volume compared against delivered and failed/RTO outcomes
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <DailyPerformanceChart
              data={data?.daily_trend ?? []}
              loading={loading}
            />
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardHeader className="pb-2">
            <CardTitle className="text-base font-semibold">
              COD vs Prepaid
            </CardTitle>
            <CardDescription>
              Delivery performance by payment method
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 pt-2">
            {!data?.payment_breakdown.length ? (
              <p className="py-10 text-center text-xs text-muted-foreground">
                No payment breakdown data available.
              </p>
            ) : (
              data.payment_breakdown.map((p) => (
                <div
                  key={p.payment_type}
                  className="space-y-2 rounded-xl border border-border/70 bg-background/60 p-3.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-foreground">
                      {p.payment_type}
                    </span>
                    <span className="text-sm font-bold tabular-nums text-emerald-700">
                      {p.success_rate}% success
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.min(100, p.success_rate)}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap justify-between gap-2 text-[11px] tabular-nums text-muted-foreground">
                    <span>{p.total} total</span>
                    <span>{p.delivered} delivered</span>
                    <span className="text-rose-600">
                      {p.failed_or_returned} failed/RTO
                    </span>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* City-wise Performance Table */}
      <Card className="gap-0 overflow-hidden rounded-2xl border-border/80 py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="border-b border-border px-5 py-4">
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <MapPin size={16} className="text-primary" />
            City-wise Delivery Performance
          </CardTitle>
          <CardDescription>
            Compare delivery success rate, RTO ratio, and transit time across
            destination cities
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {!data?.city_performance.length ? (
            <div className="flex min-h-48 items-center justify-center p-8 text-xs text-muted-foreground">
              {loading
                ? "Loading city performance..."
                : "No city performance data for the selected filters."}
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead>City</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Delivered</TableHead>
                  <TableHead className="text-right">Failed / RTO</TableHead>
                  <TableHead className="text-right">In Progress</TableHead>
                  <TableHead className="w-[180px]">Success Rate</TableHead>
                  <TableHead className="text-right">Avg Time</TableHead>
                  <TableHead className="text-right">COD Volume</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.city_performance.map((c) => (
                  <TableRow key={c.city}>
                    <TableCell className="font-medium text-foreground">
                      {c.city}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {c.total}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-emerald-700">
                      {c.delivered}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-rose-600">
                      {c.delivery_failed + c.returned}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {c.in_progress}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${Math.min(100, c.success_rate)}%` }}
                          />
                        </div>
                        <span className="w-11 text-right text-xs font-semibold tabular-nums">
                          {c.success_rate}%
                        </span>
                      </div>
                    </TableCell>
                    <TableCell className="text-right text-xs tabular-nums text-muted-foreground">
                      {formatDurationHours(c.avg_delivery_hours)}
                    </TableCell>
                    <TableCell className="text-right text-xs font-medium tabular-nums">
                      {formatMoney(c.total_cod, currency)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
