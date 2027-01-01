import { useCallback, useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { format, subDays } from "date-fns";
import {
  AlertCircle,
  MapPin,
  PackageX,
  RotateCcw,
  ShieldAlert,
  Wallet,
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
import { extractApiError } from "@/lib/axios";
import { formatMoney } from "@/services/finance.service";
import {
  formatDateRangeLabel,
  reportService,
} from "@/services/report.service";
import type { RtoReportResponse, RtoReportRow } from "@/types/report";

const RETURN_STATUS_OPTIONS: FilterOption[] = [
  { value: "requested", label: "Requested" },
  { value: "approved", label: "Approved" },
  { value: "in_transit", label: "In Transit" },
  { value: "received", label: "Received" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
];

export default function RtoReportsPage() {
  const defaultFrom = format(subDays(new Date(), 29), "yyyy-MM-dd");
  const defaultTo = format(new Date(), "yyyy-MM-dd");

  const [dateFrom, setDateFrom] = useState(defaultFrom);
  const [dateTo, setDateTo] = useState(defaultTo);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [returnType, setReturnType] = useState("all");
  const [city, setCity] = useState("all");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<RtoReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reportService.getRtoReport({
        page,
        per_page: 20,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        status: status === "all" ? undefined : status,
        return_type: returnType === "all" ? undefined : returnType,
        city: city === "all" ? undefined : city,
        search: search.trim() || undefined,
      });
      setData(res);
      setError("");
    } catch (err) {
      setError(extractApiError(err, "Failed to load RTO report.").message);
    } finally {
      setLoading(false);
    }
  }, [page, dateFrom, dateTo, status, returnType, city, search]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleReset = () => {
    setDateFrom("");
    setDateTo("");
    setSearch("");
    setStatus("all");
    setReturnType("all");
    setCity("all");
    setPage(1);
  };

  const columns = useMemo<ColumnDef<RtoReportRow>[]>(
    () => [
      {
        accessorKey: "return_reference",
        header: "Return / Tracking",
        cell: ({ row }) => (
          <div className="min-w-[145px]">
            <p className="font-semibold tabular-nums text-foreground">
              {row.original.return_reference}
            </p>
            <Link
              to={`/shipments/${encodeURIComponent(row.original.tracking_number)}`}
              className="text-[11px] tabular-nums text-primary hover:underline"
            >
              {row.original.tracking_number}
            </Link>
          </div>
        ),
      },
      {
        accessorKey: "return_type",
        header: "Type",
        cell: ({ row }) => (
          <span className="rounded-md border border-border bg-muted/50 px-2 py-0.5 text-[11px] font-medium uppercase text-foreground">
            {row.original.return_type === "rto" ? "RTO" : "Merchant Req"}
          </span>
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
        accessorKey: "reason",
        header: "Return Reason",
        cell: ({ row }) => (
          <p className="max-w-[230px] truncate text-xs text-muted-foreground" title={row.original.reason}>
            {row.original.reason}
          </p>
        ),
      },
      {
        accessorKey: "cod_amount",
        header: "COD at Risk",
        cell: ({ row }) => (
          <span className="text-xs font-semibold tabular-nums text-foreground">
            {row.original.payment_type === "cod"
              ? formatMoney(row.original.cod_amount, row.original.currency)
              : "Prepaid"}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <ShipmentStatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "requested_at",
        header: "Requested / Done",
        cell: ({ row }) => (
          <div className="whitespace-nowrap text-[11px] tabular-nums text-muted-foreground">
            <p>{row.original.requested_at.slice(0, 10)}</p>
            {row.original.completed_at && (
              <p className="text-emerald-700">
                ✓ {row.original.completed_at.slice(0, 10)}
              </p>
            )}
          </div>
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
      title: "RTO & Returns Report",
      subtitle: "Return-to-origin reasons, affected cities, and COD exposure",
      badge: "RTO Report",
      orientation: "portrait",
      metaItems: [
        { label: "Date Range", value: formatDateRangeLabel(dateFrom, dateTo) },
        { label: "Return Status", value: status === "all" ? "All" : status.replace(/_/g, " ") },
        { label: "Return Type", value: returnType === "all" ? "All" : returnType === "rto" ? "RTO" : "Merchant Requested" },
        { label: "City", value: city === "all" ? "All Cities" : city },
        { label: "Records Printed", value: `${data.returns.length} of ${data.pagination.total}` },
      ],
      kpis: [
        { label: "Total Returns", value: String(data.summary.total_returns), sublabel: `${data.summary.rto_count} RTO · ${data.summary.merchant_requested_count} merchant`, tone: "danger" },
        { label: "RTO Rate", value: `${data.summary.rto_rate}%`, sublabel: `Of ${data.summary.total_shipments_in_period} shipments`, tone: "warning" },
        { label: "COD at Risk", value: formatMoney(data.summary.cod_at_risk, currency) },
        { label: "Shipping Charges", value: formatMoney(data.summary.total_shipping_charges, currency) },
        { label: "Received Back", value: String(data.summary.received_count), sublabel: `${data.summary.in_transit_count} in transit`, tone: "success" },
      ],
      sections: [
        {
          title: "Return & RTO Details",
          columns: [
            { label: "Return Ref" },
            { label: "Tracking #" },
            { label: "Type", align: "center" },
            { label: "Receiver" },
            { label: "City" },
            { label: "Reason" },
            { label: "COD at Risk", align: "right" },
            { label: "Status", align: "center" },
            { label: "Requested", align: "right" },
          ],
          rows: data.returns.map((r) => [
            r.return_reference,
            r.tracking_number,
            r.return_type === "rto" ? "RTO" : "MERCHANT",
            r.receiver_name,
            r.delivery_city,
            r.reason,
            r.payment_type === "cod" ? formatMoney(r.cod_amount, r.currency) : "Prepaid",
            r.status.replace(/_/g, " ").toUpperCase(),
            r.requested_at.slice(0, 10),
          ]),
          emptyText: "No return or RTO records found for the selected filters.",
        },
        ...(data.reason_breakdown.length > 0
          ? [
              {
                title: "Top Return Reasons",
                columns: [
                  { label: "Reason" },
                  { label: "Count", align: "right" as const },
                  { label: "Share", align: "right" as const },
                  { label: "COD at Risk", align: "right" as const },
                ],
                rows: data.reason_breakdown.map((b) => [
                  b.reason,
                  b.count,
                  `${b.percentage}%`,
                  formatMoney(b.cod_at_risk, currency),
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
          title="RTO & Returns Reports"
          description={`Analyze return-to-origin reasons, affected cities, and COD exposure · ${formatDateRangeLabel(dateFrom, dateTo)}`}
        />
        <ReportExportActions
          reportType="rto"
          onPrint={handlePrint}
          disabled={!data}
          filters={{
            date_from: dateFrom || undefined,
            date_to: dateTo || undefined,
            status,
            return_type: returnType,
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
        searchPlaceholder="Search return ref, CN, reason, receiver..."
        status={status}
        onStatusChange={(val) => {
          setStatus(val);
          setPage(1);
        }}
        statusOptions={RETURN_STATUS_OPTIONS}
        returnType={returnType}
        onReturnTypeChange={(val) => {
          setReturnType(val);
          setPage(1);
        }}
        city={city}
        onCityChange={(val) => {
          setCity(val);
          setPage(1);
        }}
        cities={data?.cities ?? []}
        onReset={handleReset}
      />

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <ReportKpiCard
          label="Total Returns / RTO"
          value={(summary?.total_returns ?? 0).toLocaleString()}
          sublabel={`${summary?.rto_count ?? 0} courier RTO · ${summary?.merchant_requested_count ?? 0} merchant`}
          icon={<RotateCcw size={18} />}
          valueClassName="text-rose-600"
          iconClassName="bg-rose-50 text-rose-600"
          loading={loading && !data}
        />
        <ReportKpiCard
          label="RTO Rate"
          value={`${summary?.rto_rate ?? 0}%`}
          sublabel={`Of ${summary?.total_shipments_in_period ?? 0} shipments in range`}
          icon={<ShieldAlert size={18} />}
          valueClassName="text-orange-600"
          iconClassName="bg-orange-50 text-orange-600"
          loading={loading && !data}
        />
        <ReportKpiCard
          label="COD Value at Risk"
          value={formatMoney(summary?.cod_at_risk ?? 0, currency)}
          sublabel={`Shipping cost: ${formatMoney(summary?.total_shipping_charges ?? 0, currency)}`}
          icon={<Wallet size={18} />}
          loading={loading && !data}
        />
        <ReportKpiCard
          label="Return Pipeline"
          value={`${summary?.received_count ?? 0} received`}
          sublabel={`${summary?.in_transit_count ?? 0} in transit · ${summary?.requested_count ?? 0} requested`}
          icon={<AlertCircle size={18} />}
          loading={loading && !data}
        />
      </div>

      {/* Breakdown Cards */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">
              Top Return Reasons
            </CardTitle>
            <CardDescription>
              Most frequent causes of RTO and return requests
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!data?.reason_breakdown.length ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No return reason data for the selected filters.
              </p>
            ) : (
              data.reason_breakdown.map((item) => (
                <div key={item.reason} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-foreground">
                      {item.reason}
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      <strong className="text-foreground">{item.count}</strong> (
                      {item.percentage}%) ·{" "}
                      {formatMoney(item.cod_at_risk, currency)}
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-rose-500 transition-all duration-300"
                      style={{ width: `${Math.min(100, item.percentage)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <MapPin size={16} className="text-primary" />
              Cities with Highest RTO
            </CardTitle>
            <CardDescription>
              Destination cities contributing most returns
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!data?.city_breakdown.length ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No city return data for the selected filters.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.city_breakdown.map((c) => {
                  const maxTotal = data.city_breakdown[0]?.total_returns || 1;
                  const widthPct = Math.round((c.total_returns / maxTotal) * 100);
                  return (
                    <div key={c.city} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-foreground">
                          {c.city}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          <strong className="text-foreground">
                            {c.total_returns}
                          </strong>{" "}
                          ({c.rto_count} RTO) ·{" "}
                          {formatMoney(c.cod_at_risk, currency)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-orange-500 transition-all duration-300"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Detailed Returns Table */}
      <Card className="gap-0 overflow-hidden rounded-2xl border-border/80 py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="p-0">
          <DataTable
            columns={columns}
            data={data?.returns ?? []}
            loading={loading}
            emptyState={
              <div className="flex min-h-56 flex-col items-center justify-center p-8 text-center">
                <PackageX size={28} className="text-muted-foreground/50" />
                <p className="mt-2 text-sm font-medium text-foreground">
                  No return or RTO records found
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Try widening your date range or clearing filters.
                </p>
              </div>
            }
          />
          <ReportPaginationFooter
            pagination={data?.pagination}
            page={page}
            onPageChange={setPage}
            itemLabel="returns"
          />
        </CardContent>
      </Card>
    </div>
  );
}
