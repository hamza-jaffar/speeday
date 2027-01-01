import { useCallback, useEffect, useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { format, subDays } from "date-fns";
import {
  CheckCircle2,
  MapPin,
  Package,
  RotateCcw,
  Truck,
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
import type { ShipmentReportResponse, ShipmentReportRow } from "@/types/report";

const SHIPMENT_STATUS_OPTIONS: FilterOption[] = [
  { value: "pending", label: "Pending" },
  { value: "booked", label: "Booked" },
  { value: "pickup_requested", label: "Pickup Requested" },
  { value: "picked_up", label: "Picked Up" },
  { value: "in_transit", label: "In Transit" },
  { value: "out_for_delivery", label: "Out for Delivery" },
  { value: "delivered", label: "Delivered" },
  { value: "delivery_failed", label: "Delivery Failed" },
  { value: "returned", label: "Returned" },
  { value: "cancelled", label: "Cancelled" },
];

export default function ShipmentReportsPage() {
  const defaultFrom = format(subDays(new Date(), 29), "yyyy-MM-dd");
  const defaultTo = format(new Date(), "yyyy-MM-dd");

  const [dateFrom, setDateFrom] = useState(defaultFrom);
  const [dateTo, setDateTo] = useState(defaultTo);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [paymentType, setPaymentType] = useState("all");
  const [city, setCity] = useState("all");
  const [page, setPage] = useState(1);

  const [data, setData] = useState<ShipmentReportResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await reportService.getShipmentsReport({
        page,
        per_page: 20,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        status: status === "all" ? undefined : status,
        payment_type: paymentType === "all" ? undefined : paymentType,
        city: city === "all" ? undefined : city,
        search: search.trim() || undefined,
      });
      setData(res);
      setError("");
    } catch (err) {
      setError(extractApiError(err, "Failed to load shipment report.").message);
    } finally {
      setLoading(false);
    }
  }, [page, dateFrom, dateTo, status, paymentType, city, search]);

  useEffect(() => {
    void loadReport();
  }, [loadReport]);

  const handleReset = () => {
    setDateFrom("");
    setDateTo("");
    setSearch("");
    setStatus("all");
    setPaymentType("all");
    setCity("all");
    setPage(1);
  };

  const columns = useMemo<ColumnDef<ShipmentReportRow>[]>(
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
        header: "Receiver",
        cell: ({ row }) => (
          <div className="min-w-[130px]">
            <p className="font-medium text-foreground">
              {row.original.receiver_name}
            </p>
            <p className="text-[11px] tabular-nums text-muted-foreground">
              {row.original.receiver_phone}
            </p>
          </div>
        ),
      },
      {
        accessorKey: "delivery_city",
        header: "Route",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.pickup_city} →{" "}
            <span className="font-medium text-foreground">
              {row.original.delivery_city}
            </span>
          </span>
        ),
      },
      {
        accessorKey: "payment_type",
        header: "Payment",
        cell: ({ row }) => (
          <div className="text-right tabular-nums">
            <p className="text-xs font-semibold uppercase text-foreground">
              {row.original.payment_type}
            </p>
            {row.original.payment_type === "cod" && (
              <p className="text-[11px] text-muted-foreground">
                {formatMoney(row.original.cod_amount, row.original.currency)}
              </p>
            )}
          </div>
        ),
      },
      {
        accessorKey: "total_charges",
        header: "Charges",
        cell: ({ row }) => (
          <span className="text-xs font-medium tabular-nums text-foreground">
            {formatMoney(row.original.total_charges, row.original.currency)}
          </span>
        ),
      },
      {
        accessorKey: "weight",
        header: "Weight / Pcs",
        cell: ({ row }) => (
          <span className="text-xs tabular-nums text-muted-foreground">
            {row.original.weight} kg · {row.original.quantity} pc
            {row.original.quantity === 1 ? "" : "s"}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <ShipmentStatusBadge status={row.original.status} />,
      },
      {
        accessorKey: "created_at",
        header: "Booked At",
        cell: ({ row }) => (
          <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
            {row.original.created_at.slice(0, 10)}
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
      title: "Shipment Report",
      subtitle: "Comprehensive shipment log and stage breakdown",
      badge: "Report",
      orientation: "portrait",
      metaItems: [
        { label: "Date Range", value: formatDateRangeLabel(dateFrom, dateTo) },
        { label: "Status Filter", value: status === "all" ? "All" : status.replace(/_/g, " ") },
        { label: "Payment Type", value: paymentType === "all" ? "All" : paymentType.toUpperCase() },
        { label: "City", value: city === "all" ? "All Cities" : city },
        { label: "Records Printed", value: `${data.shipments.length} of ${data.pagination.total}` },
      ],
      kpis: [
        { label: "Total Shipments", value: String(data.summary.total_shipments), sublabel: `${data.summary.total_pieces} pcs · ${data.summary.total_weight} kg` },
        { label: "Delivered", value: String(data.summary.delivered_count), tone: "success" },
        { label: "In Transit", value: String(data.summary.in_transit_count), tone: "primary" },
        { label: "RTO / Failed", value: String(data.summary.rto_failed_count), sublabel: `${data.summary.cancelled_count} cancelled`, tone: "danger" },
        { label: "Total COD Value", value: formatMoney(data.summary.total_cod_amount, currency), sublabel: `Charges: ${formatMoney(data.summary.total_charges, currency)}` },
      ],
      sections: [
        {
          title: "Shipment Details",
          columns: [
            { label: "Tracking #" },
            { label: "Order Ref" },
            { label: "Receiver" },
            { label: "Phone" },
            { label: "Route" },
            { label: "Payment", align: "center" },
            { label: "COD Amount", align: "right" },
            { label: "Charges", align: "right" },
            { label: "Status", align: "center" },
            { label: "Booked At", align: "right" },
          ],
          rows: data.shipments.map((s) => [
            s.tracking_number,
            s.order_reference,
            s.receiver_name,
            s.receiver_phone,
            `${s.pickup_city} → ${s.delivery_city}`,
            s.payment_type.toUpperCase(),
            s.payment_type === "cod" ? formatMoney(s.cod_amount, s.currency) : "—",
            formatMoney(s.total_charges, s.currency),
            s.status.replace(/_/g, " ").toUpperCase(),
            s.created_at.slice(0, 10),
          ]),
          emptyText: "No shipments match the selected filters.",
        },
        ...(data.status_breakdown.length > 0
          ? [
              {
                title: "Stage Breakdown",
                columns: [
                  { label: "Status" },
                  { label: "Count", align: "right" as const },
                  { label: "Share", align: "right" as const },
                  { label: "COD Amount", align: "right" as const },
                ],
                rows: data.status_breakdown.map((b) => [
                  b.status.replace(/_/g, " ").toUpperCase(),
                  b.count,
                  `${b.percentage}%`,
                  formatMoney(b.cod_amount, currency),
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
          title="Shipment Reports"
          description={`Comprehensive shipment log and stage breakdown · ${formatDateRangeLabel(dateFrom, dateTo)}`}
        />
        <ReportExportActions
          reportType="shipments"
          onPrint={handlePrint}
          disabled={!data}
          filters={{
            date_from: dateFrom || undefined,
            date_to: dateTo || undefined,
            status,
            payment_type: paymentType,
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
        status={status}
        onStatusChange={(val) => {
          setStatus(val);
          setPage(1);
        }}
        statusOptions={SHIPMENT_STATUS_OPTIONS}
        paymentType={paymentType}
        onPaymentTypeChange={(val) => {
          setPaymentType(val);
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

      {/* Summary KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <ReportKpiCard
          label="Total Shipments"
          value={(summary?.total_shipments ?? 0).toLocaleString()}
          sublabel={`${summary?.total_pieces ?? 0} pcs · ${summary?.total_weight ?? 0} kg`}
          icon={<Package size={18} />}
          loading={loading && !data}
        />
        <ReportKpiCard
          label="Delivered"
          value={(summary?.delivered_count ?? 0).toLocaleString()}
          sublabel={`${summary?.pending_count ?? 0} pending booking`}
          icon={<CheckCircle2 size={18} />}
          valueClassName="text-emerald-700"
          iconClassName="bg-emerald-50 text-emerald-600"
          loading={loading && !data}
        />
        <ReportKpiCard
          label="In Transit"
          value={(summary?.in_transit_count ?? 0).toLocaleString()}
          sublabel="Picked up / out for delivery"
          icon={<Truck size={18} />}
          valueClassName="text-sky-700"
          iconClassName="bg-sky-50 text-sky-600"
          loading={loading && !data}
        />
        <ReportKpiCard
          label="RTO / Failed"
          value={(summary?.rto_failed_count ?? 0).toLocaleString()}
          sublabel={`${summary?.cancelled_count ?? 0} cancelled`}
          icon={<RotateCcw size={18} />}
          valueClassName="text-rose-600"
          iconClassName="bg-rose-50 text-rose-600"
          loading={loading && !data}
        />
        <ReportKpiCard
          label="COD Value / Charges"
          value={formatMoney(summary?.total_cod_amount ?? 0, currency)}
          sublabel={`Charges: ${formatMoney(summary?.total_charges ?? 0, currency)}`}
          icon={<Wallet size={18} />}
          loading={loading && !data}
        />
      </div>

      {/* Breakdown Cards */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-semibold">
              Shipments by Stage
            </CardTitle>
            <CardDescription>
              Distribution of shipments across lifecycle stages
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!data?.status_breakdown.length ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No shipments match the selected filters.
              </p>
            ) : (
              data.status_breakdown.map((item) => (
                <div key={item.status} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <ShipmentStatusBadge status={item.status} />
                    <span className="tabular-nums text-muted-foreground">
                      <strong className="text-foreground">{item.count}</strong> (
                      {item.percentage}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-primary transition-all duration-300"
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
              Top Destination Cities
            </CardTitle>
            <CardDescription>
              Highest volume cities in the selected range
            </CardDescription>
          </CardHeader>
          <CardContent>
            {!data?.top_cities.length ? (
              <p className="py-6 text-center text-xs text-muted-foreground">
                No city data available for the selected filters.
              </p>
            ) : (
              <div className="space-y-2.5">
                {data.top_cities.map((c) => {
                  const maxTotal = data.top_cities[0]?.total || 1;
                  const widthPct = Math.round((c.total / maxTotal) * 100);
                  return (
                    <div key={c.city} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-foreground">
                          {c.city}
                        </span>
                        <span className="tabular-nums text-muted-foreground">
                          <strong className="text-foreground">{c.total}</strong>{" "}
                          total · {c.delivered} del ·{" "}
                          {formatMoney(c.cod_amount, currency)}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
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

      {/* Detailed Shipments Table */}
      <Card className="gap-0 overflow-hidden rounded-2xl border-border/80 py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="p-0">
          <DataTable
            columns={columns}
            data={data?.shipments ?? []}
            loading={loading}
            emptyState={
              <div className="flex min-h-56 flex-col items-center justify-center p-8 text-center">
                <Package size={28} className="text-muted-foreground/50" />
                <p className="mt-2 text-sm font-medium text-foreground">
                  No shipments found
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
            itemLabel="shipments"
          />
        </CardContent>
      </Card>
    </div>
  );
}
