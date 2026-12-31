import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { XCircle } from "lucide-react";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { DataTable } from "@/components/table/data-table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { ShipmentReturn } from "@/types/shipment";

interface ShipmentReturnsTableProps {
  returns: ShipmentReturn[];
  loading: boolean;
  onRequestCancel: (ret: ShipmentReturn) => void;
  onBulkCancel: (
    selected: ShipmentReturn[],
    clearSelection: () => void,
  ) => void;
}

export function ShipmentReturnsTable({
  returns,
  loading,
  onRequestCancel,
  onBulkCancel,
}: ShipmentReturnsTableProps) {
  const columns = useMemo<ColumnDef<ShipmentReturn>[]>(
    () => [
      {
        id: "select",
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(value) =>
              table.toggleAllPageRowsSelected(Boolean(value))
            }
            aria-label="Select all returns"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(Boolean(value))}
            aria-label={`Select ${row.original.return_reference}`}
          />
        ),
      },
      {
        accessorKey: "return_reference",
        header: "Return Ref",
        cell: ({ row }) => (
          <span className="font-semibold">{row.original.return_reference}</span>
        ),
      },
      {
        accessorKey: "tracking_number",
        header: "Shipment",
        cell: ({ row }) => {
          const r = row.original;
          return (
            <div className="text-xs">
              <div className="font-medium">{r.tracking_number}</div>
              <div className="text-muted-foreground">
                {r.receiver_name} • {r.delivery_city}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "return_type",
        header: "Type",
        cell: ({ row }) => (
          <span className="text-xs uppercase">
            {row.original.return_type.replace("_", " ")}
          </span>
        ),
      },
      {
        accessorKey: "reason",
        header: "Reason",
        cell: ({ row }) => (
          <div className="max-w-60 truncate text-xs text-muted-foreground">
            {row.original.reason}
          </div>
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
        id: "actions",
        header: () => <div className="text-right">Action</div>,
        cell: ({ row }) => {
          const r = row.original;
          return (
            <div className="text-right">
              {r.status === "requested" && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => onRequestCancel(r)}
                  className="rounded-md text-amber-700 hover:text-amber-800"
                >
                  <XCircle size={15} />
                  <span>Cancel</span>
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [onRequestCancel],
  );

  return (
    <DataTable
      columns={columns}
      data={returns}
      loading={loading}
      enableRowSelection={(row) => row.original.status === "requested"}
      getRowId={(row) => String(row.id)}
      renderBulkActions={(selectedRows, clearSelection) => (
        <>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => onBulkCancel(selectedRows, clearSelection)}
            className="h-8 rounded-md px-3 text-xs text-amber-700 hover:text-amber-800"
          >
            <XCircle size={14} />
            <span>Cancel Selected ({selectedRows.length})</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={clearSelection}
            className="h-8 rounded-md px-2.5 text-xs"
          >
            Clear
          </Button>
        </>
      )}
      emptyState={
        <div className="p-8 text-center text-sm text-muted-foreground">
          No return requests submitted yet.
        </div>
      }
    />
  );
}
