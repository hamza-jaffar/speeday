import { useCallback, useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { BankAccountsTable } from "@/components/table/bank-accounts-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Heading from "@/components/ui/heading";
import { extractApiError } from "@/lib/axios";
import { financeService } from "@/services/finance.service";
import type { BankAccount } from "@/types/finance";

export default function BankAccountsPage() {
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const list = await financeService.listBankAccounts();
      setAccounts(list);
      setError("");
    } catch (err) {
      setError(extractApiError(err, "Failed to load bank accounts.").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const handleSetDefault = async (account: BankAccount) => {
    setBusyId(account.id);
    try {
      await financeService.setDefaultBankAccount(account.id);
      toast.success(`${account.bank_name} set as default payout account.`);
      await loadAccounts();
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to update default bank account.").message,
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="Bank Accounts"
          description="View your verified payout bank accounts. For security, adding or updating bank details requires a change request."
        />
        <Button type="button" size="sm" render={<Link to="/profile" />}>
          <ShieldCheck size={14} />
          <span>Request Bank Change</span>
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <div className="flex items-start gap-2.5 rounded-xl border border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
        <ShieldCheck size={15} className="mt-0.5 shrink-0 text-primary" />
        <p>
          Direct modification or deletion of bank accounts is disabled. To add
          a new account or change existing details, submit a{" "}
          <Link
            to="/profile"
            className="font-medium text-primary hover:underline"
          >
            Bank Change Request
          </Link>{" "}
          from your Profile for verification.
        </p>
      </div>

      <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="p-0">
          <BankAccountsTable
            accounts={accounts}
            loading={loading}
            busyId={busyId}
            onSetDefault={(acc) => void handleSetDefault(acc)}
          />
        </CardContent>
      </Card>
    </div>
  );
}
