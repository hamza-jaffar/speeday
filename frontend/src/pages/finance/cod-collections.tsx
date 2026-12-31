import { useCallback, useEffect, useState } from "react";
import { Download, LoaderCircle, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";

import { CodCollectionsTable } from "@/components/table/cod-collections-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { extractApiError } from "@/lib/axios";
import {
  exportRowsToCsv,
  financeService,
  formatMoney,
} from "@/services/finance.service";
import type { CodCollectionsResponse } from "@/types/finance";

export default function CodCollectionsPage() {
  const [data, setData] = useState<CodCollectionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const loadCollections = useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeService.listCodCollections({
        page,
        per_page: 15,
        status: status === "all" ? undefined : status,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        search: search.trim() || undefined,
      });
      setData(res);
      setError("");
    } catch (err) {
      setError(
        extractApiError(err, "Failed to load COD collections.").message,
      );
    } finally {
      setLoading(false);
    }
  }, [page, status, dateFrom, dateTo, search]);

  useEffect(() => {
    void loadCollections();
  }, [loadCollections]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await financeService.syncCodCollections();
      toast.success(
        res.synced_count > 0
          ? `Synced ${res.synced_count} COD shipment(s) (${res.collected_transactions_created} ledger entries created).`
          : "All COD shipments are already synced.",
      );
      await loadCollections();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to sync COD shipments.").message);
    } finally {
      setSyncing(false);
    }
  };

  const handleExport = () => {
    const rows = data?.collections ?? [];
    if (rows.length === 0) {
      toast.error("No COD collection rows to export.");
      return;
    }
    exportRowsToCsv(
      `cod-collections-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Tracking Number",
        "Order Reference",
        "Receiver",
        "City",
        "Expected COD",
        "Collected COD",
        "Currency",
        "Status",
        "Shipment Status",
        "Collected At",
      ],
      rows.map((c) => [
        c.tracking_number,
        c.order_reference,
        c.receiver_name,
        c.delivery_city,
        c.expected_amount,
        c.collected_amount,
        c.currency,
        c.status,
        c.shipment_status,
        c.collected_at,
      ]),
    );
  };

  const summary = data?.summary;
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="COD Collections"
          description="Track expected and collected Cash on Delivery amounts for every COD shipment."
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExport}
            className="h-9 rounded-lg"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={syncing}
            onClick={() => void handleSync()}
            className="h-9 rounded-lg"
          >
            {syncing ? (
              <LoaderCircle size={14} className="animate-spin" />
            ) : (
              <RefreshCw size={14} />
            )}
            <span>
              Sync COD Shipments
              {summary && summary.unsynced_cod_shipments > 0
                ? ` (${summary.unsynced_cod_shipments})`
                : ""}
            </span>
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Expected COD</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
              {formatMoney(summary?.total_expected ?? 0)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {summary?.total_count ?? 0} tracked shipment(s)
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Collected COD</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
              {formatMoney(summary?.total_collected ?? 0)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {summary?.collected_count ?? 0} collected
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Pending Collection</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-amber-600">
              {formatMoney(summary?.pending_amount ?? 0)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {summary?.pending_count ?? 0} pending
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Failed / Reversed</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-rose-600">
              {(summary?.failed_count ?? 0) + (summary?.reversed_count ?? 0)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {summary?.partially_collected_count ?? 0} partially collected
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="grid gap-3 px-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search tracking, receiver, city..."
              className="h-10 rounded-md bg-background/40 pl-9 text-xs shadow-none"
            />
          </div>

          <Select
            value={status}
            onValueChange={(val) => {
              setStatus(val ?? "all");
              setPage(1);
            }}
          >
            <SelectTrigger className="h-10 text-xs">
              <SelectValue>
                {status === "all" ? "All Statuses" : status.replace(/_/g, " ")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="collected">Collected</SelectItem>
              <SelectItem value="partially_collected">
                Partially Collected
              </SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
              <SelectItem value="reversed">Reversed</SelectItem>
            </SelectContent>
          </Select>

          <DatePicker
            value={dateFrom}
            onChange={(val) => {
              setDateFrom(val);
              setPage(1);
            }}
            placeholder="From date"
            className="h-10 text-xs"
          />
          <DatePicker
            value={dateTo}
            onChange={(val) => {
              setDateTo(val);
              setPage(1);
            }}
            placeholder="To date"
            className="h-10 text-xs"
          />
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="p-0">
          <CodCollectionsTable
            collections={data?.collections ?? []}
            loading={loading}
          />
          {pagination && pagination.total_pages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
              <span>
                Page {pagination.page} of {pagination.total_pages} (
                {pagination.total} entries)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-md"
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page >= pagination.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-md"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
