import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Download,
  FileText,
  LoaderCircle,
  RefreshCw,
  Search,
  Wallet,
} from "lucide-react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { extractApiError } from "@/lib/axios";
import { exportRowsToXlsx } from "@/lib/excel";
import { creditLedgerService } from "@/services/credit-ledger.service";
import type {
  CreditInvoice,
  CreditLedgerEntry,
  CreditLedgerSummary,
  PaginationMeta,
} from "@/types/credit-ledger";

function fmtMoney(amount: number, currency = "PKR"): string {
  return `${currency} ${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function CreditLedgerPage() {
  const [tab, setTab] = useState<"ledger" | "invoices">("ledger");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [summary, setSummary] = useState<CreditLedgerSummary | null>(null);
  const [entries, setEntries] = useState<CreditLedgerEntry[]>([]);
  const [invoices, setInvoices] = useState<CreditInvoice[]>([]);
  const [pagination, setPagination] = useState<PaginationMeta>({
    page: 1,
    per_page: 20,
    total: 0,
    total_pages: 1,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      if (tab === "ledger") {
        const res = await creditLedgerService.listEntries({
          page,
          per_page: 20,
          search: search || undefined,
        });
        setEntries(res.entries);
        setSummary(res.summary);
        setPagination(res.pagination);
      } else {
        const res = await creditLedgerService.listInvoices({
          page,
          per_page: 15,
          search: search || undefined,
        });
        setInvoices(res.invoices);
        setPagination(res.pagination);
      }
    } catch (err) {
      setError(extractApiError(err, "Failed to load credit ledger.").message);
    } finally {
      setLoading(false);
    }
  }, [tab, page, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const exportCsv = () => {
    if (tab !== "ledger" || entries.length === 0) return;
    const header = [
      "Date",
      "Reference",
      "Type",
      "Description",
      "CN/Invoice",
      "Charges Added",
      "Payment Received",
      "Running Balance",
    ];
    const rows = entries.map((e) => [
      e.entry_date,
      e.entry_reference,
      e.entry_type,
      `"${e.description.replace(/"/g, '""')}"`,
      e.tracking_number ?? e.invoice_number ?? "",
      e.direction === "debit" ? e.amount.toFixed(2) : "0.00",
      e.direction === "credit" ? e.amount.toFixed(2) : "0.00",
      (e.running_balance ?? 0).toFixed(2),
    ]);
    const csv = [header.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `credit-ledger-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportXlsx = () => {
    if (tab === "ledger" && entries.length > 0) {
      exportRowsToXlsx(
        entries.map((e) => ({
          Date: e.entry_date,
          Reference: e.entry_reference,
          Type: e.entry_type,
          Description: e.description,
          "CN / Invoice": e.tracking_number ?? e.invoice_number ?? "",
          "Charges Added": e.direction === "debit" ? e.amount : 0,
          "Payment / Credit": e.direction === "credit" ? e.amount : 0,
          "Running Balance": e.running_balance ?? 0,
        })),
        "Credit Ledger",
        `credit-ledger-page-${page}.xlsx`,
      );
    } else if (tab === "invoices" && invoices.length > 0) {
      exportRowsToXlsx(
        invoices.map((inv) => ({
          "Invoice #": inv.invoice_number,
          "Period Start": inv.period_start,
          "Period End": inv.period_end,
          "Due Date": inv.due_date,
          Shipments: inv.total_shipments,
          Total: inv.total_amount,
          Paid: inv.amount_paid,
          Outstanding: inv.outstanding_amount,
          Status: inv.status,
        })),
        "Credit Invoices",
        `credit-invoices-page-${page}.xlsx`,
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="Credit Ledger & Invoices"
          description="Courier charges owed by your merchant account. Kept strictly separate from COD collections and settlements."
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={exportXlsx}
            disabled={
              tab === "ledger" ? entries.length === 0 : invoices.length === 0
            }
          >
            <Download size={14} />
            <span>Export Excel</span>
          </Button>
          {tab === "ledger" && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={exportCsv}
              disabled={entries.length === 0}
            >
              <Download size={14} />
              <span>Export CSV</span>
            </Button>
          )}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </Button>
        </div>
      </div>

      {/* KPIs */}
      {summary && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Total Charges</p>
              <p className="mt-1 text-base font-semibold tabular-nums">
                {fmtMoney(summary.total_charges)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Total Credit Paid</p>
              <p className="mt-1 text-base font-semibold text-emerald-600 tabular-nums">
                {fmtMoney(summary.total_paid)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Outstanding Balance</p>
              <p className="mt-1 text-base font-semibold text-primary tabular-nums">
                {fmtMoney(summary.outstanding_balance)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Overdue Amount</p>
              <p className="mt-1 text-base font-semibold text-destructive tabular-nums">
                {fmtMoney(summary.overdue_amount)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Uninvoiced Charges</p>
              <p className="mt-1 text-base font-semibold tabular-nums">
                {fmtMoney(summary.uninvoiced_charges)}
              </p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <p className="text-xs text-muted-foreground">Outstanding Invoices</p>
              <p className="mt-1 text-base font-semibold tabular-nums">
                {summary.outstanding_invoices_count}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant={tab === "ledger" ? "default" : "outline"}
            onClick={() => {
              setTab("ledger");
              setPage(1);
            }}
          >
            <Wallet size={14} />
            <span>Credit Ledger</span>
          </Button>
          <Button
            type="button"
            size="sm"
            variant={tab === "invoices" ? "default" : "outline"}
            onClick={() => {
              setTab("invoices");
              setPage(1);
            }}
          >
            <FileText size={14} />
            <span>Invoices</span>
          </Button>
        </div>

        <div className="relative w-full sm:w-64">
          <Search
            size={14}
            className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            placeholder={
              tab === "ledger" ? "Search reference or CN..." : "Search invoice #..."
            }
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            className="pl-8"
          />
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {loading ? (
            <div className="flex min-h-52 items-center justify-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle size={18} className="animate-spin text-primary" />
              <span>Loading credit records...</span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
              <AlertTriangle size={20} className="text-destructive" />
              <p className="text-sm text-destructive">{error}</p>
            </div>
          ) : tab === "ledger" ? (
            entries.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-muted-foreground">
                No credit ledger entries recorded yet.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead>Date</TableHead>
                      <TableHead>Description</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>CN / Invoice</TableHead>
                      <TableHead className="text-right">Charges Added</TableHead>
                      <TableHead className="text-right">Payment / Credit</TableHead>
                      <TableHead className="text-right">Running Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entries.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {new Date(e.entry_date.replace(" ", "T")).toLocaleDateString()}
                        </TableCell>
                        <TableCell className="text-xs font-medium">
                          {e.description}
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="text-[10px]">
                            {e.entry_type.replace(/_/g, " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {e.tracking_number ?? e.invoice_number ?? e.entry_reference}
                        </TableCell>
                        <TableCell className="text-right text-xs font-medium text-foreground tabular-nums">
                          {e.direction === "debit" ? fmtMoney(e.amount) : "—"}
                        </TableCell>
                        <TableCell className="text-right text-xs font-medium text-emerald-600 tabular-nums">
                          {e.direction === "credit" ? fmtMoney(e.amount) : "—"}
                        </TableCell>
                        <TableCell className="text-right text-xs font-semibold tabular-nums">
                          {fmtMoney(e.running_balance ?? 0)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )
          ) : invoices.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-muted-foreground">
              No credit invoices issued yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead>Invoice #</TableHead>
                    <TableHead>Billing Period</TableHead>
                    <TableHead>Due Date</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Outstanding</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Action</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="font-mono text-xs font-medium">
                        {inv.invoice_number}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {inv.period_start} → {inv.period_end}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {inv.due_date}
                      </TableCell>
                      <TableCell className="text-right text-xs tabular-nums">
                        {fmtMoney(inv.total_amount)}
                      </TableCell>
                      <TableCell className="text-right text-xs text-emerald-600 tabular-nums">
                        {fmtMoney(inv.amount_paid)}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold tabular-nums">
                        {fmtMoney(inv.outstanding_amount)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={
                            inv.status === "paid"
                              ? "secondary"
                              : inv.status === "overdue"
                                ? "destructive"
                                : "outline"
                          }
                          className="text-[10px] capitalize"
                        >
                          {inv.status.replace(/_/g, " ")}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          render={
                            <Link
                              to={`/finance/credit-ledger/invoices/${inv.invoice_number}`}
                            />
                          }
                        >
                          View
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {pagination.total_pages > 1 && (
            <div className="flex items-center justify-between border-t border-border/60 px-4 py-3 text-xs text-muted-foreground">
              <span>
                Page {pagination.page} of {pagination.total_pages} (
                {pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= pagination.total_pages}
                  onClick={() =>
                    setPage((p) => Math.min(pagination.total_pages, p + 1))
                  }
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
