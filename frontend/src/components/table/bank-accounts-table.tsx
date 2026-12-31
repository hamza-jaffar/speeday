import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Landmark, Star, Trash2 } from "lucide-react";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { DataTable } from "@/components/table/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { BankAccount } from "@/types/finance";

interface BankAccountsTableProps {
  accounts: BankAccount[];
  loading: boolean;
  busyId: number | null;
  onSetDefault: (account: BankAccount) => void;
  onDelete: (account: BankAccount) => void;
}

export function BankAccountsTable({
  accounts,
  loading,
  busyId,
  onSetDefault,
  onDelete,
}: BankAccountsTableProps) {
  const columns = useMemo<ColumnDef<BankAccount>[]>(
    () => [
      {
        accessorKey: "bank_name",
        header: "Bank / Account",
        cell: ({ row }) => {
          const a = row.original;
          return (
            <div>
              <div className="flex items-center gap-2 font-medium text-foreground">
                <span>{a.bank_name}</span>
                {a.is_default && (
                  <Badge
                    variant="outline"
                    className="border-primary/30 bg-accent px-1.5 py-0 text-[10px] font-semibold text-accent-foreground"
                  >
                    Default
                  </Badge>
                )}
              </div>
              <div className="text-xs text-muted-foreground">
                {a.account_title}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "account_number_masked",
        header: "Account Number",
        cell: ({ row }) => (
          <div className="font-mono text-xs">
            <div className="font-medium text-foreground">
              {row.original.account_number_masked}
            </div>
            {row.original.iban_masked && (
              <div className="text-muted-foreground">
                IBAN: {row.original.iban_masked}
              </div>
            )}
          </div>
        ),
      },
      {
        id: "branch",
        header: "Branch",
        cell: ({ row }) => {
          const a = row.original;
          if (!a.branch_name && !a.branch_code) {
            return <span className="text-xs text-muted-foreground">—</span>;
          }
          return (
            <div className="text-xs">
              <div>{a.branch_name || "—"}</div>
              {a.branch_code && (
                <div className="text-muted-foreground">
                  Code: {a.branch_code}
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <ShipmentStatusBadge status={row.original.status} />
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const a = row.original;
          const isBusy = busyId === a.id;
          return (
            <div className="flex items-center justify-end gap-1">
              {!a.is_default && a.status !== "inactive" && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isBusy}
                  onClick={() => onSetDefault(a)}
                  title="Set as Default"
                  className="h-8 rounded-md text-xs text-amber-600 hover:text-amber-700"
                >
                  <Star size={14} />
                  <span>Set Default</span>
                </Button>
              )}
              {a.status !== "inactive" && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={isBusy}
                  onClick={() => onDelete(a)}
                  title="Remove Bank Account"
                  className="h-8 rounded-md text-destructive hover:text-destructive"
                >
                  <Trash2 size={14} />
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [busyId, onDelete, onSetDefault],
  );

  return (
    <DataTable
      columns={columns}
      data={accounts}
      loading={loading}
      getRowId={(row) => String(row.id)}
      emptyState={
        <div className="p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <Landmark size={22} />
          </div>
          <p className="text-sm font-semibold text-foreground">
            No bank accounts added
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Add a payout bank account to request COD settlements.
          </p>
        </div>
      }
    />
  );
}
