import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, Clock, LoaderCircle, Printer, XCircle } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "sonner";

import { openStandalonePrint } from "@/components/reports/report-print-template";
import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { extractApiError } from "@/lib/axios";
import { financeService, formatMoney } from "@/services/finance.service";
import type { SettlementDetailResponse } from "@/types/finance";

export default function SettlementDetailPage() {
  const { reference } = useParams<{ reference: string }>();
  const navigate = useNavigate();

  const [detail, setDetail] = useState<SettlementDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!reference) {
      setError("Invalid settlement reference.");
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await financeService.getSettlementByReference(reference);
      setDetail(res);
      setError("");
    } catch (err) {
      setError(
        extractApiError(err, "Failed to load settlement details.").message,
      );
    } finally {
      setLoading(false);
    }
  }, [reference]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleCancel = async () => {
    if (!detail) return;
    setBusy(true);
    try {
      await financeService.cancelSettlement(detail.settlement.id);
      toast.success("Settlement cancelled.");
      setConfirmCancel(false);
      await loadDetail();
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to cancel settlement.").message,
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-72 items-center justify-center">
        <LoaderCircle size={28} className="animate-spin text-primary" />
      </div>
    );
  }

  if (error && !detail) {
    return (
      <Card className="rounded-2xl border-destructive/30">
        <CardContent className="p-6 text-center">
          <p className="text-sm text-destructive">{error}</p>
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/finance/settlements")}
            className="mt-4 rounded-md"
          >
            Back to Settlements
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!detail) return null;

  const { settlement, items, events } = detail;

  const handlePrintStatement = () => {
    openStandalonePrint({
      title: "Settlement Statement",
      subtitle: `Reference: ${settlement.settlement_reference}`,
      badge: settlement.status.replace(/_/g, " "),
      orientation: "portrait",
      metaItems: [
        { label: "Bank", value: settlement.bank_name ?? "—" },
        { label: "Account", value: settlement.account_number_masked ?? "—" },
        { label: "Shipments", value: String(settlement.total_shipments) },
        { label: "Currency", value: settlement.currency },
        ...(settlement.payment_reference
          ? [{ label: "Payment Ref", value: settlement.payment_reference }]
          : []),
        ...(settlement.iban_masked
          ? [{ label: "IBAN", value: settlement.iban_masked }]
          : []),
        ...(settlement.failure_reason
          ? [{ label: "Failure Reason", value: settlement.failure_reason }]
          : []),
      ],
      kpis: [
        { label: "Gross COD", value: formatMoney(settlement.gross_cod_amount, settlement.currency) },
        { label: "Shipping Charges", value: `-${formatMoney(settlement.shipping_charges, settlement.currency)}`, tone: "danger" },
        { label: "Other / Adjustments", value: formatMoney(settlement.adjustments - settlement.other_charges, settlement.currency) },
        { label: "Net Payable", value: formatMoney(settlement.net_payable_amount, settlement.currency), tone: "success" },
      ],
      sections: [
        {
          title: `Included Transactions (${items.length})`,
          columns: [
            { label: "Reference" },
            { label: "Tracking #" },
            { label: "Type" },
            { label: "Description" },
            { label: "Amount", align: "right" },
          ],
          rows: items.map((item) => [
            item.transaction_reference,
            item.tracking_number ?? "—",
            item.transaction_type.replace(/_/g, " ").toUpperCase(),
            item.description ?? "—",
            `${item.direction === "credit" ? "+" : "-"}${formatMoney(item.amount, settlement.currency)}`,
          ]),
          emptyText: "No transactions included in this settlement.",
        },
        ...(events.length > 0
          ? [
              {
                title: "Settlement Timeline",
                columns: [
                  { label: "Date / Time" },
                  { label: "Status", align: "center" as const },
                  { label: "Description" },
                  { label: "Source" },
                ],
                rows: events.map((ev) => [
                  new Date(ev.created_at).toLocaleString(),
                  ev.new_status ? ev.new_status.replace(/_/g, " ").toUpperCase() : "—",
                  ev.description,
                  ev.event_source,
                ]),
              },
            ]
          : []),
      ],
      footerNote: "Official payout settlement statement generated from Speeday Merchant Portal.",
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => navigate("/finance/settlements")}
            className="rounded-md"
          >
            <ArrowLeft size={16} />
          </Button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-mono text-xl font-bold text-foreground sm:text-2xl">
                {settlement.settlement_reference}
              </h1>
              <ShipmentStatusBadge status={settlement.status} />
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {settlement.bank_name} ({settlement.account_number_masked}) •{" "}
              {settlement.total_shipments} shipment(s)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={handlePrintStatement}
            className="h-9 rounded-md"
          >
            <Printer size={15} />
            <span>Print Statement</span>
          </Button>
          {settlement.status === "pending" && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmCancel(true)}
              className="h-9 rounded-md text-amber-700 hover:text-amber-800"
            >
              <XCircle size={15} />
              <span>Cancel Settlement</span>
            </Button>
          )}
        </div>
      </div>

      {/* Bank & Payout Metadata */}
      {(settlement.iban_masked ||
        settlement.payment_reference ||
        settlement.failure_reason ||
        settlement.account_title) && (
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="grid gap-3 p-4 text-xs sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="text-muted-foreground">Account Title</p>
              <p className="mt-0.5 font-medium text-foreground">
                {settlement.account_title || "—"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">IBAN (Masked)</p>
              <p className="mt-0.5 font-mono font-medium text-foreground">
                {settlement.iban_masked || "—"}
              </p>
            </div>
            <div>
              <p className="text-muted-foreground">Payment Reference</p>
              <p className="mt-0.5 font-mono font-medium text-foreground">
                {settlement.payment_reference || "—"}
              </p>
            </div>
            {settlement.failure_reason ? (
              <div>
                <p className="text-rose-600">Failure Reason</p>
                <p className="mt-0.5 font-medium text-rose-700">
                  {settlement.failure_reason}
                </p>
              </div>
            ) : (
              <div>
                <p className="text-muted-foreground">Settlement Period</p>
                <p className="mt-0.5 font-medium text-foreground">
                  {settlement.period_start && settlement.period_end
                    ? `${settlement.period_start} → ${settlement.period_end}`
                    : "—"}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Breakdown Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Gross COD Amount</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
              {formatMoney(settlement.gross_cod_amount, settlement.currency)}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">Shipping Charges</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-rose-600">
              -{formatMoney(settlement.shipping_charges, settlement.currency)}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">
              Other / Adjustments
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-foreground">
              {formatMoney(
                settlement.adjustments - settlement.other_charges,
                settlement.currency,
              )}
            </p>
          </CardContent>
        </Card>
        <Card className="rounded-2xl border-emerald-200 bg-emerald-50/40 py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardContent className="p-4">
            <p className="text-xs font-medium text-emerald-700">
              Net Payable Amount
            </p>
            <p className="mt-1 text-lg font-bold tabular-nums text-emerald-800">
              {formatMoney(settlement.net_payable_amount, settlement.currency)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Included Transactions */}
      <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="border-b border-border py-4">
          <CardTitle className="text-base">
            Included Transactions ({items.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-muted/40">
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Shipment</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Description</TableHead>
                <TableHead className="text-right">Amount</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="font-mono text-xs font-medium">
                    {item.transaction_reference}
                  </TableCell>
                  <TableCell className="text-xs">
                    {item.tracking_number ? (
                      <Link
                        to={`/shipments/${item.tracking_number}`}
                        className="font-mono font-semibold text-primary hover:underline"
                      >
                        {item.tracking_number}
                      </Link>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell className="text-xs capitalize">
                    {item.transaction_type.replace(/_/g, " ")}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {item.description || "—"}
                  </TableCell>
                  <TableCell
                    className={`text-right text-xs font-semibold tabular-nums ${
                      item.direction === "credit"
                        ? "text-emerald-700"
                        : "text-rose-600"
                    }`}
                  >
                    {item.direction === "credit" ? "+" : "-"}
                    {formatMoney(item.amount, settlement.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Settlement Timeline */}
      <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle className="text-base">Settlement Timeline</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {events.length === 0 ? (
            <p className="text-xs text-muted-foreground">No events recorded.</p>
          ) : (
            <div className="space-y-3">
              {events.map((ev) => (
                <div key={ev.id} className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                    <Clock size={14} />
                  </div>
                  <div className="flex-1 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-foreground">
                        {ev.description}
                      </span>
                      {ev.new_status && (
                        <ShipmentStatusBadge status={ev.new_status} />
                      )}
                    </div>
                    <p className="mt-0.5 text-muted-foreground">
                      {new Date(ev.created_at).toLocaleString()} • Source:{" "}
                      {ev.event_source}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title="Cancel Settlement"
        description={`Are you sure you want to cancel settlement ${settlement.settlement_reference}?`}
        confirmLabel="Cancel Settlement"
        variant="warning"
        loading={busy}
        onConfirm={handleCancel}
      />
    </div>
  );
}
