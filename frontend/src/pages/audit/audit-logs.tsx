import { useEffect, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { Search, X } from "lucide-react";

import { AuditLogsTable } from "@/components/table/audit-logs-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { extractApiError } from "@/lib/axios";
import { auditService } from "@/services/audit.service";
import type { AuditLog, AuditLogListResponse } from "@/types/audit";

function formatFieldLabel(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatAuditValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) {
    return value.length === 0 ? "—" : value.map(formatAuditValue).join(", ");
  }
  if (typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length === 0) return "—";
    return entries
      .map(([k, v]) => `${formatFieldLabel(k)}: ${formatAuditValue(v)}`)
      .join(", ");
  }
  return String(value);
}

function AuditValuesView({
  oldValues,
  newValues,
}: {
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
}) {
  if (!oldValues && !newValues) return null;

  // Comparison table when both old and new values exist
  if (oldValues && newValues) {
    const keys = Array.from(
      new Set([...Object.keys(oldValues), ...Object.keys(newValues)]),
    );

    const rows = keys.map((key) => {
      const before = formatAuditValue(oldValues[key]);
      const after = formatAuditValue(newValues[key]);
      return { key, before, after, changed: before !== after };
    });

    const changedRows = rows.filter((r) => r.changed);
    const orderedRows = [
      ...changedRows,
      ...rows.filter((r) => !r.changed),
    ];

    return (
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="text-xs font-semibold uppercase text-muted-foreground">
            Changes
          </div>
          <Badge
            variant="outline"
            className="rounded-md bg-muted/40 px-2 py-0.5 text-[11px] font-medium"
          >
            {changedRows.length} field(s) changed
          </Badge>
        </div>

        <div className="overflow-hidden rounded-xl border border-border">
          <div className="max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-border bg-muted/70 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground backdrop-blur-sm">
                <tr>
                  <th className="px-3 py-2">Field</th>
                  <th className="px-3 py-2">Previous</th>
                  <th className="px-3 py-2">New</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orderedRows.map((row) => (
                  <tr
                    key={row.key}
                    className={
                      row.changed ? "bg-amber-50/60" : "bg-background"
                    }
                  >
                    <td className="px-3 py-2 font-medium text-foreground">
                      <div className="flex items-center gap-1.5">
                        <span>{formatFieldLabel(row.key)}</span>
                        {row.changed && (
                          <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
                        )}
                      </div>
                    </td>
                    <td
                      className={`max-w-44 break-words px-3 py-2 ${
                        row.changed
                          ? "text-destructive/90 line-through"
                          : "text-muted-foreground"
                      }`}
                    >
                      {row.before}
                    </td>
                    <td
                      className={`max-w-44 break-words px-3 py-2 ${
                        row.changed
                          ? "font-medium text-emerald-700"
                          : "text-foreground"
                      }`}
                    >
                      {row.after}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Key-value snapshot grid for create / delete / single-sided actions
  const snapshot = newValues ?? oldValues ?? {};
  const isDeleted = Boolean(oldValues && !newValues);
  const entries = Object.entries(snapshot);

  return (
    <div className="space-y-2">
      <div className="text-xs font-semibold uppercase text-muted-foreground">
        {isDeleted ? "Deleted Record Details" : "Recorded Details"}
      </div>
      <div className="grid max-h-72 gap-2 overflow-y-auto rounded-xl border border-border bg-muted/20 p-3 sm:grid-cols-2">
        {entries.map(([key, value]) => (
          <div
            key={key}
            className="rounded-lg border border-border/60 bg-card px-3 py-2"
          >
            <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              {formatFieldLabel(key)}
            </div>
            <div className="mt-0.5 break-words text-xs font-medium text-foreground">
              {formatAuditValue(value)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function AuditLogsPage() {
  const [data, setData] = useState<AuditLogListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [moduleFilter, setModuleFilter] = useState("all");
  const [actionFilter, setActionFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const [selectedLog, setSelectedLog] = useState<AuditLog | null>(null);

  useEffect(() => {
    let active = true;
    auditService
      .list({
        page,
        per_page: 20,
        module: moduleFilter === "all" ? undefined : moduleFilter,
        action: actionFilter === "all" ? undefined : actionFilter,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        search: search.trim() || undefined,
      })
      .then((res) => {
        if (!active) return;
        setData(res);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiError(err, "Failed to load audit logs.").message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, moduleFilter, actionFilter, dateFrom, dateTo, search]);

  const logs = data?.logs ?? [];
  const pagination = data?.pagination;
  const modules = data?.filters.modules ?? [];
  const actions = data?.filters.actions ?? [];

  const clearFilters = () => {
    setSearch("");
    setModuleFilter("all");
    setActionFilter("all");
    setDateFrom("");
    setDateTo("");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-foreground sm:text-3xl">
            Audit Logs
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Complete activity trail of every action performed across your
            merchant portal.
          </p>
        </div>

        {(search ||
          moduleFilter !== "all" ||
          actionFilter !== "all" ||
          dateFrom ||
          dateTo) && (
          <Button
            type="button"
            variant="outline"
            onClick={clearFilters}
            className="h-9 rounded-md px-4"
          >
            Clear Filters
          </Button>
        )}
      </div>

      {/* Filters */}
      <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative sm:col-span-2 lg:col-span-1">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search description, user, IP..."
              className="h-10 rounded-md bg-background/40 pl-9 text-xs shadow-none"
            />
          </div>

          <Select
            value={moduleFilter}
            onValueChange={(val) => {
              setModuleFilter(val ?? "all");
              setPage(1);
            }}
          >
            <SelectTrigger className="h-10 text-xs">
              <SelectValue>
                {moduleFilter === "all"
                  ? "All Modules"
                  : moduleFilter.replace(/_/g, " ")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Modules</SelectItem>
              {modules.map((m) => (
                <SelectItem key={m} value={m}>
                  <span className="capitalize">{m.replace(/_/g, " ")}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={actionFilter}
            onValueChange={(val) => {
              setActionFilter(val ?? "all");
              setPage(1);
            }}
          >
            <SelectTrigger className="h-10 text-xs">
              <SelectValue>
                {actionFilter === "all"
                  ? "All Actions"
                  : actionFilter.replace(/_/g, " ")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Actions</SelectItem>
              {actions.map((a) => (
                <SelectItem key={a} value={a}>
                  <span className="capitalize">{a.replace(/_/g, " ")}</span>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <DatePicker
            value={dateFrom}
            onChange={(val) => {
              setDateFrom(val);
              setPage(1);
            }}
            placeholder="From date"
            className="h-10 text-xs"
          />

          <DatePicker
            value={dateTo}
            onChange={(val) => {
              setDateTo(val);
              setPage(1);
            }}
            placeholder="To date"
            className="h-10 text-xs"
          />
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Table */}
      <Card className="overflow-hidden rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="p-0">
          <AuditLogsTable
            logs={logs}
            loading={loading}
            onView={(log) => setSelectedLog(log)}
          />

          {pagination && pagination.total_pages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
              <span>
                Page {pagination.page} of {pagination.total_pages} (
                {pagination.total} log entries)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="rounded-md"
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page >= pagination.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                  className="rounded-md"
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Audit Detail Modal */}
      <DialogPrimitive.Root
        open={selectedLog !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedLog(null);
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-xl transition duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            {selectedLog && (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <DialogPrimitive.Title className="text-base font-semibold capitalize text-foreground">
                        {selectedLog.action.replace(/_/g, " ")}
                      </DialogPrimitive.Title>
                      <Badge
                        variant="outline"
                        className="rounded-md text-[11px] capitalize"
                      >
                        {selectedLog.module.replace(/_/g, " ")}
                      </Badge>
                    </div>
                    <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                      Log #{selectedLog.id} •{" "}
                      {new Date(selectedLog.created_at).toLocaleString()}
                    </DialogPrimitive.Description>
                  </div>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => setSelectedLog(null)}
                    className="rounded-md"
                    aria-label="Close"
                  >
                    <X size={16} />
                  </Button>
                </div>

                {selectedLog.description && (
                  <p className="text-sm text-foreground">
                    {selectedLog.description}
                  </p>
                )}

                <div className="grid gap-3 rounded-xl border border-border bg-muted/30 p-3 text-xs sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">User: </span>
                    <span className="font-medium">
                      {selectedLog.user_name || "System"}
                      {selectedLog.user_email
                        ? ` (${selectedLog.user_email})`
                        : ""}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Entity: </span>
                    <span className="font-medium">
                      {selectedLog.entity_type || "—"}
                      {selectedLog.entity_id
                        ? ` #${selectedLog.entity_id}`
                        : ""}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">IP Address: </span>
                    <span className="font-medium">
                      {selectedLog.ip_address || "—"}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Request: </span>
                    <span className="font-medium">
                      {selectedLog.request_method} {selectedLog.request_url}
                    </span>
                  </div>
                  {selectedLog.user_agent && (
                    <div className="sm:col-span-2">
                      <span className="text-muted-foreground">User Agent: </span>
                      <span className="break-all font-medium">
                        {selectedLog.user_agent}
                      </span>
                    </div>
                  )}
                </div>

                <AuditValuesView
                  oldValues={selectedLog.old_values}
                  newValues={selectedLog.new_values}
                />

                <div className="flex justify-end pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setSelectedLog(null)}
                    className="h-9 rounded-md px-4"
                  >
                    Close
                  </Button>
                </div>
              </div>
            )}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </div>
  );
}
