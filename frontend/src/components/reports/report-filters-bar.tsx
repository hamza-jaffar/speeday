import { endOfMonth, format, startOfMonth, subDays, subMonths } from "date-fns";
import { RotateCcw, Search } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export interface FilterOption {
  value: string;
  label: string;
}

interface ReportFiltersBarProps {
  dateFrom: string;
  dateTo: string;
  onDateRangeChange: (from: string, to: string) => void;
  search?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  city?: string;
  onCityChange?: (val: string) => void;
  cities?: string[];
  status?: string;
  onStatusChange?: (val: string) => void;
  statusOptions?: FilterOption[];
  statusPlaceholder?: string;
  paymentType?: string;
  onPaymentTypeChange?: (val: string) => void;
  returnType?: string;
  onReturnTypeChange?: (val: string) => void;
  onReset: () => void;
}

type PresetId =
  | "today"
  | "7d"
  | "30d"
  | "90d"
  | "this_month"
  | "last_month"
  | "all";

const DATE_PRESETS: { id: PresetId; label: string }[] = [
  { id: "today", label: "Today" },
  { id: "7d", label: "7D" },
  { id: "30d", label: "30D" },
  { id: "90d", label: "90D" },
  { id: "this_month", label: "This Month" },
  { id: "last_month", label: "Last Month" },
  { id: "all", label: "All Time" },
];

function computePresetRange(id: PresetId): [string, string] {
  const today = new Date();
  const fmt = (d: Date) => format(d, "yyyy-MM-dd");

  switch (id) {
    case "today":
      return [fmt(today), fmt(today)];
    case "7d":
      return [fmt(subDays(today, 6)), fmt(today)];
    case "30d":
      return [fmt(subDays(today, 29)), fmt(today)];
    case "90d":
      return [fmt(subDays(today, 89)), fmt(today)];
    case "this_month":
      return [fmt(startOfMonth(today)), fmt(today)];
    case "last_month": {
      const prev = subMonths(today, 1);
      return [fmt(startOfMonth(prev)), fmt(endOfMonth(prev))];
    }
    case "all":
      return ["", ""];
  }
}

export function ReportFiltersBar({
  dateFrom,
  dateTo,
  onDateRangeChange,
  search,
  onSearchChange,
  searchPlaceholder = "Search tracking, receiver, order ref...",
  city,
  onCityChange,
  cities = [],
  status,
  onStatusChange,
  statusOptions,
  statusPlaceholder = "All Statuses",
  paymentType,
  onPaymentTypeChange,
  returnType,
  onReturnTypeChange,
  onReset,
}: ReportFiltersBarProps) {
  const activePreset = DATE_PRESETS.find((preset) => {
    const [pFrom, pTo] = computePresetRange(preset.id);
    return pFrom === dateFrom && pTo === dateTo;
  })?.id;

  const hasFilters = Boolean(
    dateFrom ||
      dateTo ||
      search?.trim() ||
      (city && city !== "all") ||
      (status && status !== "all") ||
      (paymentType && paymentType !== "all") ||
      (returnType && returnType !== "all"),
  );

  return (
    <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)] print:hidden">
      <CardContent className="space-y-3 p-4">
        {/* Quick Date Presets */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted/40 p-1">
            {DATE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  const [from, to] = computePresetRange(preset.id);
                  onDateRangeChange(from, to);
                }}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                  activePreset === preset.id
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          {hasFilters && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="h-8 gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <RotateCcw size={13} />
              Reset filters
            </Button>
          )}
        </div>

        {/* Filter Controls Grid */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {onSearchChange !== undefined && (
            <div className="relative">
              <Search
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
              />
              <Input
                value={search ?? ""}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder={searchPlaceholder}
                className="h-10 rounded-md bg-background/40 pl-9 text-xs shadow-none"
              />
            </div>
          )}

          <DatePicker
            value={dateFrom}
            onChange={(val) => onDateRangeChange(val, dateTo)}
            placeholder="From date"
            className="h-10 text-xs"
          />

          <DatePicker
            value={dateTo}
            onChange={(val) => onDateRangeChange(dateFrom, val)}
            placeholder="To date"
            className="h-10 text-xs"
          />

          {onStatusChange !== undefined && statusOptions && (
            <Select
              value={status ?? "all"}
              onValueChange={(val) => onStatusChange(val ?? "all")}
            >
              <SelectTrigger className="h-10 text-xs">
                <SelectValue>
                  {status && status !== "all"
                    ? (statusOptions.find((o) => o.value === status)?.label ??
                      status.replace(/_/g, " "))
                    : statusPlaceholder}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{statusPlaceholder}</SelectItem>
                {statusOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {opt.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {onReturnTypeChange !== undefined && (
            <Select
              value={returnType ?? "all"}
              onValueChange={(val) => onReturnTypeChange(val ?? "all")}
            >
              <SelectTrigger className="h-10 text-xs">
                <SelectValue>
                  {returnType === "rto"
                    ? "RTO (Courier Return)"
                    : returnType === "merchant_requested"
                      ? "Merchant Requested"
                      : "All Return Types"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Return Types</SelectItem>
                <SelectItem value="rto">RTO (Courier Return)</SelectItem>
                <SelectItem value="merchant_requested">
                  Merchant Requested
                </SelectItem>
              </SelectContent>
            </Select>
          )}

          {onPaymentTypeChange !== undefined && (
            <Select
              value={paymentType ?? "all"}
              onValueChange={(val) => onPaymentTypeChange(val ?? "all")}
            >
              <SelectTrigger className="h-10 text-xs">
                <SelectValue>
                  {paymentType === "cod"
                    ? "COD"
                    : paymentType === "prepaid"
                      ? "Prepaid"
                      : "All Payment Types"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Payment Types</SelectItem>
                <SelectItem value="cod">COD</SelectItem>
                <SelectItem value="prepaid">Prepaid</SelectItem>
              </SelectContent>
            </Select>
          )}

          {onCityChange !== undefined && (
            <Select
              value={city ?? "all"}
              onValueChange={(val) => onCityChange(val ?? "all")}
            >
              <SelectTrigger className="h-10 text-xs">
                <SelectValue>
                  {city && city !== "all" ? city : "All Cities"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Cities</SelectItem>
                {cities.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
