import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowDownLeft, ArrowUpRight, ReceiptText } from "lucide-react";
import { Link } from "react-router-dom";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { DataTable } from "@/components/table/data-table";
import { formatMoney } from "@/services/finance.service";
import type { FinancialTransaction } from "@/types/finance";

interface FinancialTransactionsTableProps {
  transactions: FinancialTransaction[];
  loading: boolean;
}

export function FinancialTransactionsTable({
  transactions,
  loading,
}: FinancialTransactionsTableProps) {
  const columns = useMemo<ColumnDef<FinancialTransaction>[]>(
    () => [
      {
        accessorKey: "transaction_date",
        header: "Date",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {new Date(row.original.transaction_date).toLocaleString()}
          </span>
        ),
      },
      {
        accessorKey: "transaction_reference",
        header: "Reference",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-foreground">
            {row.original.transaction_reference}
          </span>
        ),
      },
      {
        accessorKey: "transaction_type",
        header: "Type",
        cell: ({ row }) => (
          <span className="text-xs font-medium capitalize text-foreground">
            {row.original.transaction_type.replace(/_/g, " ")}
          </span>
        ),
      },
      {
        accessorKey: "description",
        header: "Description / Link",
        cell: ({ row }) => {
          const tx = row.original;
          return (
            <div className="max-w-72">
              <div
                className="truncate text-xs text-foreground"
                title={tx.description ?? ""}
              >
                {tx.description || "—"}
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px]">
                {tx.tracking_number && (
                  <Link
                    to={`/shipments/${tx.tracking_number}`}
                    className="font-mono text-primary hover:underline"
                  >
                    {tx.tracking_number}
                  </Link>
                )}
                {tx.settlement_reference && (
                  <Link
                    to={`/finance/settlements/${tx.settlement_reference}`}
                    className="font-mono text-violet-600 hover:underline"
                  >
                    {tx.settlement_reference}
                  </Link>
                )}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "direction",
        header: "Amount",
        cell: ({ row }) => {
          const tx = row.original;
          const isCredit = tx.direction === "credit";
          return (
            <div
              className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
                isCredit ? "text-emerald-700" : "text-rose-600"
              }`}
            >
              {isCredit ? (
                <ArrowDownLeft size={14} />
              ) : (
                <ArrowUpRight size={14} />
              )}
              <span>
                {isCredit ? "+" : "-"}
                {formatMoney(tx.amount, tx.currency)}
              </span>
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
    ],
    [],
  );

  return (
    <DataTable
      columns={columns}
      data={transactions}
      loading={loading}
      getRowId={(row) => String(row.id)}
      emptyState={
        <div className="p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <ReceiptText size={22} />
          </div>
          <p className="text-sm font-semibold text-foreground">
            No financial transactions yet
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Ledger credits and courier charge debits will appear here
            automatically.
          </p>
        </div>
      }
    />
  );
}
