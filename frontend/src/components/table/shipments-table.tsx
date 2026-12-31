import { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import {
  CheckCircle2,
  Eye,
  Package,
  Printer,
  Trash2,
  Truck,
  XCircle,
} from "lucide-react";

import { printAwbLabel } from "@/components/shipments/awb/awb-template";
import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { DataTable } from "@/components/table/data-table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import type { Shipment } from "@/types/shipment";

interface ShipmentsTableProps {
  shipments: Shipment[];
  loading: boolean;
  busyId: number | null;
  onBook: (shipment: Shipment) => void;
  onRequestCancel: (shipment: Shipment) => void;
  onRequestDelete: (shipment: Shipment) => void;
  onBulkPickup: (selected: Shipment[], clearSelection: () => void) => void;
  onBulkBook: (selected: Shipment[], clearSelection: () => void) => void;
  onBulkCancel: (selected: Shipment[], clearSelection: () => void) => void;
}

export function ShipmentsTable({
  shipments,
  loading,
  busyId,
  onBook,
  onRequestCancel,
  onRequestDelete,
  onBulkPickup,
  onBulkBook,
  onBulkCancel,
}: ShipmentsTableProps) {
  const navigate = useNavigate();

  const columns = useMemo<ColumnDef<Shipment>[]>(
    () => [
      {
        id: "select",
        header: ({ table }) => (
          <Checkbox
            checked={table.getIsAllPageRowsSelected()}
            onCheckedChange={(value) =>
              table.toggleAllPageRowsSelected(Boolean(value))
            }
            aria-label="Select all"
          />
        ),
        cell: ({ row }) => (
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(value) => row.toggleSelected(Boolean(value))}
            aria-label={`Select ${row.original.tracking_number}`}
          />
        ),
      },
      {
        accessorKey: "tracking_number",
        header: "Tracking / Ref",
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div>
              <Link
                to={`/shipments/${s.tracking_number}`}
                className="font-semibold text-primary hover:underline"
              >
                {s.tracking_number}
              </Link>
              {s.order_reference && (
                <div className="text-xs text-muted-foreground">
                  Ref: {s.order_reference}
                </div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "receiver_name",
        header: "Receiver",
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div>
              <div className="font-medium text-foreground">
                {s.receiver_name}
              </div>
              <div className="text-xs text-muted-foreground">
                {s.receiver_phone}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "delivery_city",
        header: "Destination",
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div>
              <div className="font-medium text-foreground">
                {s.delivery_city}
              </div>
              <div className="max-w-44 truncate text-xs text-muted-foreground">
                {s.delivery_address}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "weight",
        header: "Parcel",
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="text-xs">
              <div>{s.weight} kg</div>
              <div className="text-muted-foreground">{s.quantity} pc(s)</div>
            </div>
          );
        },
      },
      {
        accessorKey: "cod_amount",
        header: "COD / Charges",
        cell: ({ row }) => {
          const s = row.original;
          return (
            <div className="text-xs">
              <div className="font-semibold text-foreground">
                {s.payment_type === "cod"
                  ? `COD: PKR ${s.cod_amount.toFixed(0)}`
                  : "Prepaid"}
              </div>
              <div className="text-muted-foreground">
                Fee: PKR {s.total_charges.toFixed(0)}
              </div>
            </div>
          );
        },
      },
      {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => <ShipmentStatusBadge status={row.original.status} />,
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const s = row.original;
          const canCancel =
            s.status === "pending" ||
            s.status === "booked" ||
            s.status === "pickup_requested";
          const canDelete = s.status === "pending" || s.status === "cancelled";

          return (
            <div className="flex items-center justify-end gap-1">
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => navigate(`/shipments/${s.tracking_number}`)}
                title="View Details"
                className="rounded-md"
              >
                <Eye size={15} />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => printAwbLabel(s)}
                title="Print AWB PDF"
                className="rounded-md"
              >
                <Printer size={15} />
              </Button>
              {s.status === "pending" && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busyId === s.id}
                  onClick={() => onBook(s)}
                  title="Confirm & Book"
                  className="rounded-md text-blue-600 hover:text-blue-700"
                >
                  <CheckCircle2 size={15} />
                </Button>
              )}
              {canCancel && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busyId === s.id}
                  onClick={() => onRequestCancel(s)}
                  title="Cancel Shipment"
                  className="rounded-md text-amber-600 hover:text-amber-700"
                >
                  <XCircle size={15} />
                </Button>
              )}
              {canDelete && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={busyId === s.id}
                  onClick={() => onRequestDelete(s)}
                  title="Delete Shipment"
                  className="rounded-md text-destructive hover:text-destructive"
                >
                  <Trash2 size={15} />
                </Button>
              )}
            </div>
          );
        },
      },
    ],
    [busyId, navigate, onBook, onRequestCancel, onRequestDelete],
  );

  return (
    <DataTable
      columns={columns}
      data={shipments}
      loading={loading}
      enableRowSelection
      getRowId={(row) => String(row.id)}
      renderBulkActions={(selectedRows, clearSelection) => {
        const pickupEligible = selectedRows.filter(
          (s) => s.status === "pending" || s.status === "booked",
        );
        const bookEligible = selectedRows.filter((s) => s.status === "pending");
        const cancelEligible = selectedRows.filter(
          (s) =>
            s.status === "pending" ||
            s.status === "booked" ||
            s.status === "pickup_requested",
        );

        return (
          <>
            {pickupEligible.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => onBulkPickup(pickupEligible, clearSelection)}
                className="h-8 rounded-md px-3 text-xs"
              >
                <Truck size={14} />
                <span>Request Pickup ({pickupEligible.length})</span>
              </Button>
            )}
            {bookEligible.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onBulkBook(bookEligible, clearSelection)}
                className="h-8 rounded-md px-3 text-xs"
              >
                <CheckCircle2 size={14} />
                <span>Book ({bookEligible.length})</span>
              </Button>
            )}
            {cancelEligible.length > 0 && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onBulkCancel(cancelEligible, clearSelection)}
                className="h-8 rounded-md px-3 text-xs text-amber-700 hover:text-amber-800"
              >
                <XCircle size={14} />
                <span>Cancel ({cancelEligible.length})</span>
              </Button>
            )}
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
        );
      }}
      emptyState={
        <div className="p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <Package size={22} />
          </div>
          <p className="text-sm font-semibold text-foreground">
            No shipments found
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Create a single shipment or upload a CSV file in bulk to get
            started.
          </p>
        </div>
      }
    />
  );
}
