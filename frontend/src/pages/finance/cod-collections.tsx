import { useCallback, useEffect, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Download, LoaderCircle, RefreshCw, Search, X } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { extractApiError } from "@/lib/axios";
import {
  exportRowsToCsv,
  financeService,
  formatMoney,
} from "@/services/finance.service";
import type {
  CodCollection,
  CodCollectionDetailResponse,
  CodCollectionsResponse,
} from "@/types/finance";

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

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] =
    useState<CodCollectionDetailResponse | null>(null);

  const openDetails = async (collection: CodCollection) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setSelectedDetail(null);
    try {
      const detail = await financeService.getCodCollectionById(collection.id);
      setSelectedDetail(detail);
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to load COD collection details.").message,
      );
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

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
            onViewDetails={(c) => void openDetails(c)}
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

      {/* COD Collection Details Modal */}
      <DialogPrimitive.Root open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <DialogPrimitive.Title className="text-base font-semibold text-foreground">
                  COD Collection Details
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                  {selectedDetail?.collection.tracking_number
                    ? `Tracking: ${selectedDetail.collection.tracking_number}`
                    : "Shipment COD tracking and linked ledger entries"}
                </DialogPrimitive.Description>
              </div>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => setDetailOpen(false)}
              >
                <X size={16} />
              </Button>
            </div>

            {detailLoading && (
              <div className="flex min-h-40 items-center justify-center">
                <LoaderCircle size={24} className="animate-spin text-primary" />
              </div>
            )}

            {!detailLoading && selectedDetail && (
              <div className="space-y-5 text-xs">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <p className="text-muted-foreground">Expected COD</p>
                    <p className="mt-1 text-sm font-bold tabular-nums text-foreground">
                      {formatMoney(
                        selectedDetail.collection.expected_amount,
                        selectedDetail.collection.currency,
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <p className="text-muted-foreground">Collected COD</p>
                    <p className="mt-1 text-sm font-bold tabular-nums text-emerald-700">
                      {formatMoney(
                        selectedDetail.collection.collected_amount,
                        selectedDetail.collection.currency,
                      )}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <p className="text-muted-foreground">Remaining</p>
                    <p className="mt-1 text-sm font-bold tabular-nums text-amber-700">
                      {formatMoney(
                        selectedDetail.collection.remaining_amount,
                        selectedDetail.collection.currency,
                      )}
                    </p>
                  </div>
                </div>

                <div className="grid gap-3 rounded-xl border border-border p-4 sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">Tracking #:</span>{" "}
                    {selectedDetail.collection.tracking_number ? (
                      <Link
                        to={`/shipments/${selectedDetail.collection.tracking_number}`}
                        className="font-mono font-semibold text-primary hover:underline"
                      >
                        {selectedDetail.collection.tracking_number}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Order Ref:</span>{" "}
                    <span className="font-medium text-foreground">
                      {selectedDetail.collection.order_reference || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">COD Status:</span>{" "}
                    <ShipmentStatusBadge
                      status={selectedDetail.collection.status}
                    />
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      Shipment Status:
                    </span>{" "}
                    {selectedDetail.collection.shipment_status ? (
                      <ShipmentStatusBadge
                        status={selectedDetail.collection.shipment_status}
                      />
                    ) : (
                      "—"
                    )}
                  </div>
                  <div>
                    <span className="text-muted-foreground">Courier Ref:</span>{" "}
                    <span className="font-mono font-medium text-foreground">
                      {selectedDetail.collection.courier_reference || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      Delivered Date:
                    </span>{" "}
                    <span className="text-foreground">
                      {selectedDetail.collection.shipment_delivered_at
                        ? new Date(
                            selectedDetail.collection.shipment_delivered_at,
                          ).toLocaleString()
                        : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">
                      Collection Date:
                    </span>{" "}
                    <span className="text-foreground">
                      {selectedDetail.collection.collected_at
                        ? new Date(
                            selectedDetail.collection.collected_at,
                          ).toLocaleString()
                        : "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Verified At:</span>{" "}
                    <span className="text-foreground">
                      {selectedDetail.collection.verified_at
                        ? new Date(
                            selectedDetail.collection.verified_at,
                          ).toLocaleString()
                        : "—"}
                    </span>
                  </div>
                  {selectedDetail.collection.remarks && (
                    <div className="sm:col-span-2">
                      <span className="text-muted-foreground">Remarks:</span>{" "}
                      <span className="text-foreground">
                        {selectedDetail.collection.remarks}
                      </span>
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="mb-2 text-xs font-semibold text-foreground">
                    Linked Financial Transactions (
                    {selectedDetail.transactions.length})
                  </h3>
                  {selectedDetail.transactions.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border bg-muted/20 p-4 text-center text-muted-foreground">
                      No ledger transactions posted yet. Transactions are created
                      when COD collection is confirmed by courier operations.
                    </div>
                  ) : (
                    <div className="overflow-hidden rounded-xl border border-border">
                      <Table>
                        <TableHeader className="bg-muted/40">
                          <TableRow>
                            <TableHead>Reference</TableHead>
                            <TableHead>Type</TableHead>
                            <TableHead>Status</TableHead>
                            <TableHead className="text-right">Amount</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {selectedDetail.transactions.map((tx) => (
                            <TableRow key={tx.id}>
                              <TableCell className="font-mono text-xs">
                                {tx.transaction_reference}
                              </TableCell>
                              <TableCell className="text-xs capitalize">
                                {tx.transaction_type.replace(/_/g, " ")}
                              </TableCell>
                              <TableCell>
                                <ShipmentStatusBadge status={tx.status} />
                              </TableCell>
                              <TableCell
                                className={`text-right text-xs font-semibold tabular-nums ${
                                  tx.direction === "credit"
                                    ? "text-emerald-700"
                                    : "text-rose-600"
                                }`}
                              >
                                {tx.direction === "credit" ? "+" : "-"}
                                {formatMoney(tx.amount, tx.currency)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
