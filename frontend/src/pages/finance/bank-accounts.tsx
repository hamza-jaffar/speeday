import { useCallback, useEffect, useState } from "react";
import { Plus, X } from "lucide-react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { toast } from "sonner";

import BankAccountForm from "@/components/forms/bank-account-form";
import { BankAccountsTable } from "@/components/table/bank-accounts-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import Heading from "@/components/ui/heading";
import { extractApiError } from "@/lib/axios";
import { financeService } from "@/services/finance.service";
import type { BankAccount } from "@/types/finance";

export default function BankAccountsPage() {
  const [accounts, setAccounts] = useState<BankAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BankAccount | null>(null);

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

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    try {
      const res = await financeService.removeBankAccount(deleteTarget.id);
      toast.success(
        res.mode === "deactivated"
          ? "Bank account deactivated (linked to settlement history)."
          : "Bank account deleted.",
      );
      setDeleteTarget(null);
      await loadAccounts();
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to remove bank account.").message,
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
          description="Manage your payout bank accounts for COD settlements. Account numbers are masked for security."
        />
        <Button
          type="button"
          size="sm"
          onClick={() => setModalOpen(true)}
          className="h-9 rounded-lg"
        >
          <Plus size={14} />
          <span>Add Bank Account</span>
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="p-0">
          <BankAccountsTable
            accounts={accounts}
            loading={loading}
            busyId={busyId}
            onSetDefault={(acc) => void handleSetDefault(acc)}
            onDelete={(acc) => setDeleteTarget(acc)}
          />
        </CardContent>
      </Card>

      <DialogPrimitive.Root open={modalOpen} onOpenChange={setModalOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <DialogPrimitive.Title className="text-base font-semibold text-foreground">
                  Add Bank Account
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                  New accounts start as pending until verified.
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

            <BankAccountForm
              onCancel={() => setModalOpen(false)}
              onSuccess={() => {
                setModalOpen(false);
                void loadAccounts();
              }}
            />
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Remove Bank Account"
        description={`Are you sure you want to remove ${deleteTarget?.bank_name} (${deleteTarget?.account_number_masked})?`}
        confirmLabel="Remove"
        variant="destructive"
        loading={busyId !== null}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
