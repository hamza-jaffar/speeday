import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { DataTable } from "@/components/table/data-table";
import { Button } from "@/components/ui/button";
import type { BulkUpload } from "@/types/shipment";

interface BulkUploadsTableProps {
  uploads: BulkUpload[];
  loading: boolean;
  onInspect: (id: number) => void;
}

export function BulkUploadsTable({
  uploads,
  loading,
  onInspect,
}: BulkUploadsTableProps) {
  const columns = useMemo<ColumnDef<BulkUpload>[]>(
    () => [
      {
        accessorKey: "id",
        header: "Batch",
        cell: ({ row }) => (
          <span className="font-semibold">#{row.original.id}</span>
        ),
      },
      {
        accessorKey: "file_name",
        header: "File",
        cell: ({ row }) => {
          const u = row.original;
          return (
            <div className="max-w-64 sm:max-w-xs">
              <div className="truncate font-medium" title={u.file_name}>
                {u.file_name}
              </div>
              <div
                className="truncate text-xs text-muted-foreground"
                title={u.file_path}
              >
                {u.file_path}
              </div>
            </div>
          );
        },
      },
      {
        id: "rows",
        header: "Rows",
        cell: ({ row }) => {
          const u = row.original;
          return (
            <div className="text-xs">
              Total: {u.total_rows} •{" "}
              <span className="text-emerald-700">OK: {u.successful_rows}</span>{" "}
              •{" "}
              <span className="text-destructive">Err: {u.failed_rows}</span>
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
        accessorKey: "created_at",
        header: "Uploaded At",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {new Date(row.original.created_at).toLocaleString()}
          </span>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Action</div>,
        cell: ({ row }) => (
          <div className="text-right">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onInspect(row.original.id)}
              className="rounded-md"
            >
              Inspect
            </Button>
          </div>
        ),
      },
    ],
    [onInspect],
  );

  return (
    <DataTable
      columns={columns}
      data={uploads}
      loading={loading}
      getRowId={(row) => String(row.id)}
      emptyState={
        <div className="p-8 text-center text-sm text-muted-foreground">
          No bulk uploads yet.
        </div>
      }
    />
  );
}
