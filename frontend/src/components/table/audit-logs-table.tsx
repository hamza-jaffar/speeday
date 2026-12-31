import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Eye, History } from "lucide-react";

import { DataTable } from "@/components/table/data-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { AuditLog } from "@/types/audit";

interface AuditLogsTableProps {
  logs: AuditLog[];
  loading: boolean;
  onView: (log: AuditLog) => void;
}

const MODULE_STYLES: Record<string, string> = {
  auth: "bg-indigo-50 text-indigo-700 border-indigo-200",
  profile: "bg-cyan-50 text-cyan-700 border-cyan-200",
  shipment: "bg-blue-50 text-blue-700 border-blue-200",
  pickup: "bg-purple-50 text-purple-700 border-purple-200",
  return: "bg-orange-50 text-orange-700 border-orange-200",
  bulk_upload: "bg-emerald-50 text-emerald-700 border-emerald-200",
  finance: "bg-violet-50 text-violet-700 border-violet-200",
};

export function AuditLogsTable({ logs, loading, onView }: AuditLogsTableProps) {
  const columns = useMemo<ColumnDef<AuditLog>[]>(
    () => [
      {
        accessorKey: "created_at",
        header: "Timestamp",
        cell: ({ row }) => (
          <span className="text-xs text-muted-foreground">
            {new Date(row.original.created_at).toLocaleString()}
          </span>
        ),
      },
      {
        accessorKey: "module",
        header: "Module",
        cell: ({ row }) => {
          const mod = row.original.module;
          const style =
            MODULE_STYLES[mod] ?? "bg-muted text-muted-foreground border-border";
          return (
            <Badge
              variant="outline"
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium capitalize ${style}`}
            >
              {mod.replace(/_/g, " ")}
            </Badge>
          );
        },
      },
      {
        accessorKey: "action",
        header: "Action",
        cell: ({ row }) => (
          <span className="text-xs font-medium text-foreground capitalize">
            {row.original.action.replace(/_/g, " ")}
          </span>
        ),
      },
      {
        accessorKey: "description",
        header: "Description",
        cell: ({ row }) => (
          <div
            title={row.original.description ?? ""}
            className="max-w-72 truncate text-xs text-muted-foreground"
          >
            {row.original.description || "—"}
          </div>
        ),
      },
      {
        accessorKey: "user_name",
        header: "User",
        cell: ({ row }) => {
          const l = row.original;
          return (
            <div className="text-xs">
              <div className="font-medium text-foreground">
                {l.user_name || "System"}
              </div>
              {l.user_email && (
                <div className="text-muted-foreground">{l.user_email}</div>
              )}
            </div>
          );
        },
      },
      {
        accessorKey: "ip_address",
        header: "IP / Method",
        cell: ({ row }) => {
          const l = row.original;
          return (
            <div className="text-xs">
              <div>{l.ip_address || "—"}</div>
              <div className="text-muted-foreground">
                {l.request_method || ""}
              </div>
            </div>
          );
        },
      },
      {
        id: "actions",
        header: () => <div className="text-right">Details</div>,
        cell: ({ row }) => (
          <div className="text-right">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onView(row.original)}
              title="View Full Audit Details"
              className="rounded-md"
            >
              <Eye size={15} />
            </Button>
          </div>
        ),
      },
    ],
    [onView],
  );

  return (
    <DataTable
      columns={columns}
      data={logs}
      loading={loading}
      getRowId={(row) => String(row.id)}
      emptyState={
        <div className="p-10 text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <History size={22} />
          </div>
          <p className="text-sm font-semibold text-foreground">
            No audit logs found
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Actions performed across your portal will be logged here
            automatically.
          </p>
        </div>
      }
    />
  );
}
