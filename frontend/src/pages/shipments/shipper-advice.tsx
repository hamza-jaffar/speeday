import { useCallback, useEffect, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Eye,
  LoaderCircle,
  MessageSquareWarning,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Textarea } from "@/components/ui/textarea";
import { extractApiError } from "@/lib/axios";
import { formatMoney } from "@/services/finance.service";
import { shipperAdviceService } from "@/services/shipper-advice.service";
import type {
  ShipperAdvice,
  ShipperAdviceAction,
  ShipperAdviceListResponse,
} from "@/types/shipper-advice";

type TabType = "pending" | "history";

export default function ShipperAdvicePage() {
  const [tab, setTab] = useState<TabType>("pending");
  const [data, setData] = useState<ShipperAdviceListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);

  const [search, setSearch] = useState("");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [actionFilter, setActionFilter] = useState("all");
  const [page, setPage] = useState(1);

  // Respond modal state
  const [respondTarget, setRespondTarget] = useState<ShipperAdvice | null>(
    null,
  );
  const [selectedAction, setSelectedAction] =
    useState<ShipperAdviceAction>("reattempt");
  const [correctedPhone, setCorrectedPhone] = useState("");
  const [correctedAddress, setCorrectedAddress] = useState("");
  const [preferredDate, setPreferredDate] = useState("");
  const [riderInstructions, setRiderInstructions] = useState("");
  const [merchantRemarks, setMerchantRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Detail modal (for answered history)
  const [detailTarget, setDetailTarget] = useState<ShipperAdvice | null>(null);

  const loadAdvices = useCallback(async () => {
    setLoading(true);
    try {
      const res = await shipperAdviceService.list({
        page,
        per_page: 15,
        tab,
        overdue_only: tab === "pending" && overdueOnly ? true : undefined,
        action_taken:
          tab === "history" && actionFilter !== "all"
            ? actionFilter
            : undefined,
        search: search.trim() || undefined,
      });
      setData(res);
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to load shipper advice requests.").message,
      );
    } finally {
      setLoading(false);
    }
  }, [page, tab, overdueOnly, actionFilter, search]);

  useEffect(() => {
    void loadAdvices();
  }, [loadAdvices]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await shipperAdviceService.syncFailedShipments();
      toast.success(
        res.synced_count > 0
          ? `Loaded ${res.synced_count} failed shipment(s) awaiting advice.`
          : "All failed delivery shipments already have advice records.",
      );
      await loadAdvices();
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to sync failed shipments.").message,
      );
    } finally {
      setSyncing(false);
    }
  };

  const openRespondModal = (
    advice: ShipperAdvice,
    defaultAction: ShipperAdviceAction = "reattempt",
  ) => {
    setRespondTarget(advice);
    setSelectedAction(defaultAction);
    setCorrectedPhone(advice.receiver_phone);
    setCorrectedAddress(advice.delivery_address);
    setPreferredDate("");
    setRiderInstructions("");
    setMerchantRemarks("");
  };

  const handleSubmitResponse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!respondTarget) return;

    setSubmitting(true);
    try {
      await shipperAdviceService.respond({
        advice_id: respondTarget.id,
        action: selectedAction,
        corrected_phone:
          selectedAction === "reattempt"
            ? correctedPhone.trim() || undefined
            : undefined,
        corrected_address:
          selectedAction === "reattempt"
            ? correctedAddress.trim() || undefined
            : undefined,
        preferred_delivery_date:
          selectedAction === "reattempt"
            ? preferredDate || undefined
            : undefined,
        rider_instructions:
          selectedAction === "reattempt"
            ? riderInstructions.trim() || undefined
            : undefined,
        merchant_remarks: merchantRemarks.trim() || undefined,
      });

      toast.success(
        selectedAction === "reattempt"
          ? `Reattempt instructions sent for ${respondTarget.tracking_number}.`
          : `Return to Origin (RTO) requested for ${respondTarget.tracking_number}.`,
      );
      setRespondTarget(null);
      await loadAdvices();
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to submit advice response.").message,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const summary = data?.summary;
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="Shipper Advice"
          description="Respond to failed delivery attempts by scheduling a reattempt or requesting Return to Origin (RTO)."
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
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
            <span>Sync Failed</span>
          </Button>
          <div className="inline-flex items-center rounded-lg border border-border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => {
                setTab("pending");
                setPage(1);
              }}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                tab === "pending"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Pending ({summary?.pending_count ?? 0})
            </button>
            <button
              type="button"
              onClick={() => {
                setTab("history");
                setPage(1);
              }}
              className={`rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                tab === "history"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              History ({summary?.answered_count ?? 0})
            </button>
          </div>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Pending Advice</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-amber-600">
              {summary?.pending_count ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-rose-200 bg-rose-50/40 py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-rose-700">Overdue Advice</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-rose-700">
              {summary?.overdue_count ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Answered Total</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
              {summary?.answered_count ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Reattempts</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
              {summary?.reattempt_count ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Return to Origin</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-primary">
              {summary?.rto_count ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="rounded-2xl py-4 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="w-full px-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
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
                placeholder="Search CN, advice ref, receiver, failure reason..."
                className="h-10 w-full rounded-md bg-background/40 pl-9 text-xs shadow-none"
              />
            </div>

            {tab === "pending" ? (
              <Button
                type="button"
                variant={overdueOnly ? "default" : "outline"}
                size="sm"
                onClick={() => {
                  setOverdueOnly((v) => !v);
                  setPage(1);
                }}
                className="h-10 shrink-0 gap-1.5 rounded-md px-4 text-xs"
              >
                <AlertTriangle size={14} />
                <span>Overdue Only</span>
              </Button>
            ) : (
              <Select
                value={actionFilter}
                onValueChange={(val) => {
                  setActionFilter(val ?? "all");
                  setPage(1);
                }}
              >
                <SelectTrigger className="h-10 w-full shrink-0 text-xs sm:w-[200px]">
                  <SelectValue>
                    {actionFilter === "reattempt"
                      ? "Try Again (Reattempt)"
                      : actionFilter === "return_to_origin"
                        ? "Return to Origin (RTO)"
                        : "All Responses"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Responses</SelectItem>
                  <SelectItem value="reattempt">
                    Try Again (Reattempt)
                  </SelectItem>
                  <SelectItem value="return_to_origin">
                    Return to Origin (RTO)
                  </SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Data Table */}
      <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex min-h-56 items-center justify-center">
              <LoaderCircle size={26} className="animate-spin text-primary" />
            </div>
          ) : !data?.advices.length ? (
            <div className="p-10 text-center">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <MessageSquareWarning size={22} />
              </div>
              <p className="text-sm font-semibold text-foreground">
                {tab === "pending"
                  ? "No pending advice requests"
                  : "No answered advice history yet"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {tab === "pending"
                  ? "All failed delivery attempts have been handled, or click Sync Failed to check for new ones."
                  : "Responses you submit will appear here for future reference."}
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead>Advice / Tracking</TableHead>
                  <TableHead>Consignee / City</TableHead>
                  <TableHead>Failure Reason</TableHead>
                  <TableHead className="text-center">Attempt</TableHead>
                  <TableHead className="text-right">COD</TableHead>
                  {tab === "pending" ? (
                    <TableHead>Waiting / Due</TableHead>
                  ) : (
                    <TableHead>Action Taken</TableHead>
                  )}
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.advices.map((a) => (
                  <TableRow
                    key={a.id}
                    className={a.is_overdue ? "bg-rose-50/30" : undefined}
                  >
                    <TableCell>
                      <div className="font-mono text-xs font-semibold text-foreground">
                        {a.advice_reference}
                      </div>
                      <Link
                        to={`/shipments/${a.tracking_number}`}
                        className="font-mono text-[11px] font-medium text-primary hover:underline"
                      >
                        {a.tracking_number}
                      </Link>
                    </TableCell>
                    <TableCell className="text-xs">
                      <div className="font-medium text-foreground">
                        {a.receiver_name}
                      </div>
                      <div className="text-muted-foreground">
                        {a.receiver_phone} &bull; {a.delivery_city}
                      </div>
                    </TableCell>
                    <TableCell>
                      <p
                        className="max-w-[240px] truncate text-xs text-foreground"
                        title={a.failure_reason}
                      >
                        {a.failure_reason}
                      </p>
                    </TableCell>
                    <TableCell className="text-center text-xs tabular-nums">
                      #{a.attempt_number}
                    </TableCell>
                    <TableCell className="text-right text-xs font-semibold tabular-nums">
                      {a.payment_type === "cod"
                        ? formatMoney(a.cod_amount, a.currency)
                        : "Prepaid"}
                    </TableCell>
                    {tab === "pending" ? (
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          {a.is_overdue ? (
                            <Badge
                              variant="outline"
                              className="w-fit border-rose-200 bg-rose-50 text-[10px] font-semibold text-rose-700"
                            >
                              <AlertTriangle size={10} className="mr-1" />
                              OVERDUE
                            </Badge>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-700">
                              <Clock size={11} />
                              Waiting {a.waiting_hours}h
                            </span>
                          )}
                          {a.due_at && (
                            <span className="text-[10px] text-muted-foreground">
                              Due: {new Date(a.due_at).toLocaleDateString()}
                            </span>
                          )}
                        </div>
                      </TableCell>
                    ) : (
                      <TableCell>
                        <div className="flex flex-col gap-0.5">
                          <ShipmentStatusBadge
                            status={
                              a.action_taken === "reattempt"
                                ? "confirmed"
                                : "returned"
                            }
                            className="w-fit"
                          />
                          <span className="text-[10px] text-muted-foreground">
                            {a.action_taken === "reattempt"
                              ? "Try Again"
                              : "Return to Origin"}
                          </span>
                        </div>
                      </TableCell>
                    )}
                    <TableCell className="text-right">
                      {tab === "pending" ? (
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => openRespondModal(a, "reattempt")}
                            className="h-8 rounded-md px-2.5 text-xs"
                          >
                            <Send size={12} />
                            <span>Try Again</span>
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              openRespondModal(a, "return_to_origin")
                            }
                            className="h-8 rounded-md px-2.5 text-xs text-rose-600 hover:text-rose-700"
                          >
                            <RotateCcw size={12} />
                            <span>RTO</span>
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          title="View Details"
                          onClick={() => setDetailTarget(a)}
                        >
                          <Eye size={15} />
                        </Button>
                      )}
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
                {pagination.total} records)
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

      {/* Respond Modal */}
      <DialogPrimitive.Root
        open={respondTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRespondTarget(null);
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <DialogPrimitive.Title className="text-base font-semibold text-foreground">
                  Respond to Failed Delivery
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                  {respondTarget?.tracking_number} &bull;{" "}
                  {respondTarget?.receiver_name} ({respondTarget?.delivery_city}
                  )
                </DialogPrimitive.Description>
              </div>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => setRespondTarget(null)}
              >
                <X size={16} />
              </Button>
            </div>

            {respondTarget && (
              <form onSubmit={handleSubmitResponse} className="space-y-4">
                <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-800">
                  <p className="font-semibold">
                    Failure Reason (Attempt #{respondTarget.attempt_number})
                  </p>
                  <p className="mt-0.5">{respondTarget.failure_reason}</p>
                </div>

                {/* Action Selector */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedAction("reattempt")}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                      selectedAction === "reattempt"
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-border text-muted-foreground hover:bg-muted/40"
                    }`}
                  >
                    <Send size={14} />
                    Try Again (Reattempt)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedAction("return_to_origin")}
                    className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors ${
                      selectedAction === "return_to_origin"
                        ? "border-rose-500 bg-rose-50 text-rose-700"
                        : "border-border text-muted-foreground hover:bg-muted/40"
                    }`}
                  >
                    <RotateCcw size={14} />
                    Return to Me (RTO)
                  </button>
                </div>

                {selectedAction === "reattempt" ? (
                  <div className="space-y-3">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Corrected Phone</Label>
                        <Input
                          value={correctedPhone}
                          onChange={(e) => setCorrectedPhone(e.target.value)}
                          placeholder="03001234567"
                          className="h-9 text-xs"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">
                          Preferred Delivery Day
                        </Label>
                        <DatePicker
                          value={preferredDate}
                          onChange={setPreferredDate}
                          placeholder="Select date"
                          className="h-9 text-xs"
                        />
                      </div>
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Corrected Address</Label>
                      <Textarea
                        value={correctedAddress}
                        onChange={(e) => setCorrectedAddress(e.target.value)}
                        rows={2}
                        className="text-xs"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">Rider Instructions</Label>
                      <Input
                        value={riderInstructions}
                        onChange={(e) => setRiderInstructions(e.target.value)}
                        placeholder="e.g. Call 10 minutes before arrival"
                        className="h-9 text-xs"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-rose-200 bg-rose-50/50 p-3 text-xs text-rose-700">
                      Submitting this will automatically open a{" "}
                      <strong>Return to Origin (RTO)</strong> request for{" "}
                      <strong>{respondTarget.tracking_number}</strong>.
                    </div>
                    <div className="space-y-1">
                      <Label className="text-xs">
                        Return Remarks (Optional)
                      </Label>
                      <Textarea
                        value={merchantRemarks}
                        onChange={(e) => setMerchantRemarks(e.target.value)}
                        placeholder="Reason or instructions for return..."
                        rows={2}
                        className="text-xs"
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setRespondTarget(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={submitting}
                    className={
                      selectedAction === "return_to_origin"
                        ? "bg-rose-600 hover:bg-rose-700"
                        : undefined
                    }
                  >
                    {submitting && (
                      <LoaderCircle size={14} className="animate-spin" />
                    )}
                    <span>
                      {selectedAction === "reattempt"
                        ? "Submit Reattempt"
                        : "Confirm Return to Me"}
                    </span>
                  </Button>
                </div>
              </form>
            )}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Answered History Details Modal */}
      <DialogPrimitive.Root
        open={detailTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <DialogPrimitive.Title className="font-mono text-base font-bold text-foreground">
                  {detailTarget?.advice_reference}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                  Tracking: {detailTarget?.tracking_number}
                </DialogPrimitive.Description>
              </div>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => setDetailTarget(null)}
              >
                <X size={16} />
              </Button>
            </div>

            {detailTarget && (
              <div className="space-y-3 text-xs">
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3 text-emerald-800">
                  <CheckCircle2 size={16} />
                  <span>
                    Action:{" "}
                    <strong>
                      {detailTarget.action_taken === "reattempt"
                        ? "Try Again (Reattempt)"
                        : "Return to Origin (RTO)"}
                    </strong>
                    {detailTarget.responded_at &&
                      ` on ${new Date(detailTarget.responded_at).toLocaleString()}`}
                  </span>
                </div>
                <div className="space-y-2 rounded-xl border border-border p-4">
                  <div>
                    <span className="text-muted-foreground">
                      Failure Reason:
                    </span>{" "}
                    <span className="text-foreground">
                      {detailTarget.failure_reason}
                    </span>
                  </div>
                  {detailTarget.corrected_phone && (
                    <div>
                      <span className="text-muted-foreground">
                        Corrected Phone:
                      </span>{" "}
                      <span className="font-medium text-foreground">
                        {detailTarget.corrected_phone}
                      </span>
                    </div>
                  )}
                  {detailTarget.corrected_address && (
                    <div>
                      <span className="text-muted-foreground">
                        Corrected Address:
                      </span>{" "}
                      <span className="text-foreground">
                        {detailTarget.corrected_address}
                      </span>
                    </div>
                  )}
                  {detailTarget.preferred_delivery_date && (
                    <div>
                      <span className="text-muted-foreground">
                        Preferred Date:
                      </span>{" "}
                      <span className="font-medium text-foreground">
                        {detailTarget.preferred_delivery_date}
                      </span>
                    </div>
                  )}
                  {detailTarget.rider_instructions && (
                    <div>
                      <span className="text-muted-foreground">
                        Rider Instructions:
                      </span>{" "}
                      <span className="text-foreground">
                        {detailTarget.rider_instructions}
                      </span>
                    </div>
                  )}
                  {detailTarget.merchant_remarks && (
                    <div>
                      <span className="text-muted-foreground">Remarks:</span>{" "}
                      <span className="text-foreground">
                        {detailTarget.merchant_remarks}
                      </span>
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
