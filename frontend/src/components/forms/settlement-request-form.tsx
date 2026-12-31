import { useMemo, useState } from "react";
import { LoaderCircle } from "lucide-react";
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
import { extractApiError } from "@/lib/axios";
import { financeService, formatMoney } from "@/services/finance.service";
import type {
  BankAccount,
  FinancialTransaction,
  SettlementDetailResponse,
} from "@/types/finance";

interface SettlementRequestFormProps {
  bankAccounts: BankAccount[];
  availableTransactions: FinancialTransaction[];
  onSuccess: (detail: SettlementDetailResponse) => void;
  onCancel?: () => void;
}

export default function SettlementRequestForm({
  bankAccounts,
  availableTransactions,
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
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const estimatedTotal = useMemo(() => {
    return availableTransactions.reduce((sum, tx) => {
      const txDate = tx.transaction_date.slice(0, 10);
      if (periodStart && txDate < periodStart) return sum;
      if (periodEnd && txDate > periodEnd) return sum;
      return sum + (tx.direction === "credit" ? tx.amount : -tx.amount);
    }, 0);
  }, [availableTransactions, periodStart, periodEnd]);

  const matchingCount = useMemo(() => {
    return availableTransactions.filter((tx) => {
      const txDate = tx.transaction_date.slice(0, 10);
      if (periodStart && txDate < periodStart) return false;
      if (periodEnd && txDate > periodEnd) return false;
      return true;
    }).length;
  }, [availableTransactions, periodStart, periodEnd]);

  const selectedBank = activeAccounts.find(
    (a) => String(a.id) === bankAccountId,
  );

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

      <div className="rounded-xl border border-border bg-muted/30 p-4 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground">Eligible Transactions</span>
          <span className="font-semibold tabular-nums text-foreground">
            {matchingCount}
          </span>
        </div>
        <div className="mt-2 flex items-center justify-between border-t border-border pt-2">
          <span className="font-medium text-foreground">
            Estimated Net Payable
          </span>
          <span
            className={`text-sm font-bold tabular-nums ${
              estimatedTotal > 0 ? "text-emerald-700" : "text-muted-foreground"
            }`}
          >
            {formatMoney(Math.max(0, estimatedTotal))}
          </span>
        </div>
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
          disabled={submitting || matchingCount === 0 || estimatedTotal <= 0}
          className="h-10 rounded-md px-5 font-semibold"
        >
          {submitting && <LoaderCircle size={16} className="animate-spin" />}
          <span>Submit Settlement Request</span>
        </Button>
      </div>
    </form>
  );
}
