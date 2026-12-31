import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Banknote } from "lucide-react";
import { Link } from "react-router-dom";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { DataTable } from "@/components/table/data-table";
import { formatMoney } from "@/services/finance.service";
import type { CodCollection } from "@/types/finance";

interface CodCollectionsTableProps {
  collections: CodCollection[];
  loading: boolean;
}

export function CodCollectionsTable({
  collections,
  loading,
}: CodCollectionsTableProps) {
  const columns = useMemo<ColumnDef<CodCollection>[]>(
    () => [
      {
        accessorKey: "tracking_number",
        header: "Shipment / Ref",
        cell: ({ row }) => {
          const c = row.original;
          return (
            <div>
              {c.tracking_number ? (
                <Link
                  to={`/shipments/${c.tracking_number}`}
                  className="font-mono text-xs font-semibold text-primary hover:underline"
                >
                  {c.tracking_number}
                </Link>
              ) : (
                <span className="text-xs text-muted-foreground">
                  #{c.shipment_id}
                </span>
              )}
              {c.order_reference && (
                <div className="text-[11px] text-muted-foreground">
                  Ref: {c.order_reference}
                </div>
              )}
            </div>
          );
        },
      },
      {
        id: "receiver",
        header: "Receiver / City",
        cell: ({ row }) => {
          const c = row.original;
          return (
            <div className="text-xs">
              <div className="font-medium text-foreground">
                {c.receiver_name || "—"}
              </div>
              <div className="text-muted-foreground">
                {c.delivery_city || "—"}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "expected_amount",
        header: "Expected COD",
        cell: ({ row }) => (
          <span className="text-xs font-medium tabular-nums text-foreground">
            {formatMoney(row.original.expected_amount, row.original.currency)}
          </span>
        ),
      },
      {
        accessorKey: "collected_amount",
        header: "Collected COD",
        cell: ({ row }) => (
          <span className="text-xs font-semibold tabular-nums text-emerald-700">
            {formatMoney(row.original.collected_amount, row.original.currency)}
          </span>
        ),
      },
      {
        accessorKey: "status",
        header: "COD Status",
        cell: ({ row }) => (
          <ShipmentStatusBadge status={row.original.status} />
        ),
      },
      {
        accessorKey: "shipment_status",
        header: "Shipment",
        cell: ({ row }) =>
          row.original.shipment_status ? (
            <ShipmentStatusBadge status={row.original.shipment_status} />
          ) : (
            <span className="text-xs text-muted-foreground">—</span>
          ),
      },
      {
        accessorKey: "collected_at",
        header: "Collected At",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.collected_at
              ? new Date(row.original.collected_at).toLocaleString()
              : "—"}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <DataTable
      columns={columns}
      data={collections}
      loading={loading}
      getRowId={(row) => String(row.id)}
      emptyState={
        <div className="p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <Banknote size={22} />
          </div>
          <p className="text-sm font-semibold text-foreground">
            No COD collections found
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Click &ldquo;Sync COD Shipments&rdquo; to pull your COD shipments
            into collection tracking.
          </p>
        </div>
      }
    />
  );
}
