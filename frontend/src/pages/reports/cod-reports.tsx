import { useCallback, useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { format, subDays } from "date-fns";
import {
  Banknote,
  CheckCircle2,
  Clock,
  Landmark,
  MapPin,
  TrendingUp,
} from "lucide-react";
import { Link } from "react-router-dom";

import { ReportExportActions } from "@/components/reports/report-export-actions";
import {
  ReportFiltersBar,
  type FilterOption,
} from "@/components/reports/report-filters-bar";
import { ReportKpiCard } from "@/components/reports/report-kpi-card";
import { ReportPaginationFooter } from "@/components/reports/report-pagination";
import { openStandalonePrint } from "@/components/reports/report-print-template";
import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { DataTable } from "@/components/table/data-table";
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
import { formatMoney } from "@/services/finance.service";
import {
  formatDateRangeLabel,
  reportService,
} from "@/services/report.service";
import type {
  CodDailyTrendPoint,
  CodReportResponse,
  CodReportRow,
} from "@/types/report";

const COD_STATUS_OPTIONS: FilterOption[] = [
  { value: "pending", label: "Pending" },
  { value: "collected", label: "Collected" },
  { value: "partially_collected", label: "Partially Collected" },
  { value: "failed", label: "Failed" },
  { value: "reversed", label: "Reversed" },
];

function CodDailyChart({
  data,
  currency,
  loading,
}: {
  data: CodDailyTrendPoint[];
  currency: string;
  loading: boolean;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxVal = useMemo(() => {
    const raw = Math.max(
      ...data.map((d) => Math.max(d.expected_amount, d.collected_amount)),
      0,
    );
    if (raw <= 100) return 100;
    return Math.ceil(raw / 4 / 100) * 400;
  }, [data]);

  const svgW = 720;
  const svgH = 210;
  const padL = 54;
  const padR = 16;
  const padT = 18;
  const padB = 30;
  const chartW = svgW - padL - padR;
  const chartH = svgH - padT - padB;

  const getX = (i: number) =>
    data.length <= 1 ? padL + chartW / 2 : padL + (i / (data.length - 1)) * chartW;
  const getY = (v: number) =>
    padT + chartH - (maxVal > 0 ? (v / maxVal) * chartH : 0);

  const makePath = (getter: (p: CodDailyTrendPoint) => number) =>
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
    return <Skeleton className="h-[210px] w-full rounded-xl" />;
  }

  if (data.length === 0) {
    return (
      <div className="flex h-[210px] items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 text-xs text-muted-foreground">
        No COD trend data for the selected filters.
      </div>
    );
  }

  return (
    <div className="relative">
      <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          Expected COD
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
          Collected COD
        </span>
      </div>

      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="h-[210px] w-full overflow-visible"
        role="img"
        aria-label="Daily COD expected vs collected trend"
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
                className="fill-muted-foreground text-[9px]"
              >
                {tick >= 1000 ? `${(tick / 1000).toFixed(0)}k` : tick}
              </text>
            </g>
          );
        })}

        <path
          d={makePath((p) => p.expected_amount)}
          fill="none"
          stroke="#F59E0B"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d={makePath((p) => p.collected_amount)}
          fill="none"
          stroke="#10B981"
          strokeWidth="2.2"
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
          className="pointer-events-none absolute top-2 z-10 min-w-[170px] rounded-xl border border-border bg-card/95 px-3 py-2 text-xs shadow-lg backdrop-blur-xs"
          style={{
            left: `${Math.min(Math.max((getX(hoveredIdx) / svgW) * 100, 14), 76)}%`,
            transform: "translateX(-50%)",
          }}
        >
          <p className="font-semibold text-foreground">
            {active.label} ({active.date})
          </p>
          <div className="mt-1 space-y-0.5 tabular-nums">
            <p className="flex justify-between gap-2 text-amber-600">
              <span>Expected:</span>
              <span className="font-semibold">
                {formatMoney(active.expected_amount, currency)}
              </span>
            </p>
            <p className="flex justify-between gap-2 text-emerald-700">
              <span>Collected:</span>
              <span className="font-semibold">
                {formatMoney(active.collected_amount, currency)}
              </span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

export default function CodReportsPage() {
  const defaultFrom = format(subDays(new Date(), 29), "yyyy-MM-dd");
  const defaultTo = format(new Date(), "yyyy-MM-dd");

  const [dateFrom, setDateFrom] = useState(defaultFrom);
  const [dateTo, setDateTo] = useState(defaultTo);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [city, setCity] = useState("all");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<CodReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reportService.getCodReport({
        page,
        per_page: 20,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        status: status === "all" ? undefined : status,
        city: city === "all" ? undefined : city,
        search: search.trim() || undefined,
      });
      setData(res);
      setError("");
    } catch (err) {
      setError(extractApiError(err, "Failed to load COD report.").message);
    } finally {
      setLoading(false);
    }
  }, [page, dateFrom, dateTo, status, city, search]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleReset = () => {
    setDateFrom("");
    setDateTo("");
    setSearch("");
    setStatus("all");
    setCity("all");
    setPage(1);
  };

  const columns = useMemo<ColumnDef<CodReportRow>[]>(
    () => [
      {
        accessorKey: "tracking_number",
        header: "Tracking / Order",
        cell: ({ row }) => (
          <div className="min-w-[140px]">
            <Link
              to={`/shipments/${encodeURIComponent(row.original.tracking_number)}`}
              className="font-semibold tabular-nums text-primary hover:underline"
            >
              {row.original.tracking_number}
            </Link>
            {row.original.order_reference && (
              <p className="text-[11px] text-muted-foreground">
                Ref: {row.original.order_reference}
              </p>
            )}
          </div>
        ),
      },
      {
        accessorKey: "receiver_name",
        header: "Receiver / City",
        cell: ({ row }) => (
          <div className="min-w-[130px]">
            <p className="font-medium text-foreground">
              {row.original.receiver_name}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {row.original.delivery_city}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "expected_amount",
        header: "Expected COD",
        cell: ({ row }) => (
          <span className="text-xs font-medium tabular-nums text-foreground">
            {formatMoney(row.original.expected_amount, row.original.currency)}
          </span>
        ),
      },
      {
        accessorKey: "collected_amount",
        header: "Collected COD",
        cell: ({ row }) => (
          <span className="text-xs font-semibold tabular-nums text-emerald-700">
            {formatMoney(row.original.collected_amount, row.original.currency)}
          </span>
        ),
      },
      {
        accessorKey: "total_charges",
        header: "Shipping Fee",
        cell: ({ row }) => (
          <span className="text-xs tabular-nums text-muted-foreground">
            {formatMoney(row.original.total_charges, row.original.currency)}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "COD Status",
        cell: ({ row }) => <ShipmentStatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "shipment_status",
        header: "Shipment",
        cell: ({ row }) => (
          <ShipmentStatusBadge status={row.original.shipment_status} />
        ),
      },
      {
        accessorKey: "collected_at",
        header: "Collected At",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
            {row.original.collected_at
              ? row.original.collected_at.slice(0, 10)
              : "—"}
          </span>
        ),
      },
    ],
    [],
  );

  const summary = data?.summary;
  const currency = summary?.currency ?? "PKR";

  const handlePrint = () => {
    if (!data) return;
    openStandalonePrint({
      title: "COD Report",
      subtitle: "Cash on Delivery collection performance, pending balances, and payout summary",
      badge: "COD Report",
      orientation: "portrait",
      metaItems: [
        { label: "Date Range", value: formatDateRangeLabel(dateFrom, dateTo) },
        { label: "COD Status", value: status === "all" ? "All" : status.replace(/_/g, " ") },
        { label: "City", value: city === "all" ? "All Cities" : city },
        { label: "Records Printed", value: `${data.collections.length} of ${data.pagination.total}` },
      ],
      kpis: [
        { label: "Expected COD", value: formatMoney(data.summary.total_expected, currency), sublabel: `${data.summary.total_count} shipment(s)` },
        { label: "Collected COD", value: formatMoney(data.summary.total_collected, currency), sublabel: `${data.summary.collection_rate}% rate`, tone: "success" },
        { label: "Pending Collection", value: formatMoney(data.summary.pending_amount, currency), sublabel: `${data.summary.pending_count} pending`, tone: "warning" },
        { label: "Shipping Deductions", value: formatMoney(data.summary.shipping_deductions, currency), tone: "danger" },
        { label: "Net Settled Payouts", value: formatMoney(data.summary.net_settled, currency), sublabel: `${data.summary.paid_settlements_count} paid`, tone: "primary" },
      ],
      sections: [
        {
          title: "COD Collections",
          columns: [
            { label: "Tracking #" },
            { label: "Order Ref" },
            { label: "Receiver" },
            { label: "City" },
            { label: "Expected COD", align: "right" },
            { label: "Collected COD", align: "right" },
            { label: "Shipping Fee", align: "right" },
            { label: "COD Status", align: "center" },
            { label: "Shipment", align: "center" },
            { label: "Collected At", align: "right" },
          ],
          rows: data.collections.map((c) => [
            c.tracking_number,
            c.order_reference,
            c.receiver_name,
            c.delivery_city,
            formatMoney(c.expected_amount, c.currency),
            formatMoney(c.collected_amount, c.currency),
            formatMoney(c.total_charges, c.currency),
            c.status.replace(/_/g, " ").toUpperCase(),
            c.shipment_status.replace(/_/g, " ").toUpperCase(),
            c.collected_at ? c.collected_at.slice(0, 10) : "—",
          ]),
          emptyText: "No COD records found for the selected filters.",
        },
        ...(data.city_breakdown.length > 0
          ? [
              {
                title: "City-wise COD Summary",
                columns: [
                  { label: "City" },
                  { label: "Shipments", align: "right" as const },
                  { label: "Expected", align: "right" as const },
                  { label: "Collected", align: "right" as const },
                  { label: "Pending", align: "right" as const },
                  { label: "Collection Rate", align: "right" as const },
                ],
                rows: data.city_breakdown.map((c) => [
                  c.city,
                  c.count,
                  formatMoney(c.expected_amount, currency),
                  formatMoney(c.collected_amount, currency),
                  formatMoney(c.pending_amount, currency),
                  `${c.collection_rate}%`,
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
          title="COD Reports"
          description={`Cash on Delivery collection performance, pending balances, and payout summary · ${formatDateRangeLabel(dateFrom, dateTo)}`}
        />
        <ReportExportActions
          reportType="cod"
          onPrint={handlePrint}
          disabled={!data}
          filters={{
            date_from: dateFrom || undefined,
            date_to: dateTo || undefined,
            status,
            city,
            search: search.trim() || undefined,
          }}
        />
      </div>

      <ReportFiltersBar
        dateFrom={dateFrom}
        dateTo={dateTo}
        onDateRangeChange={(from, to) => {
          setDateFrom(from);
          setDateTo(to);
          setPage(1);
        }}
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search CN, order ref, receiver, courier ref..."
        status={status}
        onStatusChange={(val) => {
          setStatus(val);
          setPage(1);
        }}
        statusOptions={COD_STATUS_OPTIONS}
        city={city}
        onCityChange={(val) => {
          setCity(val);
          setPage(1);
        }}
        cities={data?.cities ?? []}
        onReset={handleReset}
      />

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ReportKpiCard
          label="Expected COD"
          value={formatMoney(summary?.total_expected ?? 0, currency)}
          sublabel={`${summary?.total_count ?? 0} COD shipment(s)`}
          icon={<Banknote size={18} />}
          loading={loading && !data}
        />
        <ReportKpiCard
          label="Collected COD"
          value={formatMoney(summary?.total_collected ?? 0, currency)}
          sublabel={`${summary?.collection_rate ?? 0}% collection rate`}
          icon={<CheckCircle2 size={18} />}
          valueClassName="text-emerald-700"
          iconClassName="bg-emerald-50 text-emerald-600"
          loading={loading && !data}
        />
        <ReportKpiCard
          label="Pending Collection"
          value={formatMoney(summary?.pending_amount ?? 0, currency)}
          sublabel={`${summary?.pending_count ?? 0} pending · ${summary?.failed_count ?? 0} failed`}
          icon={<Clock size={18} />}
          valueClassName="text-amber-600"
          iconClassName="bg-amber-50 text-amber-600"
          loading={loading && !data}
        />
        <ReportKpiCard
          label="Net Settled Payouts"
          value={formatMoney(summary?.net_settled ?? 0, currency)}
          sublabel={`${summary?.paid_settlements_count ?? 0} paid · Fees: ${formatMoney(summary?.shipping_deductions ?? 0, currency)}`}
          icon={<Landmark size={18} />}
          valueClassName="text-primary"
          loading={loading && !data}
        />
      </div>

      {/* Trend & City Breakdown */}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)] lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <TrendingUp size={16} className="text-primary" />
              COD Expected vs Collected
            </CardTitle>
            <CardDescription>
              Daily COD collection trajectory for the selected period
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <CodDailyChart
              data={data?.daily_trend ?? []}
              currency={currency}
              loading={loading}
            />
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <MapPin size={16} className="text-primary" />
              Top Cities by COD
            </CardTitle>
            <CardDescription>
              Collection rate across destination cities
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 pt-2">
            {!data?.city_breakdown.length ? (
              <p className="py-10 text-center text-xs text-muted-foreground">
                No city COD data available.
              </p>
            ) : (
              data.city_breakdown.slice(0, 6).map((c) => (
                <div key={c.city} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-foreground">
                      {c.city}
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      <strong className="text-emerald-700">
                        {c.collection_rate}%
                      </strong>{" "}
                      · {formatMoney(c.collected_amount, currency)}
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-emerald-500"
                      style={{ width: `${Math.min(100, c.collection_rate)}%` }}
                    />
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

      {/* Detailed COD Table */}
      <Card className="gap-0 overflow-hidden rounded-2xl border-border/80 py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="p-0">
          <DataTable
            columns={columns}
            data={data?.collections ?? []}
            loading={loading}
            emptyState={
              <div className="flex min-h-56 flex-col items-center justify-center p-8 text-center">
                <Banknote size={28} className="text-muted-foreground/50" />
                <p className="mt-2 text-sm font-medium text-foreground">
                  No COD records found
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Try adjusting your date range or filters.
                </p>
              </div>
            }
          />
          <ReportPaginationFooter
            pagination={data?.pagination}
            page={page}
            onPageChange={setPage}
            itemLabel="COD records"
          />
        </CardContent>
      </Card>
    </div>
  );
}
