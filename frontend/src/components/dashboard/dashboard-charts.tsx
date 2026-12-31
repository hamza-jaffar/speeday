import { useMemo, useState } from "react";
import { BarChart3, PieChart, TrendingUp } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  DashboardRange,
  DeliveryOutcome,
  ShipmentsOverTimePoint,
  StatusDistributionItem,
} from "@/types/dashboard";
import type { ShipmentStatus } from "@/types/shipment";

const STATUS_META: Record<
  ShipmentStatus,
  { label: string; color: string; dotClass: string }
> = {
  pending: { label: "Pending", color: "#F59E0B", dotClass: "bg-amber-500" },
  booked: { label: "Booked", color: "#3B82F6", dotClass: "bg-blue-500" },
  pickup_requested: {
    label: "Pickup Requested",
    color: "#6366F1",
    dotClass: "bg-indigo-500",
  },
  picked_up: {
    label: "Picked Up",
    color: "#A855F7",
    dotClass: "bg-purple-500",
  },
  in_transit: {
    label: "In Transit",
    color: "#0EA5E9",
    dotClass: "bg-sky-500",
  },
  out_for_delivery: {
    label: "Out for Delivery",
    color: "#06B6D4",
    dotClass: "bg-cyan-500",
  },
  delivered: {
    label: "Delivered",
    color: "#10B981",
    dotClass: "bg-emerald-500",
  },
  delivery_failed: {
    label: "Delivery Failed",
    color: "#F97316",
    dotClass: "bg-orange-500",
  },
  returned: { label: "Returned", color: "#F43F5E", dotClass: "bg-rose-500" },
  cancelled: {
    label: "Cancelled",
    color: "#A1A1AA",
    dotClass: "bg-zinc-400",
  },
};

const RANGE_OPTIONS: { value: DashboardRange; label: string }[] = [
  { value: 7, label: "7D" },
  { value: 14, label: "14D" },
  { value: 30, label: "30D" },
  { value: 90, label: "90D" },
];

function ShipmentsOverTimeChart({
  data,
  range,
  onRangeChange,
  loading,
}: {
  data: ShipmentsOverTimePoint[];
  range: DashboardRange;
  onRangeChange: (range: DashboardRange) => void;
  loading: boolean;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const totalInPeriod = useMemo(
    () => data.reduce((sum, item) => sum + item.total, 0),
    [data],
  );

  const maxValue = useMemo(() => {
    const rawMax = Math.max(...data.map((d) => d.total), 0);
    if (rawMax <= 4) return 4;
    return Math.ceil(rawMax / 4) * 4;
  }, [data]);

  const svgWidth = 720;
  const svgHeight = 230;
  const padLeft = 36;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 34;
  const chartW = svgWidth - padLeft - padRight;
  const chartH = svgHeight - padTop - padBottom;

  const getX = (index: number) => {
    if (data.length <= 1) return padLeft + chartW / 2;
    return padLeft + (index / (data.length - 1)) * chartW;
  };

  const getY = (val: number) =>
    padTop + chartH - (maxValue > 0 ? (val / maxValue) * chartH : 0);

  const linePath = useMemo(() => {
    if (data.length === 0) return "";
    return data
      .map(
        (point, idx) =>
          `${idx === 0 ? "M" : "L"} ${getX(idx).toFixed(2)} ${getY(point.total).toFixed(2)}`,
      )
      .join(" ");
  }, [data, maxValue]);

  const deliveredPath = useMemo(() => {
    if (data.length === 0) return "";
    return data
      .map(
        (point, idx) =>
          `${idx === 0 ? "M" : "L"} ${getX(idx).toFixed(2)} ${getY(point.delivered).toFixed(2)}`,
      )
      .join(" ");
  }, [data, maxValue]);

  const areaPath = useMemo(() => {
    if (data.length === 0) return "";
    const baseY = (padTop + chartH).toFixed(2);
    const firstX = getX(0).toFixed(2);
    const lastX = getX(data.length - 1).toFixed(2);
    return `${linePath} L ${lastX} ${baseY} L ${firstX} ${baseY} Z`;
  }, [data, linePath]);

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxValue * t));

  const xLabelStep = useMemo(() => {
    if (data.length <= 7) return 1;
    if (data.length <= 14) return 2;
    if (data.length <= 30) return 5;
    return 15;
  }, [data.length]);

  const activePoint =
    hoveredIndex !== null && data[hoveredIndex] ? data[hoveredIndex] : null;

  return (
    <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)] lg:col-span-2">
      <CardHeader className="flex flex-col gap-3 pb-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="flex items-center gap-2 text-base font-semibold">
            <TrendingUp size={16} className="text-primary" />
            Shipments Over Time
          </CardTitle>
          <CardDescription>
            {loading
              ? "Updating timeline..."
              : `${totalInPeriod.toLocaleString()} shipment${totalInPeriod === 1 ? "" : "s"} created in the last ${range} days`}
          </CardDescription>
        </div>

        <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-1">
          {RANGE_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onRangeChange(opt.value)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                range === opt.value
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </CardHeader>

      <CardContent className="pt-2">
        {loading && data.length === 0 ? (
          <Skeleton className="h-[230px] w-full rounded-xl" />
        ) : (
          <div className="relative">
            <div className="mb-3 flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-primary" />
                Total Created
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Delivered
              </span>
            </div>

            <div className="relative w-full overflow-hidden">
              <svg
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                className="h-[230px] w-full overflow-visible"
                role="img"
                aria-label="Shipments over time chart"
                onMouseLeave={() => setHoveredIndex(null)}
              >
                <defs>
                  <linearGradient
                    id="shipmentsAreaGrad"
                    x1="0"
                    y1="0"
                    x2="0"
                    y2="1"
                  >
                    <stop offset="0%" stopColor="#EB6119" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#EB6119" stopOpacity="0.01" />
                  </linearGradient>
                </defs>

                {yTicks.map((tick) => {
                  const y = getY(tick);
                  return (
                    <g key={tick}>
                      <line
                        x1={padLeft}
                        x2={svgWidth - padRight}
                        y1={y}
                        y2={y}
                        stroke="#E8E2DA"
                        strokeDasharray={tick === 0 ? undefined : "4 4"}
                        strokeWidth="1"
                      />
                      <text
                        x={padLeft - 8}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-muted-foreground text-[10px]"
                      >
                        {tick}
                      </text>
                    </g>
                  );
                })}

                {areaPath && (
                  <path d={areaPath} fill="url(#shipmentsAreaGrad)" />
                )}

                {deliveredPath && (
                  <path
                    d={deliveredPath}
                    fill="none"
                    stroke="#10B981"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {linePath && (
                  <path
                    d={linePath}
                    fill="none"
                    stroke="#EB6119"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {activePoint && hoveredIndex !== null && (
                  <g>
                    <line
                      x1={getX(hoveredIndex)}
                      x2={getX(hoveredIndex)}
                      y1={padTop}
                      y2={padTop + chartH}
                      stroke="#EB6119"
                      strokeOpacity="0.35"
                      strokeDasharray="3 3"
                    />
                    <circle
                      cx={getX(hoveredIndex)}
                      cy={getY(activePoint.total)}
                      r="5"
                      fill="#EB6119"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <circle
                      cx={getX(hoveredIndex)}
                      cy={getY(activePoint.delivered)}
                      r="4"
                      fill="#10B981"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                  </g>
                )}

                {data.map((point, idx) => {
                  const showLabel =
                    idx % xLabelStep === 0 || idx === data.length - 1;
                  const x = getX(idx);
                  const sliceWidth =
                    data.length > 1 ? chartW / (data.length - 1) : chartW;
                  return (
                    <g key={point.date}>
                      {showLabel && (
                        <text
                          x={x}
                          y={svgHeight - 10}
                          textAnchor={
                            idx === 0
                              ? "start"
                              : idx === data.length - 1
                                ? "end"
                                : "middle"
                          }
                          className="fill-muted-foreground text-[10px]"
                        >
                          {point.label}
                        </text>
                      )}
                      <rect
                        x={x - sliceWidth / 2}
                        y={padTop}
                        width={Math.max(sliceWidth, 8)}
                        height={chartH}
                        fill="transparent"
                        className="cursor-crosshair"
                        onMouseEnter={() => setHoveredIndex(idx)}
                      />
                    </g>
                  );
                })}
              </svg>

              {activePoint && hoveredIndex !== null && (
                <div
                  className="pointer-events-none absolute top-2 z-10 min-w-[148px] rounded-xl border border-border bg-card/95 px-3 py-2 text-xs shadow-lg backdrop-blur-xs"
                  style={{
                    left: `${Math.min(
                      Math.max((getX(hoveredIndex) / svgWidth) * 100, 12),
                      74,
                    )}%`,
                    transform: "translateX(-50%)",
                  }}
                >
                  <p className="font-semibold text-foreground">
                    {activePoint.label} ({activePoint.date})
                  </p>
                  <div className="mt-1.5 space-y-1">
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-1.5 text-muted-foreground">
                        <span className="h-2 w-2 rounded-full bg-primary" />
                        Total
                      </span>
                      <span className="font-semibold tabular-nums text-foreground">
                        {activePoint.total}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-3">
                      <span className="flex items-center gap-1.5 text-muted-foreground">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        Delivered
                      </span>
                      <span className="font-semibold tabular-nums text-emerald-600">
                        {activePoint.delivered}
                      </span>
                    </div>
                    {activePoint.failed_or_returned > 0 && (
                      <div className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-1.5 text-muted-foreground">
                          <span className="h-2 w-2 rounded-full bg-rose-500" />
                          Failed/RTO
                        </span>
                        <span className="font-semibold tabular-nums text-rose-600">
                          {activePoint.failed_or_returned}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function StatusDistributionChart({
  data,
  loading,
}: {
  data: StatusDistributionItem[];
  loading: boolean;
}) {
  const [hoveredStatus, setHoveredStatus] = useState<ShipmentStatus | null>(
    null,
  );

  const nonZero = useMemo(() => data.filter((item) => item.count > 0), [data]);
  const total = useMemo(
    () => nonZero.reduce((sum, item) => sum + item.count, 0),
    [nonZero],
  );

  const radius = 58;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    let cumulativeOffset = 0;
    return nonZero.map((item) => {
      const length = total > 0 ? (item.count / total) * circumference : 0;
      const segment = {
        ...item,
        meta: STATUS_META[item.status],
        dashArray: `${length} ${circumference - length}`,
        dashOffset: -cumulativeOffset,
      };
      cumulativeOffset += length;
      return segment;
    });
  }, [nonZero, total, circumference]);

  const activeSegment = hoveredStatus
    ? segments.find((s) => s.status === hoveredStatus)
    : null;

  return (
    <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base font-semibold">
          <PieChart size={16} className="text-primary" />
          Status Distribution
        </CardTitle>
        <CardDescription>
          Breakdown across all shipment stages
        </CardDescription>
      </CardHeader>

      <CardContent className="pt-2">
        {loading && data.length === 0 ? (
          <div className="space-y-4">
            <Skeleton className="mx-auto h-36 w-36 rounded-full" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        ) : total === 0 ? (
          <div className="flex h-[230px] flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center">
            <PieChart size={28} className="text-muted-foreground/50" />
            <p className="mt-2 text-sm font-medium text-foreground">
              No shipments yet
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Status breakdown will appear once you create your first shipment.
            </p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <div className="relative flex h-40 w-40 items-center justify-center">
              <svg
                viewBox="0 0 150 150"
                className="h-full w-full -rotate-90"
                role="img"
                aria-label="Shipment status distribution donut chart"
              >
                <circle
                  cx="75"
                  cy="75"
                  r={radius}
                  fill="none"
                  stroke="#F0EBE3"
                  strokeWidth="20"
                />
                {segments.map((seg) => {
                  const isActive = hoveredStatus === seg.status;
                  return (
                    <circle
                      key={seg.status}
                      cx="75"
                      cy="75"
                      r={radius}
                      fill="none"
                      stroke={seg.meta.color}
                      strokeWidth={isActive ? 24 : 20}
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                      className="cursor-pointer transition-all duration-150"
                      onMouseEnter={() => setHoveredStatus(seg.status)}
                      onMouseLeave={() => setHoveredStatus(null)}
                    />
                  );
                })}
              </svg>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold tabular-nums text-foreground">
                  {activeSegment ? activeSegment.count : total}
                </span>
                <span className="max-w-[92px] truncate text-[11px] font-medium text-muted-foreground">
                  {activeSegment
                    ? `${activeSegment.percentage}%`
                    : "Total"}
                </span>
              </div>
            </div>

            <div className="grid max-h-[140px] w-full gap-1.5 overflow-y-auto pr-1">
              {segments.map((seg) => (
                <div
                  key={seg.status}
                  onMouseEnter={() => setHoveredStatus(seg.status)}
                  onMouseLeave={() => setHoveredStatus(null)}
                  className={`flex items-center justify-between rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                    hoveredStatus === seg.status
                      ? "bg-muted/70"
                      : "hover:bg-muted/40"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 shrink-0 rounded-full ${seg.meta.dotClass}`}
                    />
                    <span className="truncate font-medium text-foreground">
                      {seg.meta.label}
                    </span>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 tabular-nums">
                    <span className="font-semibold text-foreground">
                      {seg.count}
                    </span>
                    <span className="w-10 text-right text-[11px] text-muted-foreground">
                      {seg.percentage}%
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DeliverySuccessVsFailureCard({
  outcome,
  loading,
}: {
  outcome: DeliveryOutcome | null;
  loading: boolean;
}) {
  const o = outcome ?? {
    delivered: 0,
    delivery_failed: 0,
    returned: 0,
    failure_total: 0,
    cancelled: 0,
    in_progress: 0,
    evaluated_total: 0,
    success_rate: 0,
    failure_rate: 0,
  };

  const bars = [
    {
      label: "Delivered (Success)",
      count: o.delivered,
      rate: o.success_rate,
      colorClass: "bg-emerald-500",
      textClass: "text-emerald-700",
    },
    {
      label: "Failed / Returned",
      count: o.failure_total,
      rate: o.failure_rate,
      colorClass: "bg-rose-500",
      textClass: "text-rose-700",
    },
  ];

  return (
    <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)] lg:col-span-3">
      <CardHeader className="pb-2">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <BarChart3 size={16} className="text-primary" />
              Delivery Success vs Failure
            </CardTitle>
            <CardDescription>
              Based on {o.evaluated_total.toLocaleString()} finalized delivery
              attempt{o.evaluated_total === 1 ? "" : "s"} (delivered, failed,
              returned)
            </CardDescription>
          </div>
          {o.evaluated_total > 0 && (
            <div className="inline-flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-3 py-1.5 text-xs">
              <span className="text-muted-foreground">Success Rate</span>
              <span className="text-sm font-bold tabular-nums text-emerald-600">
                {o.success_rate}%
              </span>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-2">
        {loading && !outcome ? (
          <Skeleton className="h-24 w-full rounded-xl" />
        ) : (
          <div className="space-y-5">
            {/* Segmented Comparison Bar */}
            <div>
              <div className="flex h-4 w-full overflow-hidden rounded-full bg-muted">
                {o.evaluated_total > 0 ? (
                  <>
                    <div
                      className="h-full bg-emerald-500 transition-all duration-500"
                      style={{ width: `${o.success_rate}%` }}
                      title={`Delivered: ${o.delivered} (${o.success_rate}%)`}
                    />
                    <div
                      className="h-full bg-rose-500 transition-all duration-500"
                      style={{ width: `${o.failure_rate}%` }}
                      title={`Failed / Returned: ${o.failure_total} (${o.failure_rate}%)`}
                    />
                  </>
                ) : (
                  <div className="h-full w-full bg-muted" />
                )}
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                {bars.map((bar) => (
                  <div
                    key={bar.label}
                    className="rounded-xl border border-border/70 bg-background/60 p-3.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-muted-foreground">
                        {bar.label}
                      </span>
                      <span
                        className={`h-2.5 w-2.5 rounded-full ${bar.colorClass}`}
                      />
                    </div>
                    <div className="mt-2 flex items-baseline justify-between gap-2">
                      <span className="text-xl font-bold tabular-nums text-foreground">
                        {bar.count}
                      </span>
                      <span
                        className={`text-xs font-semibold tabular-nums ${bar.textClass}`}
                      >
                        {bar.rate}%
                      </span>
                    </div>
                  </div>
                ))}

                <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Delivery Failed
                  </span>
                  <p className="mt-2 text-xl font-bold tabular-nums text-orange-600">
                    {o.delivery_failed}
                  </p>
                </div>

                <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    Returned (RTO)
                  </span>
                  <p className="mt-2 text-xl font-bold tabular-nums text-rose-600">
                    {o.returned}
                  </p>
                </div>

                <div className="rounded-xl border border-border/70 bg-background/60 p-3.5">
                  <span className="text-xs font-medium text-muted-foreground">
                    In Progress / Cancelled
                  </span>
                  <p className="mt-2 text-xl font-bold tabular-nums text-foreground">
                    {o.in_progress}
                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                      / {o.cancelled}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function DashboardCharts({
  shipmentsOverTime,
  statusDistribution,
  deliveryOutcome,
  range,
  onRangeChange,
  loading,
}: {
  shipmentsOverTime: ShipmentsOverTimePoint[];
  statusDistribution: StatusDistributionItem[];
  deliveryOutcome: DeliveryOutcome | null;
  range: DashboardRange;
  onRangeChange: (range: DashboardRange) => void;
  loading: boolean;
}) {
  return (
    <div className="grid gap-5 lg:grid-cols-3">
      <ShipmentsOverTimeChart
        data={shipmentsOverTime}
        range={range}
        onRangeChange={onRangeChange}
        loading={loading}
      />
      <StatusDistributionChart data={statusDistribution} loading={loading} />
      <DeliverySuccessVsFailureCard outcome={deliveryOutcome} loading={loading} />
    </div>
  );
}
