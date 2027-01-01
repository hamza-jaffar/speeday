import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Banknote, Eye } from "lucide-react";
import { Link } from "react-router-dom";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { DataTable } from "@/components/table/data-table";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/services/finance.service";
import type { CodCollection } from "@/types/finance";

interface CodCollectionsTableProps {
  collections: CodCollection[];
  loading: boolean;
  onViewDetails?: (collection: CodCollection) => void;
}

export function CodCollectionsTable({
  collections,
  loading,
  onViewDetails,
}: CodCollectionsTableProps) {
  const columns = useMemo<ColumnDef<CodCollection>[]>(
    () => [
      {
        accessorKey: "tracking_number",
        header: "Tracking / Order Ref",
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
        accessorKey: "expected_amount",
        header: "COD Amount",
        cell: ({ row }) => (
          <span className="text-xs font-medium tabular-nums text-foreground">
            {formatMoney(row.original.expected_amount, row.original.currency)}
          </span>
        ),
      },
      {
        accessorKey: "collected_amount",
        header: "Collected",
        cell: ({ row }) => (
          <span className="text-xs font-semibold tabular-nums text-emerald-700">
            {formatMoney(row.original.collected_amount, row.original.currency)}
          </span>
        ),
      },
      {
        accessorKey: "remaining_amount",
        header: "Remaining",
        cell: ({ row }) => {
          const c = row.original;
          const remaining = c.remaining_amount ?? Math.max(0, c.expected_amount - c.collected_amount);
          return (
            <span
              className={`text-xs font-medium tabular-nums ${
                remaining > 0 ? "text-amber-700" : "text-muted-foreground"
              }`}
            >
              {remaining > 0 ? formatMoney(remaining, c.currency) : "—"}
            </span>
          );
        },
      },
      {
        accessorKey: "status",
        header: "COD Status",
        cell: ({ row }) => (
          <ShipmentStatusBadge status={row.original.status} />
        ),
      },
      {
        accessorKey: "courier_reference",
        header: "Courier Ref",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {row.original.courier_reference || "—"}
          </span>
        ),
      },
      {
        accessorKey: "shipment_delivered_at",
        header: "Delivered Date",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.shipment_delivered_at
              ? new Date(row.original.shipment_delivered_at).toLocaleDateString()
              : "—"}
          </span>
        ),
      },
      {
        accessorKey: "collected_at",
        header: "Collection Date",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {row.original.collected_at
              ? new Date(row.original.collected_at).toLocaleDateString()
              : "—"}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const c = row.original;
          return (
            <div className="flex items-center justify-end">
              {onViewDetails && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  title="View Details"
                  onClick={() => onViewDetails(c)}
                  className="rounded-md"
                >
                  <Eye size={15} />
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [onViewDetails],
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
            Click &ldquo;Sync COD Shipments&rdquo; to initialize pending COD
            records for your shipments.
          </p>
        </div>
      }
    />
  );
}
