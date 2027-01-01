import { useCallback, useEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp, LoaderCircle } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { DatePicker } from "@/components/ui/date-picker";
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
import { extractApiError } from "@/lib/axios";
import { financeService, formatMoney } from "@/services/finance.service";
import type {
  BankAccount,
  FinancialTransaction,
  SettlementDetailResponse,
  SettlementPreviewResponse,
} from "@/types/finance";

interface SettlementRequestFormProps {
  bankAccounts: BankAccount[];
  availableTransactions?: FinancialTransaction[];
  onSuccess: (detail: SettlementDetailResponse) => void;
  onCancel?: () => void;
}

export default function SettlementRequestForm({
  bankAccounts,
  onSuccess,
  onCancel,
}: SettlementRequestFormProps) {
  const activeAccounts = useMemo(
    () =>
      bankAccounts.filter(
        (a) => a.status !== "inactive" && a.status !== "rejected",
      ),
    [bankAccounts],
  );

  const defaultAccount =
    activeAccounts.find((a) => a.is_default) ?? activeAccounts[0];

  const [bankAccountId, setBankAccountId] = useState(
    defaultAccount ? String(defaultAccount.id) : "",
  );
  const [periodStart, setPeriodStart] = useState("");
  const [periodEnd, setPeriodEnd] = useState("");
  const [preview, setPreview] = useState<SettlementPreviewResponse | null>(
    null,
  );
  const [previewLoading, setPreviewLoading] = useState(false);
  const [showEligible, setShowEligible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const fetchPreview = useCallback(async () => {
    if (!bankAccountId) return;
    if (periodStart && periodEnd && periodStart > periodEnd) {
      setError("End date must be on or after the start date.");
      setPreview(null);
      return;
    }

    setPreviewLoading(true);
    setError("");
    try {
      const data = await financeService.previewSettlement({
        period_start: periodStart || undefined,
        period_end: periodEnd || undefined,
      });
      setPreview(data);
    } catch (err) {
      setError(
        extractApiError(err, "Failed to calculate eligible transactions.")
          .message,
      );
      setPreview(null);
    } finally {
      setPreviewLoading(false);
    }
  }, [bankAccountId, periodStart, periodEnd]);

  useEffect(() => {
    void fetchPreview();
  }, [fetchPreview]);

  const selectedBank = activeAccounts.find(
    (a) => String(a.id) === bankAccountId,
  );

  const matchingCount = preview?.transaction_count ?? 0;
  const estimatedTotal = preview?.net_payable_amount ?? 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankAccountId) {
      setError("Please select a payout bank account.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      const detail = await financeService.requestSettlement({
        bank_account_id: Number(bankAccountId),
        period_start: periodStart || undefined,
        period_end: periodEnd || undefined,
      });
      toast.success(
        `Settlement ${detail.settlement.settlement_reference} requested successfully.`,
      );
      onSuccess(detail);
    } catch (err) {
      const msg = extractApiError(err, "Failed to request settlement.").message;
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (activeAccounts.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/20 p-6 text-center">
        <p className="text-sm font-medium text-foreground">
          No active bank account available
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          Please add a bank account before requesting a settlement payout.
        </p>
        <Button
          size="sm"
          className="mt-4 rounded-md"
          render={<Link to="/finance/bank-accounts" />}
        >
          Manage Bank Accounts
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="space-y-1.5">
        <Label className="text-xs font-medium">Payout Bank Account</Label>
        <Select
          value={bankAccountId}
          onValueChange={(val) => setBankAccountId(val ?? "")}
        >
          <SelectTrigger className="h-10 text-xs">
            <SelectValue placeholder="Select bank account">
              {selectedBank
                ? `${selectedBank.bank_name} — ${selectedBank.account_number_masked}`
                : "Select bank account"}
            </SelectValue>
          </SelectTrigger>
          <SelectContent>
            {activeAccounts.map((acc) => (
              <SelectItem key={acc.id} value={String(acc.id)}>
                {acc.bank_name} ({acc.account_number_masked})
                {acc.is_default ? " • Default" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">
            Period Start (Optional)
          </Label>
          <DatePicker
            value={periodStart}
            onChange={setPeriodStart}
            placeholder="All available dates"
            className="h-10 text-xs"
          />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-medium">Period End (Optional)</Label>
          <DatePicker
            value={periodEnd}
            onChange={setPeriodEnd}
            placeholder="Up to today"
            className="h-10 text-xs"
          />
        </div>
      </div>

      <div className="space-y-2 rounded-xl border border-border bg-muted/30 p-4 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Eligible Transactions</span>
          <span className="flex items-center gap-1.5 font-semibold tabular-nums text-foreground">
            {previewLoading && (
              <LoaderCircle size={12} className="animate-spin text-primary" />
            )}
            {matchingCount}
          </span>
        </div>

        {preview && preview.transaction_count > 0 && (
          <div className="space-y-1 border-t border-border/70 pt-2 text-[11px]">
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Gross COD</span>
              <span className="tabular-nums text-foreground">
                {formatMoney(preview.gross_cod_amount, preview.currency)}
              </span>
            </div>
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Shipping Charges</span>
              <span className="tabular-nums text-rose-600">
                -{formatMoney(preview.shipping_charges, preview.currency)}
              </span>
            </div>
            {preview.other_charges > 0 && (
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Other Charges</span>
                <span className="tabular-nums text-rose-600">
                  -{formatMoney(preview.other_charges, preview.currency)}
                </span>
              </div>
            )}
            {preview.adjustments !== 0 && (
              <div className="flex items-center justify-between text-muted-foreground">
                <span>Adjustments</span>
                <span className="tabular-nums text-foreground">
                  {preview.adjustments >= 0 ? "+" : ""}
                  {formatMoney(preview.adjustments, preview.currency)}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-border pt-2">
          <span className="font-medium text-foreground">
            Estimated Net Payable
          </span>
          <span
            className={`text-sm font-bold tabular-nums ${
              estimatedTotal > 0 ? "text-emerald-700" : "text-muted-foreground"
            }`}
          >
            {formatMoney(Math.max(0, estimatedTotal), preview?.currency ?? "PKR")}
          </span>
        </div>

        {preview && preview.items.length > 0 && (
          <div className="border-t border-border/70 pt-2">
            <button
              type="button"
              onClick={() => setShowEligible((prev) => !prev)}
              className="flex w-full items-center justify-between text-[11px] font-semibold text-primary hover:underline"
            >
              <span>
                {showEligible ? "Hide" : "View"} Eligible Transactions (
                {preview.items.length} shipment
                {preview.items.length === 1 ? "" : "s"})
              </span>
              {showEligible ? (
                <ChevronUp size={14} />
              ) : (
                <ChevronDown size={14} />
              )}
            </button>

            {showEligible && (
              <div className="mt-2 max-h-52 overflow-auto rounded-lg border border-border bg-card">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead className="text-[10px]">Tracking / Ref</TableHead>
                      <TableHead className="text-[10px]">Date</TableHead>
                      <TableHead className="text-right text-[10px]">
                        COD
                      </TableHead>
                      <TableHead className="text-right text-[10px]">
                        Ship
                      </TableHead>
                      <TableHead className="text-right text-[10px]">
                        Other
                      </TableHead>
                      <TableHead className="text-right text-[10px]">
                        Net
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.items.map((item, idx) => (
                      <TableRow key={`${item.tracking_number ?? "tx"}-${idx}`}>
                        <TableCell className="py-1.5 text-[10px]">
                          <div className="font-mono font-semibold text-foreground">
                            {item.tracking_number || "Adjustment"}
                          </div>
                          {item.order_reference && (
                            <div className="text-muted-foreground">
                              {item.order_reference}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="py-1.5 text-[10px] text-muted-foreground">
                          {item.transaction_date}
                        </TableCell>
                        <TableCell className="py-1.5 text-right text-[10px] tabular-nums">
                          {formatMoney(item.cod_amount, preview.currency)}
                        </TableCell>
                        <TableCell className="py-1.5 text-right text-[10px] tabular-nums text-rose-600">
                          {item.shipping_charges > 0
                            ? `-${formatMoney(item.shipping_charges, preview.currency)}`
                            : "—"}
                        </TableCell>
                        <TableCell className="py-1.5 text-right text-[10px] tabular-nums text-rose-600">
                          {item.other_charges > 0
                            ? `-${formatMoney(item.other_charges, preview.currency)}`
                            : "—"}
                        </TableCell>
                        <TableCell className="py-1.5 text-right text-[10px] font-semibold tabular-nums text-emerald-700">
                          {formatMoney(item.net_amount, preview.currency)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        )}
        
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="h-10 rounded-md px-4"
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          disabled={
            submitting ||
            previewLoading ||
            matchingCount === 0 ||
            estimatedTotal <= 0
          }
          className="h-10 rounded-md px-5 font-semibold"
        >
          {submitting && <LoaderCircle size={16} className="animate-spin" />}
          <span>Submit Settlement Request</span>
        </Button>
      </div>
    </form>
  );
}
