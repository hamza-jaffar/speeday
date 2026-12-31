import { useMemo } from "react";
import { Link } from "react-router-dom";
import type { ColumnDef } from "@tanstack/react-table";
import { CheckCircle2 } from "lucide-react";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { DataTable } from "@/components/table/data-table";
import type { BulkUploadRow } from "@/types/shipment";

export function BulkUploadRowsTable({ rows }: { rows: BulkUploadRow[] }) {
  const columns = useMemo<ColumnDef<BulkUploadRow>[]>(
    () => [
      {
        accessorKey: "row_number",
        header: "Row",
        cell: ({ row }) => (
          <span className="font-medium">#{row.original.row_number}</span>
        ),
      },
      {
        id: "receiver",
        header: "Receiver",
        cell: ({ row }) => {
          const data = row.original.row_data;
          return (
            <div>
              <div className="font-medium">
                {String(data.receiver_name ?? "—")}
              </div>
              <div className="text-xs text-muted-foreground">
                {String(data.receiver_phone ?? "")}
              </div>
            </div>
          );
        },
      },
      {
        id: "delivery_city",
        header: "City",
        cell: ({ row }) => String(row.original.row_data.delivery_city ?? "—"),
      },
      {
        id: "weight_cod",
        header: "Weight / COD",
        cell: ({ row }) => {
          const data = row.original.row_data;
          return (
            <div className="text-xs">
              <div>{String(data.weight ?? "—")} kg</div>
              <div className="text-muted-foreground">
                {String(data.payment_type ?? "cod").toUpperCase()}{" "}
                {data.payment_type === "cod"
                  ? `PKR ${data.cod_amount ?? 0}`
                  : ""}
              </div>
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
        id: "details",
        header: "Details / Shipment",
        cell: ({ row }) => {
          const r = row.original;
          if (r.shipment_id) {
            const target = r.tracking_number ?? String(r.shipment_id);
            return (
              <Link
                to={`/shipments/${target}`}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <CheckCircle2 size={14} />
                <span>{r.tracking_number ?? `View Shipment #${r.shipment_id}`}</span>
              </Link>
            );
          }
          if (r.error_message) {
            return (
              <span className="text-xs text-destructive">
                {r.error_message}
              </span>
            );
          }
          return (
            <span className="text-xs text-muted-foreground">
              Ready to process
            </span>
          );
        },
      },
    ],
    [],
  );

  return (
    <DataTable
      columns={columns}
      data={rows}
      getRowId={(row) => String(row.id)}
    />
  );
}
