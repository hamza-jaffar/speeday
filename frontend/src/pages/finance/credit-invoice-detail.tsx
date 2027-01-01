import { useEffect, useState } from "react";
import { ArrowLeft, LoaderCircle, Printer } from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import Heading from "@/components/ui/heading";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { extractApiError } from "@/lib/axios";
import { creditLedgerService } from "@/services/credit-ledger.service";
import type { CreditInvoiceDetail } from "@/types/credit-ledger";

function fmtMoney(n: number): string {
  return `PKR ${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function CreditInvoiceDetailPage() {
  const { invoiceNumber = "" } = useParams();
  const [detail, setDetail] = useState<CreditInvoiceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    creditLedgerService
      .getInvoice(invoiceNumber)
      .then((res) => {
        if (active) setDetail(res);
      })
      .catch((err) => {
        if (active)
          setError(extractApiError(err, "Invoice not found.").message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [invoiceNumber]);

  if (loading) {
    return (
      <div className="flex min-h-60 items-center justify-center gap-2 text-sm text-muted-foreground">
        <LoaderCircle size={20} className="animate-spin text-primary" />
        <span>Loading invoice...</span>
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="space-y-4">
        <Button
          variant="outline"
          size="sm"
          render={<Link to="/finance/credit-ledger" />}
        >
          <ArrowLeft size={14} />
          <span>Back to Credit Ledger</span>
        </Button>
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-6 text-sm text-destructive">
          {error || "Credit invoice not found."}
        </div>
      </div>
    );
  }

  const { invoice, items, payments } = detail;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            render={<Link to="/finance/credit-ledger" />}
          >
            <ArrowLeft size={14} />
            <span>Back</span>
          </Button>
          <Heading
            title={invoice.invoice_number}
            description={`Billing Period: ${invoice.period_start} to ${invoice.period_end}`}
          />
        </div>
        <Button type="button" size="sm" onClick={() => window.print()}>
          <Printer size={14} />
          <span>Print Invoice</span>
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Total Amount</p>
            <p className="mt-1 text-lg font-bold tabular-nums">
              {fmtMoney(invoice.total_amount)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Amount Paid</p>
            <p className="mt-1 text-lg font-bold text-emerald-600 tabular-nums">
              {fmtMoney(invoice.amount_paid)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Outstanding</p>
            <p className="mt-1 text-lg font-bold text-primary tabular-nums">
              {fmtMoney(invoice.outstanding_amount)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Status / Due Date</p>
            <div className="mt-1 flex items-center gap-2">
              <Badge variant="outline" className="capitalize">
                {invoice.status.replace(/_/g, " ")}
              </Badge>
              <span className="text-xs text-muted-foreground">
                Due {invoice.due_date}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Charge Breakdown</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>CN</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell className="font-mono text-xs">
                      {item.entry_reference}
                    </TableCell>
                    <TableCell className="font-mono text-xs">
                      {item.tracking_number ?? "—"}
                    </TableCell>
                    <TableCell className="text-xs capitalize">
                      {item.entry_type.replace(/_/g, " ")}
                    </TableCell>
                    <TableCell className="text-xs">{item.description}</TableCell>
                    <TableCell className="text-right text-xs font-medium tabular-nums">
                      {item.direction === "credit" ? "-" : ""}
                      {fmtMoney(item.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Payment History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {payments.length === 0 ? (
            <p className="px-6 py-8 text-center text-xs text-muted-foreground">
              No payments confirmed against this invoice yet.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead>Payment Ref</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Date</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-mono text-xs">
                        {p.payment_reference}
                      </TableCell>
                      <TableCell className="text-xs capitalize">
                        {p.payment_method.replace(/_/g, " ")}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {p.payment_date}
                      </TableCell>
                      <TableCell className="text-right text-xs font-semibold text-emerald-600 tabular-nums">
                        {fmtMoney(p.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
