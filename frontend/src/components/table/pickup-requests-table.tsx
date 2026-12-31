import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, XCircle } from "lucide-react";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { DataTable } from "@/components/table/data-table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { PickupRequest } from "@/types/shipment";

interface PickupRequestsTableProps {
  pickups: PickupRequest[];
  loading: boolean;
  onView: (pickup: PickupRequest) => void;
  onRequestCancel: (pickup: PickupRequest) => void;
  onBulkCancel: (selected: PickupRequest[], clearSelection: () => void) => void;
}

export function PickupRequestsTable({
  pickups,
  loading,
  onView,
  onRequestCancel,
  onBulkCancel,
}: PickupRequestsTableProps) {
  const columns = useMemo<ColumnDef<PickupRequest>[]>(
    () => [
      {
        id: "select",
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(value) =>
              table.toggleAllPageRowsSelected(Boolean(value))
            }
            aria-label="Select all pickups"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(Boolean(value))}
            aria-label={`Select ${row.original.pickup_reference}`}
          />
        ),
      },
      {
        accessorKey: "pickup_reference",
        header: "Reference",
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div>
              <div className="font-semibold">{p.pickup_reference}</div>
              {p.tracking_numbers && p.tracking_numbers.length > 0 && (
                <div
                  title={p.tracking_numbers.join(", ")}
                  className="max-w-56 truncate text-xs text-muted-foreground"
                >
                  {p.tracking_numbers.join(", ")}
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "requested_date",
        header: "Date & Time",
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="text-xs">
              <div className="font-medium">{p.requested_date}</div>
              <div className="text-muted-foreground">
                {p.preferred_time || "Any time"}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "pickup_city",
        header: "Address",
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="text-xs">
              <div>{p.pickup_city}</div>
              <div className="max-w-52 truncate text-muted-foreground">
                {p.pickup_address}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "total_parcels",
        header: "Parcels",
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.total_parcels} parcel(s)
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
        id: "actions",
        header: () => <div className="text-right">Action</div>,
        cell: ({ row }) => {
          const p = row.original;
          return (
            <div className="flex items-center justify-end gap-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => onView(p)}
                title="View Pickup Details"
                className="rounded-md"
              >
                <Eye size={15} />
              </Button>
              {p.status === "pending" && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => onRequestCancel(p)}
                  title="Cancel Pickup Request"
                  className="rounded-md text-amber-700 hover:text-amber-800"
                >
                  <XCircle size={15} />
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [onRequestCancel, onView],
  );

  return (
    <DataTable
      columns={columns}
      data={pickups}
      loading={loading}
      enableRowSelection={(row) => row.original.status === "pending"}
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
          No pickup requests created yet.
        </div>
      }
    />
  );
}
