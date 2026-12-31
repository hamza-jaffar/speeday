import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Edit3, MapPin, Star, Trash2 } from "lucide-react";

import { DataTable } from "@/components/table/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { PickupAddress } from "@/types/profile";

interface PickupAddressesTableProps {
  addresses: PickupAddress[];
  loading: boolean;
  busyId: number | null;
  onEdit: (address: PickupAddress) => void;
  onSetDefault: (address: PickupAddress) => void;
  onDelete: (address: PickupAddress) => void;
}

export function PickupAddressesTable({
  addresses,
  loading,
  busyId,
  onEdit,
  onSetDefault,
  onDelete,
}: PickupAddressesTableProps) {
  const columns = useMemo<ColumnDef<PickupAddress>[]>(
    () => [
      {
        accessorKey: "label",
        header: "Label",
        cell: ({ row }) => {
          const a = row.original;
          return (
            <div className="flex items-center gap-2">
              <span className="font-semibold text-foreground">{a.label}</span>
              {a.is_default && (
                <Badge
                  variant="outline"
                  className="border-primary/30 bg-accent px-1.5 py-0 text-[10px] font-semibold text-accent-foreground"
                >
                  Default
                </Badge>
              )}
            </div>
          );
        },
      },
      {
        id: "sender",
        header: "Sender / Phone",
        cell: ({ row }) => {
          const a = row.original;
          return (
            <div className="text-xs">
              <div className="font-medium text-foreground">{a.sender_name}</div>
              <div className="text-muted-foreground">{a.sender_phone}</div>
            </div>
          );
        },
      },
      {
        id: "location",
        header: "City & Address",
        cell: ({ row }) => {
          const a = row.original;
          return (
            <div className="max-w-72 text-xs">
              <div className="font-medium text-foreground">{a.pickup_city}</div>
              <div
                className="truncate text-muted-foreground"
                title={a.pickup_address}
              >
                {a.pickup_address}
              </div>
            </div>
          );
        },
      },
      {
        id: "actions",
        header: () => <div className="text-right">Actions</div>,
        cell: ({ row }) => {
          const a = row.original;
          const isBusy = busyId === a.id;
          return (
            <div className="flex items-center justify-end gap-1">
              {!a.is_default && (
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
                  <span>Default</span>
                </Button>
              )}
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={isBusy}
                onClick={() => onEdit(a)}
                title="Edit Address"
                className="h-8 rounded-md"
              >
                <Edit3 size={14} />
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                disabled={isBusy}
                onClick={() => onDelete(a)}
                title="Delete Address"
                className="h-8 rounded-md text-destructive hover:text-destructive"
              >
                <Trash2 size={14} />
              </Button>
            </div>
          );
        },
      },
    ],
    [busyId, onDelete, onEdit, onSetDefault],
  );

  return (
    <DataTable
      columns={columns}
      data={addresses}
      loading={loading}
      getRowId={(row) => String(row.id)}
      emptyState={
        <div className="p-8 text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <MapPin size={20} />
          </div>
          <p className="text-sm font-semibold text-foreground">
            No saved pickup addresses
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Save your warehouse or branch addresses once and pick them from a
            single dropdown when creating shipments.
          </p>
        </div>
      }
    />
  );
}
