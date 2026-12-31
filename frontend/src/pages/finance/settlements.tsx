import { useCallback, useEffect, useState } from "react";
import { Download, Plus, Search, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import SettlementRequestForm from "@/components/forms/settlement-request-form";
import { SettlementsTable } from "@/components/table/settlements-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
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
import type {
  BankAccount,
  FinancialTransaction,
  Settlement,
  SettlementsResponse,
} from "@/types/finance";

export default function SettlementsPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<SettlementsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);
  const [availableTx, setAvailableTx] = useState<FinancialTransaction[]>([]);
  const [cancelTarget, setCancelTarget] = useState<Settlement | null>(null);

  const loadSettlements = useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeService.listSettlements({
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
      setError(extractApiError(err, "Failed to load settlements.").message);
    } finally {
      setLoading(false);
    }
  }, [page, status, dateFrom, dateTo, search]);

  useEffect(() => {
    void loadSettlements();
  }, [loadSettlements]);

  const openRequestModal = async () => {
    setModalOpen(true);
    try {
      const [accounts, txs] = await Promise.all([
        financeService.listBankAccounts(),
        financeService.listSettleableTransactions(),
      ]);
      setBankAccounts(accounts);
      setAvailableTx(txs);
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to load payout details.").message,
      );
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setBusyId(cancelTarget.id);
    try {
      await financeService.cancelSettlement(cancelTarget.id);
      toast.success(
        `Settlement ${cancelTarget.settlement_reference} cancelled.`,
      );
      setCancelTarget(null);
      await loadSettlements();
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to cancel settlement.").message,
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleExport = () => {
    const rows = data?.settlements ?? [];
    if (rows.length === 0) {
      toast.error("No settlements to export.");
      return;
    }
    exportRowsToCsv(
      `settlements-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Settlement Reference",
        "Bank Name",
        "Account",
        "Total Shipments",
        "Gross COD",
        "Shipping Charges",
        "Other Charges",
        "Adjustments",
        "Net Payable",
        "Status",
        "Payment Reference",
        "Requested At",
        "Paid At",
      ],
      rows.map((s) => [
        s.settlement_reference,
        s.bank_name,
        s.account_number_masked,
        s.total_shipments,
        s.gross_cod_amount,
        s.shipping_charges,
        s.other_charges,
        s.adjustments,
        s.net_payable_amount,
        s.status,
        s.payment_reference,
        s.requested_at,
        s.paid_at,
      ]),
    );
  };

  const summary = data?.summary;
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="Settlements"
          description="Request payouts from your available COD balance and track bank transfers."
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
            onClick={() => void openRequestModal()}
            className="h-9 rounded-lg"
          >
            <Plus size={14} />
            <span>Request Settlement</span>
          </Button>
        </div>
      </div>

      {/* Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Paid Out</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
              {formatMoney(summary?.total_paid ?? 0)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {summary?.paid_count ?? 0} completed payout(s)
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Paid This Month</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
              {formatMoney(summary?.paid_this_month ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Pending / Processing</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-amber-600">
              {formatMoney(summary?.pending_amount ?? 0)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              {summary?.pending_count ?? 0} pending ·{" "}
              {summary?.processing_count ?? 0} processing
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Failed / Cancelled</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-rose-600">
              {(summary?.failed_count ?? 0) + (summary?.cancelled_count ?? 0)}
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
              placeholder="Search reference, bank..."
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
                {status === "all" ? "All Statuses" : status}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="processing">Processing</SelectItem>
              <SelectItem value="paid">Paid</SelectItem>
              <SelectItem value="failed">Failed</SelectItem>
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

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="p-0">
          <SettlementsTable
            settlements={data?.settlements ?? []}
            loading={loading}
            busyId={busyId}
            onRequestCancel={(s) => setCancelTarget(s)}
          />
          {pagination && pagination.total_pages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
              <span>
                Page {pagination.page} of {pagination.total_pages} (
                {pagination.total} settlements)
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

      {/* Request Settlement Modal */}
      <DialogPrimitive.Root open={modalOpen} onOpenChange={setModalOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <DialogPrimitive.Title className="text-base font-semibold text-foreground">
                  Request Settlement Payout
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                  Combine available COD transactions into a bank payout request.
                </DialogPrimitive.Description>
              </div>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => setModalOpen(false)}
              >
                <X size={16} />
              </Button>
            </div>

            <SettlementRequestForm
              bankAccounts={bankAccounts}
              availableTransactions={availableTx}
              onCancel={() => setModalOpen(false)}
              onSuccess={(detail) => {
                setModalOpen(false);
                navigate(
                  `/finance/settlements/${detail.settlement.settlement_reference}`,
                );
              }}
            />
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <ConfirmDialog
        open={cancelTarget !== null}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        title="Cancel Settlement"
        description={`Cancel settlement ${cancelTarget?.settlement_reference}? All linked transactions will be returned to your available balance.`}
        confirmLabel="Cancel Settlement"
        variant="warning"
        loading={busyId !== null}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
