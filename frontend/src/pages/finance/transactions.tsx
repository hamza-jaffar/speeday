import { useCallback, useEffect, useState } from "react";
import { Download, Printer, Search } from "lucide-react";
import { toast } from "sonner";

import { openStandalonePrint } from "@/components/reports/report-print-template";
import { FinancialTransactionsTable } from "@/components/table/financial-transactions-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { DatePicker } from "@/components/ui/date-picker";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { extractApiError } from "@/lib/axios";
import {
  exportRowsToCsv,
  financeService,
  formatMoney,
} from "@/services/finance.service";
import type { TransactionsResponse } from "@/types/finance";

export default function TransactionsPage() {
  const [data, setData] = useState<TransactionsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [direction, setDirection] = useState("all");
  const [status, setStatus] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await financeService.listTransactions({
        page,
        per_page: 20,
        transaction_type: typeFilter === "all" ? undefined : typeFilter,
        direction: direction === "all" ? undefined : direction,
        status: status === "all" ? undefined : status,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        search: search.trim() || undefined,
      });
      setData(res);
      setError("");
    } catch (err) {
      setError(
        extractApiError(err, "Failed to load financial transactions.").message,
      );
    } finally {
      setLoading(false);
    }
  }, [page, typeFilter, direction, status, dateFrom, dateTo, search]);

  useEffect(() => {
    void loadTransactions();
  }, [loadTransactions]);

  const handleExport = () => {
    const rows = data?.transactions ?? [];
    if (rows.length === 0) {
      toast.error("No transactions to export.");
      return;
    }
    exportRowsToCsv(
      `financial-ledger-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        "Date",
        "Reference",
        "Type",
        "Direction",
        "Amount",
        "Currency",
        "Status",
        "Tracking Number",
        "Settlement Reference",
        "Description",
      ],
      rows.map((tx) => [
        tx.transaction_date,
        tx.transaction_reference,
        tx.transaction_type,
        tx.direction,
        tx.amount,
        tx.currency,
        tx.status,
        tx.tracking_number,
        tx.settlement_reference,
        tx.description,
      ]),
    );
  };

  const summary = data?.summary;
  const pagination = data?.pagination;

  const handlePrintLedger = () => {
    if (!data) return;
    openStandalonePrint({
      title: "Financial Ledger Statement",
      subtitle: "Audit-ready record of COD credits, courier charges, adjustments, and settlements",
      badge: "Ledger",
      orientation: "portrait",
      metaItems: [
        {
          label: "Date Range",
          value:
            dateFrom && dateTo
              ? `${dateFrom} to ${dateTo}`
              : dateFrom
                ? `From ${dateFrom}`
                : dateTo
                  ? `Until ${dateTo}`
                  : "All Time",
        },
        {
          label: "Type",
          value: typeFilter === "all" ? "All Types" : typeFilter.replace(/_/g, " "),
        },
        { label: "Direction", value: direction === "all" ? "Credit & Debit" : direction },
        { label: "Status", value: status === "all" ? "All Statuses" : status },
        {
          label: "Entries Printed",
          value: `${data.transactions.length} of ${data.pagination.total}`,
        },
      ],
      kpis: [
        { label: "Total Credits", value: formatMoney(summary?.total_credits ?? 0), tone: "success" },
        { label: "Total Debits", value: formatMoney(summary?.total_debits ?? 0), tone: "danger" },
        { label: "Available Balance", value: formatMoney(summary?.available_balance ?? 0), tone: "primary" },
        { label: "Settled Balance", value: formatMoney(summary?.settled_balance ?? 0) },
      ],
      sections: [
        {
          title: "Ledger Transactions",
          columns: [
            { label: "Date" },
            { label: "Reference" },
            { label: "Type" },
            { label: "Tracking #" },
            { label: "Settlement Ref" },
            { label: "Description" },
            { label: "Status", align: "center" },
            { label: "Credit / Debit", align: "right" },
          ],
          rows: data.transactions.map((tx) => [
            tx.transaction_date.slice(0, 10),
            tx.transaction_reference,
            tx.transaction_type.replace(/_/g, " ").toUpperCase(),
            tx.tracking_number ?? "—",
            tx.settlement_reference ?? "—",
            tx.description ?? "—",
            tx.status.replace(/_/g, " ").toUpperCase(),
            `${tx.direction === "credit" ? "+" : "-"}${formatMoney(tx.amount, tx.currency)}`,
          ]),
          emptyText: "No transactions match the selected filters.",
        },
      ],
      footerNote: "Official merchant ledger statement generated from Speeday Merchant Portal.",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="Transactions & Ledger"
          description="Complete audit-ready ledger of COD credits, courier charges, adjustments, and settlements."
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!data}
            onClick={handlePrintLedger}
            className="h-9 rounded-lg"
          >
            <Printer size={14} />
            <span>Print Ledger</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExport}
            className="h-9 rounded-lg"
          >
            <Download size={14} />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      {/* Ledger Summary */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Credits</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-emerald-700">
              {formatMoney(summary?.total_credits ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Debits</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-rose-600">
              {formatMoney(summary?.total_debits ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Available Balance</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
              {formatMoney(summary?.available_balance ?? 0)}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Settled Balance</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-blue-700">
              {formatMoney(summary?.settled_balance ?? 0)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)] print:hidden">
        <CardContent className="grid gap-3 px-4 sm:grid-cols-2 lg:grid-cols-6">
          <div className="relative lg:col-span-2">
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
              placeholder="Search ref, shipment, description..."
              className="h-10 rounded-md bg-background/40 pl-9 text-xs shadow-none"
            />
          </div>

          <Select
            value={typeFilter}
            onValueChange={(val) => {
              setTypeFilter(val ?? "all");
              setPage(1);
            }}
          >
            <SelectTrigger className="h-10 text-xs">
              <SelectValue>
                {typeFilter === "all"
                  ? "All Types"
                  : typeFilter.replace(/_/g, " ")}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="cod_collection">COD Collection</SelectItem>
              <SelectItem value="shipping_charge">Shipping Charge</SelectItem>
              <SelectItem value="other_charge">Other Charge</SelectItem>
              <SelectItem value="adjustment">Adjustment</SelectItem>
              <SelectItem value="refund">Refund</SelectItem>
              <SelectItem value="reversal">Reversal</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={direction}
            onValueChange={(val) => {
              setDirection(val ?? "all");
              setPage(1);
            }}
          >
            <SelectTrigger className="h-10 text-xs">
              <SelectValue>
                {direction === "all" ? "Credit & Debit" : direction}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Credit &amp; Debit</SelectItem>
              <SelectItem value="credit">Credit</SelectItem>
              <SelectItem value="debit">Debit</SelectItem>
            </SelectContent>
          </Select>

          <Select
            value={status}
            onValueChange={(val) => {
              setStatus(val ?? "all");
              setPage(1);
            }}
          >
            <SelectTrigger className="h-10 text-xs">
              <SelectValue>
                {status === "all" ? "All Statuses" : status}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Statuses</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
              <SelectItem value="available">Available</SelectItem>
              <SelectItem value="settled">Settled</SelectItem>
              <SelectItem value="reversed">Reversed</SelectItem>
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
            className="h-10 text-xs lg:hidden"
          />
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="p-0">
          <FinancialTransactionsTable
            transactions={data?.transactions ?? []}
            loading={loading}
          />
          {pagination && pagination.total_pages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground print:hidden">
              <span>
                Page {pagination.page} of {pagination.total_pages} (
                {pagination.total} transactions)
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
    </div>
  );
}
