import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, Wallet, XCircle } from "lucide-react";
import { Link } from "react-router-dom";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { DataTable } from "@/components/table/data-table";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/services/finance.service";
import type { Settlement } from "@/types/finance";

interface SettlementsTableProps {
  settlements: Settlement[];
  loading: boolean;
  busyId: number | null;
  onRequestCancel?: (settlement: Settlement) => void;
}

export function SettlementsTable({
  settlements,
  loading,
  busyId,
  onRequestCancel,
}: SettlementsTableProps) {
  const columns = useMemo<ColumnDef<Settlement>[]>(
    () => [
      {
        accessorKey: "settlement_reference",
        header: "Settlement Ref",
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div>
              <Link
                to={`/finance/settlements/${s.settlement_reference}`}
                className="font-mono text-xs font-semibold text-primary hover:underline"
              >
                {s.settlement_reference}
              </Link>
              {s.period_start && s.period_end && (
                <div className="text-[11px] text-muted-foreground">
                  {s.period_start} → {s.period_end}
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: "bank",
        header: "Bank Account",
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="text-xs">
              <div className="font-medium text-foreground">
                {s.bank_name || "—"}
              </div>
              <div className="font-mono text-muted-foreground">
                {s.account_number_masked || "—"}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "total_shipments",
        header: "Txns / Shipments",
        cell: ({ row }) => {
          const s = row.original;
          return (
            <span className="text-xs font-medium tabular-nums">
              {s.transaction_count ?? s.total_shipments} txn
              <span className="text-muted-foreground">
                {" "}
                ({s.total_shipments})
              </span>
            </span>
          );
        },
      },
      {
        accessorKey: "gross_cod_amount",
        header: "Gross COD",
        cell: ({ row }) => (
          <span className="text-xs tabular-nums text-muted-foreground">
            {formatMoney(row.original.gross_cod_amount, row.original.currency)}
          </span>
        ),
      },
      {
        id: "deductions",
        header: "Charges / Adj",
        cell: ({ row }) => {
          const s = row.original;
          const totalDeductions = s.shipping_charges + s.other_charges;
          return (
            <div className="text-xs tabular-nums">
              <div className="text-rose-600">
                -{formatMoney(totalDeductions, s.currency)}
              </div>
              {s.adjustments !== 0 && (
                <div className="text-[11px] text-muted-foreground">
                  Adj: {s.adjustments >= 0 ? "+" : ""}
                  {formatMoney(s.adjustments, s.currency)}
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "net_payable_amount",
        header: "Net Payable",
        cell: ({ row }) => (
          <span className="text-xs font-semibold tabular-nums text-foreground">
            {formatMoney(
              row.original.net_payable_amount,
              row.original.currency,
            )}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => (
          <ShipmentStatusBadge status={row.original.status} />
        ),
      },
      {
        accessorKey: "requested_at",
        header: "Requested / Paid",
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="text-xs text-muted-foreground">
              <div>
                {new Date(s.requested_at ?? s.created_at).toLocaleDateString()}
              </div>
              {s.paid_at && (
                <div className="text-[11px] text-emerald-700">
                  Paid: {new Date(s.paid_at).toLocaleDateString()}
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              <Button
                variant="ghost"
                size="sm"
                title="View Details"
                className="rounded-md"
                render={
                  <Link to={`/finance/settlements/${s.settlement_reference}`} />
                }
              >
                <Eye size={15} />
              </Button>
              {onRequestCancel && s.status === "pending" && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busyId === s.id}
                  onClick={() => onRequestCancel(s)}
                  title="Cancel Settlement"
                  className="rounded-md text-amber-600 hover:text-amber-700"
                >
                  <XCircle size={15} />
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [busyId, onRequestCancel],
  );

  return (
    <DataTable
      columns={columns}
      data={settlements}
      loading={loading}
      getRowId={(row) => String(row.id)}
      emptyState={
        <div className="p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <Wallet size={22} />
          </div>
          <p className="text-sm font-semibold text-foreground">
            No settlements yet
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Request a payout once you have available balance from collected COD
            shipments.
          </p>
        </div>
      }
    />
  );
}
