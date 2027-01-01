import { useCallback, useEffect, useMemo, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  ClipboardList,
  Eye,
  FilePlus2,
  LoaderCircle,
  Printer,
  Search,
  X,
  XCircle,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { printLoadSheet } from "@/components/shipments/load-sheet-print-template";
import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { DatePicker } from "@/components/ui/date-picker";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { useAuth } from "@/hooks/use-auth";
import { extractApiError } from "@/lib/axios";
import { formatMoney } from "@/services/finance.service";
import { loadSheetService } from "@/services/load-sheet.service";
import type {
  LoadSheet,
  LoadSheetDetailResponse,
  LoadSheetListResponse,
  LoadSheetShipmentItem,
} from "@/types/load-sheet";

type ActiveTab = "create" | "history";

export default function LoadSheetsPage() {
  const { merchant } = useAuth();
  const [tab, setTab] = useState<ActiveTab>("create");

  // Unassigned shipments state
  const [unassigned, setUnassigned] = useState<LoadSheetShipmentItem[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [unassignedSearch, setUnassignedSearch] = useState("");
  const [unassignedCity, setUnassignedCity] = useState("all");
  const [unassignedLoading, setUnassignedLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [riderName, setRiderName] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");
  const [notes, setNotes] = useState("");
  const [creating, setCreating] = useState(false);

  // History state
  const [historyData, setHistoryData] = useState<LoadSheetListResponse | null>(
    null,
  );
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatus, setHistoryStatus] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  // Modal & actions
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [activeDetail, setActiveDetail] =
    useState<LoadSheetDetailResponse | null>(null);
  const [cancelTarget, setCancelTarget] = useState<LoadSheet | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadUnassigned = useCallback(async () => {
    setUnassignedLoading(true);
    try {
      const res = await loadSheetService.listUnassigned({
        search: unassignedSearch.trim() || undefined,
        city: unassignedCity === "all" ? undefined : unassignedCity,
      });
      setUnassigned(res.shipments);
      setCities(res.cities);
      setSelectedIds((prev) =>
        prev.filter((id) => res.shipments.some((s) => s.id === id)),
      );
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to load unassigned shipments.").message,
      );
    } finally {
      setUnassignedLoading(false);
    }
  }, [unassignedSearch, unassignedCity]);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await loadSheetService.list({
        page,
        per_page: 15,
        status: historyStatus === "all" ? undefined : historyStatus,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        search: historySearch.trim() || undefined,
      });
      setHistoryData(res);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load load sheets.").message);
    } finally {
      setHistoryLoading(false);
    }
  }, [page, historyStatus, dateFrom, dateTo, historySearch]);

  useEffect(() => {
    void loadUnassigned();
  }, [loadUnassigned]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const selectedShipments = useMemo(
    () => unassigned.filter((s) => selectedIds.includes(s.id)),
    [unassigned, selectedIds],
  );

  const selectionSummary = useMemo(() => {
    const cityCounts: Record<string, number> = {};
    let pieces = 0;
    let weight = 0;
    let cod = 0;

    selectedShipments.forEach((s) => {
      pieces += s.quantity;
      weight += s.weight;
      if (s.payment_type === "cod") {
        cod += s.cod_amount;
      }
      cityCounts[s.delivery_city] = (cityCounts[s.delivery_city] ?? 0) + 1;
    });

    const destinations = Object.entries(cityCounts)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([city, count]) => `${city} (${count})`)
      .join(", ");

    return {
      count: selectedShipments.length,
      pieces,
      weight,
      cod,
      destinations,
    };
  }, [selectedShipments]);

  const allSelected =
    unassigned.length > 0 && selectedIds.length === unassigned.length;

  const toggleSelectAll = (checked: boolean) => {
    setSelectedIds(checked ? unassigned.map((s) => s.id) : []);
  };

  const toggleSelectOne = (id: number, checked: boolean) => {
    setSelectedIds((prev) =>
      checked ? [...prev, id] : prev.filter((item) => item !== id),
    );
  };

  const handleGenerate = async () => {
    if (selectedIds.length === 0) {
      toast.error("Please select at least one shipment.");
      return;
    }

    setCreating(true);
    try {
      const detail = await loadSheetService.create({
        shipment_ids: selectedIds,
        rider_name: riderName.trim() || undefined,
        vehicle_number: vehicleNumber.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      toast.success(
        `Load sheet ${detail.load_sheet.load_sheet_number} generated successfully.`,
      );
      setSelectedIds([]);
      setRiderName("");
      setVehicleNumber("");
      setNotes("");
      setActiveDetail(detail);
      setDetailOpen(true);

      await Promise.all([loadUnassigned(), loadHistory()]);
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to generate load sheet.").message,
      );
    } finally {
      setCreating(false);
    }
  };

  const openDetail = async (ls: LoadSheet, autoPrint = false) => {
    setDetailLoading(true);
    if (!autoPrint) {
      setDetailOpen(true);
      setActiveDetail(null);
    }
    try {
      const detail = await loadSheetService.getById(ls.id);
      if (autoPrint) {
        printLoadSheet(detail, merchant?.business_name);
      } else {
        setActiveDetail(detail);
      }
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load load sheet.").message);
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await loadSheetService.cancel(cancelTarget.id);
      toast.success(
        `Load sheet ${cancelTarget.load_sheet_number} cancelled and shipments released.`,
      );
      setCancelTarget(null);
      await Promise.all([loadUnassigned(), loadHistory()]);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to cancel load sheet.").message);
    } finally {
      setCancelling(false);
    }
  };

  const summary = historyData?.summary;
  const pagination = historyData?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="Load Sheets"
          description="Group booked shipments into printable A4 handover manifests for rider pickup."
        />
        <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-1">
          <button
            type="button"
            onClick={() => setTab("create")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === "create"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <FilePlus2 size={14} />
            Create ({unassigned.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("history")}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              tab === "history"
                ? "bg-card text-foreground shadow-xs"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <ClipboardList size={14} />
            History ({summary?.total_sheets ?? 0})
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Unassigned Shipments</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
              {unassigned.length}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Generated Sheets</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-primary">
              {summary?.generated_count ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Handed Over</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
              {summary?.handed_over_count ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Cancelled Sheets</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-rose-600">
              {summary?.cancelled_count ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      {tab === "create" ? (
        <div className="space-y-4">
          {/* Filters */}
          <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
            <CardContent className="grid gap-3 px-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="relative">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={unassignedSearch}
                  onChange={(e) => setUnassignedSearch(e.target.value)}
                  placeholder="Search tracking, order ref, receiver..."
                  className="h-10 rounded-md bg-background/40 pl-9 text-xs shadow-none"
                />
              </div>
              <Select
                value={unassignedCity}
                onValueChange={(val) => setUnassignedCity(val ?? "all")}
              >
                <SelectTrigger className="h-10 text-xs">
                  <SelectValue>
                    {unassignedCity === "all"
                      ? "All Destination Cities"
                      : unassignedCity}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Destination Cities</SelectItem>
                  {cities.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </CardContent>
          </Card>

          {/* Selection Summary & Handover Info */}
          {selectionSummary.count > 0 && (
            <Card className="rounded-2xl border-primary/30 bg-primary/5 py-0">
              <CardContent className="space-y-4 p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-5 text-xs">
                    <div>
                      <span className="text-muted-foreground">Shipments:</span>{" "}
                      <strong className="tabular-nums text-foreground">
                        {selectionSummary.count}
                      </strong>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Pieces:</span>{" "}
                      <strong className="tabular-nums text-foreground">
                        {selectionSummary.pieces}
                      </strong>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Weight:</span>{" "}
                      <strong className="tabular-nums text-foreground">
                        {selectionSummary.weight.toFixed(2)} kg
                      </strong>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Total COD:</span>{" "}
                      <strong className="tabular-nums text-primary">
                        {formatMoney(selectionSummary.cod)}
                      </strong>
                    </div>
                  </div>
                  <Button
                    type="button"
                    disabled={creating}
                    onClick={() => void handleGenerate()}
                    className="h-9 rounded-lg px-4 font-semibold"
                  >
                    {creating && (
                      <LoaderCircle size={14} className="animate-spin" />
                    )}
                    <FilePlus2 size={14} />
                    <span>Generate Load Sheet</span>
                  </Button>
                </div>

                {selectionSummary.destinations && (
                  <p className="text-[11px] text-muted-foreground">
                    <strong className="text-foreground">Destinations:</strong>{" "}
                    {selectionSummary.destinations}
                  </p>
                )}

                <div className="grid gap-3 border-t border-border/70 pt-3 sm:grid-cols-3">
                  <div className="space-y-1">
                    <Label className="text-[11px]">Rider Name (Optional)</Label>
                    <Input
                      value={riderName}
                      onChange={(e) => setRiderName(e.target.value)}
                      placeholder="e.g. Ali Hassan"
                      className="h-9 bg-card text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">
                      Vehicle # (Optional)
                    </Label>
                    <Input
                      value={vehicleNumber}
                      onChange={(e) => setVehicleNumber(e.target.value)}
                      placeholder="e.g. KHI-1234"
                      className="h-9 bg-card text-xs"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-[11px]">Notes (Optional)</Label>
                    <Input
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Special handover instructions..."
                      className="h-9 bg-card text-xs"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Unassigned Shipments Table */}
          <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
            <CardContent className="p-0">
              {unassignedLoading ? (
                <div className="flex min-h-56 items-center justify-center">
                  <LoaderCircle
                    size={26}
                    className="animate-spin text-primary"
                  />
                </div>
              ) : unassigned.length === 0 ? (
                <div className="p-10 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                    <ClipboardList size={22} />
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    No unassigned booked shipments
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    All eligible shipments are already assigned to load sheets.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="w-10">
                        <Checkbox
                          checked={allSelected}
                          onCheckedChange={(checked) =>
                            toggleSelectAll(Boolean(checked))
                          }
                          aria-label="Select all unassigned shipments"
                        />
                      </TableHead>
                      <TableHead>Tracking / Ref</TableHead>
                      <TableHead>Consignee</TableHead>
                      <TableHead>Destination</TableHead>
                      <TableHead className="text-center">Pcs</TableHead>
                      <TableHead className="text-right">Weight</TableHead>
                      <TableHead className="text-right">COD</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {unassigned.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>
                          <Checkbox
                            checked={selectedIds.includes(s.id)}
                            onCheckedChange={(checked) =>
                              toggleSelectOne(s.id, Boolean(checked))
                            }
                            aria-label={`Select shipment ${s.tracking_number}`}
                          />
                        </TableCell>
                        <TableCell>
                          <Link
                            to={`/shipments/${s.tracking_number}`}
                            className="font-mono text-xs font-semibold text-primary hover:underline"
                          >
                            {s.tracking_number}
                          </Link>
                          {s.order_reference && (
                            <div className="text-[11px] text-muted-foreground">
                              Ref: {s.order_reference}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-xs">
                          <div className="font-medium text-foreground">
                            {s.receiver_name}
                          </div>
                          <div className="text-muted-foreground">
                            {s.receiver_phone}
                          </div>
                        </TableCell>
                        <TableCell className="text-xs font-medium">
                          {s.delivery_city}
                        </TableCell>
                        <TableCell className="text-center text-xs tabular-nums">
                          {s.quantity}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          {s.weight.toFixed(2)} kg
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold tabular-nums">
                          {s.payment_type === "cod"
                            ? formatMoney(s.cod_amount, s.currency)
                            : "Prepaid"}
                        </TableCell>
                        <TableCell>
                          <ShipmentStatusBadge status={s.status} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      ) : (
        <div className="space-y-4">
          {/* History Filters */}
          <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
            <CardContent className="grid gap-3 px-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="relative">
                <Search
                  size={15}
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  value={historySearch}
                  onChange={(e) => {
                    setHistorySearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search load sheet #, rider, city..."
                  className="h-10 rounded-md bg-background/40 pl-9 text-xs shadow-none"
                />
              </div>
              <Select
                value={historyStatus}
                onValueChange={(val) => {
                  setHistoryStatus(val ?? "all");
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-10 text-xs">
                  <SelectValue>
                    {historyStatus === "all"
                      ? "All Statuses"
                      : historyStatus.replace(/_/g, " ")}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Statuses</SelectItem>
                  <SelectItem value="generated">Generated</SelectItem>
                  <SelectItem value="handed_over">Handed Over</SelectItem>
                  <SelectItem value="cancelled">Cancelled</SelectItem>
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

          <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
            <CardContent className="p-0">
              {historyLoading ? (
                <div className="flex min-h-56 items-center justify-center">
                  <LoaderCircle
                    size={26}
                    className="animate-spin text-primary"
                  />
                </div>
              ) : !historyData?.load_sheets.length ? (
                <div className="p-10 text-center">
                  <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                    <ClipboardList size={22} />
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    No load sheets generated yet
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Select unassigned shipments in the Create tab to generate
                    your first load sheet.
                  </p>
                </div>
              ) : (
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead>Load Sheet #</TableHead>
                      <TableHead className="text-center">Shipments</TableHead>
                      <TableHead className="text-center">Pcs</TableHead>
                      <TableHead className="text-right">Weight</TableHead>
                      <TableHead>Destinations</TableHead>
                      <TableHead className="text-right">Total COD</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {historyData.load_sheets.map((ls) => (
                      <TableRow key={ls.id}>
                        <TableCell>
                          <div className="font-mono text-xs font-semibold text-primary">
                            {ls.load_sheet_number}
                          </div>
                          {ls.rider_name && (
                            <div className="text-[11px] text-muted-foreground">
                              Rider: {ls.rider_name}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-center text-xs font-medium tabular-nums">
                          {ls.total_shipments}
                        </TableCell>
                        <TableCell className="text-center text-xs tabular-nums">
                          {ls.total_pieces}
                        </TableCell>
                        <TableCell className="text-right text-xs tabular-nums">
                          {ls.total_weight.toFixed(2)} kg
                        </TableCell>
                        <TableCell
                          className="max-w-[180px] truncate text-xs text-muted-foreground"
                          title={ls.destinations_summary ?? undefined}
                        >
                          {ls.destinations_summary || "—"}
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold tabular-nums">
                          {formatMoney(ls.total_cod_amount, ls.currency)}
                        </TableCell>
                        <TableCell>
                          <ShipmentStatusBadge status={ls.status} />
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {new Date(ls.created_at).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              title="View Details"
                              onClick={() => void openDetail(ls, false)}
                            >
                              <Eye size={15} />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              title="Reprint A4 Load Sheet"
                              onClick={() => void openDetail(ls, true)}
                            >
                              <Printer size={15} />
                            </Button>
                            {(ls.status === "generated" ||
                              ls.status === "draft") && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                title="Cancel Load Sheet"
                                onClick={() => setCancelTarget(ls)}
                                className="text-amber-600 hover:text-amber-700"
                              >
                                <XCircle size={15} />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}

              {pagination && pagination.total_pages > 1 && (
                <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
                  <span>
                    Page {pagination.page} of {pagination.total_pages} (
                    {pagination.total} load sheets)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={page >= pagination.total_pages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Load Sheet Details & Print Modal */}
      <DialogPrimitive.Root open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[calc(100%-2rem)] max-w-3xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <DialogPrimitive.Title className="font-mono text-base font-bold text-foreground">
                  {activeDetail?.load_sheet.load_sheet_number ?? "Load Sheet"}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                  Handover manifest summary and assigned shipments
                </DialogPrimitive.Description>
              </div>
              <div className="flex items-center gap-2">
                {activeDetail && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={() =>
                      printLoadSheet(activeDetail, merchant?.business_name)
                    }
                    className="h-8 rounded-lg"
                  >
                    <Printer size={14} />
                    <span>Print A4</span>
                  </Button>
                )}
                <Button
                  type="button"
                  size="icon-sm"
                  variant="ghost"
                  onClick={() => setDetailOpen(false)}
                >
                  <X size={16} />
                </Button>
              </div>
            </div>

            {detailLoading && (
              <div className="flex min-h-40 items-center justify-center">
                <LoaderCircle size={24} className="animate-spin text-primary" />
              </div>
            )}

            {!detailLoading && activeDetail && (
              <div className="space-y-4 text-xs">
                <div className="grid gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <p className="text-muted-foreground">Shipments</p>
                    <p className="mt-1 text-sm font-bold tabular-nums">
                      {activeDetail.load_sheet.total_shipments}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <p className="text-muted-foreground">Pieces</p>
                    <p className="mt-1 text-sm font-bold tabular-nums">
                      {activeDetail.load_sheet.total_pieces}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <p className="text-muted-foreground">Weight</p>
                    <p className="mt-1 text-sm font-bold tabular-nums">
                      {activeDetail.load_sheet.total_weight.toFixed(2)} kg
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-muted/30 p-3">
                    <p className="text-muted-foreground">Total COD</p>
                    <p className="mt-1 text-sm font-bold tabular-nums text-primary">
                      {formatMoney(
                        activeDetail.load_sheet.total_cod_amount,
                        activeDetail.load_sheet.currency,
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3">
                  <div>
                    <span className="text-muted-foreground">Status:</span>{" "}
                    <ShipmentStatusBadge
                      status={activeDetail.load_sheet.status}
                    />
                  </div>
                  <div>
                    <span className="text-muted-foreground">Destinations:</span>{" "}
                    <span className="font-medium text-foreground">
                      {activeDetail.load_sheet.destinations_summary || "—"}
                    </span>
                  </div>
                  {activeDetail.load_sheet.rider_name && (
                    <div>
                      <span className="text-muted-foreground">Rider:</span>{" "}
                      <span className="font-medium text-foreground">
                        {activeDetail.load_sheet.rider_name}
                        {activeDetail.load_sheet.vehicle_number
                          ? ` (${activeDetail.load_sheet.vehicle_number})`
                          : ""}
                      </span>
                    </div>
                  )}
                </div>

                <div className="overflow-hidden rounded-xl border border-border">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead>Tracking #</TableHead>
                        <TableHead>Consignee</TableHead>
                        <TableHead>Destination</TableHead>
                        <TableHead className="text-center">Pcs</TableHead>
                        <TableHead className="text-right">Weight</TableHead>
                        <TableHead className="text-right">COD</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeDetail.shipments.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={6}
                            className="py-6 text-center text-muted-foreground"
                          >
                            No shipments assigned.
                          </TableCell>
                        </TableRow>
                      ) : (
                        activeDetail.shipments.map((s) => (
                          <TableRow key={s.id}>
                            <TableCell className="font-mono font-semibold text-primary">
                              {s.tracking_number}
                            </TableCell>
                            <TableCell>
                              <div>{s.receiver_name}</div>
                              <div className="text-[11px] text-muted-foreground">
                                {s.receiver_phone}
                              </div>
                            </TableCell>
                            <TableCell>{s.delivery_city}</TableCell>
                            <TableCell className="text-center tabular-nums">
                              {s.quantity}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {s.weight.toFixed(2)} kg
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums">
                              {s.payment_type === "cod"
                                ? formatMoney(s.cod_amount, s.currency)
                                : "Prepaid"}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <ConfirmDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        title="Cancel Load Sheet"
        description={`Cancel load sheet ${cancelTarget?.load_sheet_number}? All assigned shipments will become unassigned again.`}
        confirmLabel="Cancel Load Sheet"
        variant="warning"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
