import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Edit3,
  LoaderCircle,
  Printer,
  RotateCcw,
  Trash2,
  Truck,
  XCircle,
} from "lucide-react";

import { toast } from "sonner";

import ShipmentForm from "@/components/forms/shipment-form";
import { printAwbLabel } from "@/components/shipments/awb/awb-template";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { extractApiError } from "@/lib/axios";
import { shipmentService } from "@/services/shipment.service";
import type { ShipmentDetailResponse } from "@/types/shipment";
import Heading from "@/components/ui/heading";

export default function ShipmentDetailPage() {
  const { trackingNumber } = useParams<{ trackingNumber: string }>();
  const navigate = useNavigate();
  const normalizedTracking = trackingNumber?.trim() ?? "";

  const [detail, setDetail] = useState<ShipmentDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<"cancel" | "delete" | null>(
    null,
  );

  const loadDetail = useCallback(async () => {
    if (!normalizedTracking) {
      setError("Invalid shipment tracking number.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res =
        await shipmentService.getByTrackingNumber(normalizedTracking);
      setDetail(res);
    } catch (err) {
      setError(
        extractApiError(err, "Failed to load shipment details.").message,
      );
    } finally {
      setLoading(false);
    }
  }, [normalizedTracking]);

  useEffect(() => {
    if (!normalizedTracking) return;
    let active = true;
    shipmentService
      .getByTrackingNumber(normalizedTracking)
      .then((res) => {
        if (!active) return;
        setDetail(res);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(
          extractApiError(err, "Failed to load shipment details.").message,
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [normalizedTracking]);

  const handleBook = async () => {
    if (!detail) return;
    setBusy(true);
    setError("");
    try {
      await shipmentService.book(detail.shipment.id);
      toast.success("Shipment confirmed and booked.");
      await loadDetail();
    } catch (err) {
      const msg = extractApiError(err, "Failed to book shipment.").message;
      setError(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmedAction = async () => {
    if (!detail || !confirmAction) return;
    setBusy(true);
    setError("");
    try {
      if (confirmAction === "cancel") {
        await shipmentService.cancel(detail.shipment.id);
        toast.success("Shipment cancelled.");
        setConfirmAction(null);
        await loadDetail();
      } else {
        await shipmentService.remove(detail.shipment.id);
        toast.success("Shipment deleted.");
        setConfirmAction(null);
        navigate("/shipments");
      }
    } catch (err) {
      const msg = extractApiError(
        err,
        confirmAction === "cancel"
          ? "Failed to cancel shipment."
          : "Failed to delete shipment.",
      ).message;
      setError(msg);
      toast.error(msg);
      setConfirmAction(null);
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
            onClick={() => navigate("/shipments")}
            className="mt-4 rounded-md"
          >
            Back to Shipments
          </Button>
        </CardContent>
      </Card>
    );
  }

  if (!detail) return null;

  const { shipment, events, pickups, returns } = detail;
  const canEdit =
    shipment.status === "pending" || shipment.status === "booked";
  const canBook = shipment.status === "pending";
  const canCancel =
    shipment.status === "pending" ||
    shipment.status === "booked" ||
    shipment.status === "pickup_requested";
  const canDelete =
    shipment.status === "pending" || shipment.status === "cancelled";
  const canReturn = [
    "in_transit",
    "out_for_delivery",
    "delivered",
    "delivery_failed",
  ].includes(shipment.status);

  if (editing) {
    return (
      <div className="space-y-6">
        <div className="flex items-center justify-between">

          <Heading
            title={`Edit Shipment ${shipment.tracking_number}`}
            description="Update shipment details and recalculate courier charges."
          />

          <Button
            type="button"
            variant="outline"
            onClick={() => setEditing(false)}
            className="rounded-md"
          >
            Cancel Edit
          </Button>
        </div>

        <ShipmentForm
          initialShipment={shipment}
          onSuccess={() => {
            setEditing(false);
            void loadDetail();
          }}
          onCancel={() => setEditing(false)}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col gap-3 print:hidden sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => navigate("/shipments")}
            className="rounded-md"
          >
            <ArrowLeft size={16} />
          </Button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-[-0.03em] text-foreground">
                {shipment.tracking_number}
              </h1>
              <ShipmentStatusBadge status={shipment.status} />
            </div>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Created {new Date(shipment.created_at).toLocaleString()}
              {shipment.order_reference
                ? ` • Order Ref: ${shipment.order_reference}`
                : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => printAwbLabel(shipment)}
            className="h-9 rounded-md"
          >
            <Printer size={15} />
            <span>Print AWB</span>
          </Button>
          {canBook && (
            <Button
              type="button"
              disabled={busy}
              onClick={() => void handleBook()}
              className="h-9 rounded-md"
            >
              <CheckCircle2 size={15} />
              <span>Book Shipment</span>
            </Button>
          )}
          {canEdit && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setEditing(true)}
              className="h-9 rounded-md"
            >
              <Edit3 size={15} />
              <span>Edit</span>
            </Button>
          )}
          {(shipment.status === "pending" || shipment.status === "booked") && (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                navigate("/shipments/pickups", {
                  state: { selectedShipmentIds: [shipment.id] },
                })
              }
              className="h-9 rounded-md"
            >
              <Truck size={15} />
              <span>Request Pickup</span>
            </Button>
          )}
          {canReturn && (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                navigate("/shipments/returns", {
                  state: { shipmentId: shipment.id },
                })
              }
              className="h-9 rounded-md"
            >
              <RotateCcw size={15} />
              <span>Request Return</span>
            </Button>
          )}
          {canCancel && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmAction("cancel")}
              className="h-9 rounded-md text-amber-700 hover:text-amber-800"
            >
              <XCircle size={15} />
              <span>Cancel</span>
            </Button>
          )}
          {canDelete && (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() => setConfirmAction("delete")}
              className="h-9 rounded-md text-destructive hover:text-destructive"
            >
              <Trash2 size={15} />
              <span>Delete</span>
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive print:hidden">
          {error}
        </div>
      )}

      {/* Printable Air Waybill (4x6 style) */}
      <Card className="rounded-2xl border-2 border-dashed border-border shadow-[0_6px_20px_rgba(47,37,26,.04)] print:border-solid print:shadow-none">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">
                SPEEDAY AIR WAYBILL (AWB)
              </CardTitle>
              <CardDescription className="text-xs">
                Tracking Number: {shipment.tracking_number}
              </CardDescription>
            </div>
            <div className="text-right">
              <div className="text-xs font-semibold uppercase text-muted-foreground">
                {shipment.payment_type === "cod"
                  ? "Cash On Delivery"
                  : "Prepaid"}
              </div>
              <div className="text-lg font-bold text-foreground">
                {shipment.payment_type === "cod"
                  ? `PKR ${shipment.cod_amount.toFixed(2)}`
                  : "PKR 0.00"}
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="grid gap-6 pt-5 md:grid-cols-2">
          <div className="space-y-1.5 text-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              From (Shipper)
            </div>
            <div className="font-semibold text-foreground">
              {shipment.sender_name}
            </div>
            <div className="text-muted-foreground">{shipment.sender_phone}</div>
            <div className="text-muted-foreground">
              {shipment.pickup_address}, {shipment.pickup_city}
            </div>
          </div>

          <div className="space-y-1.5 text-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              To (Consignee)
            </div>
            <div className="font-semibold text-foreground">
              {shipment.receiver_name}
            </div>
            <div className="text-muted-foreground">
              {shipment.receiver_phone}
              {shipment.receiver_alternate_phone
                ? ` / ${shipment.receiver_alternate_phone}`
                : ""}
            </div>
            <div className="text-muted-foreground">
              {shipment.delivery_address}, {shipment.delivery_city}
            </div>
            {shipment.delivery_instructions && (
              <div className="mt-1 rounded-lg bg-muted/50 px-2.5 py-1 text-xs text-muted-foreground">
                Note: {shipment.delivery_instructions}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-border pt-4 text-xs sm:grid-cols-4 md:col-span-2">
            <div>
              <span className="text-muted-foreground">Weight</span>
              <div className="mt-0.5 font-semibold">{shipment.weight} kg</div>
            </div>
            <div>
              <span className="text-muted-foreground">Pieces</span>
              <div className="mt-0.5 font-semibold">{shipment.quantity}</div>
            </div>
            <div>
              <span className="text-muted-foreground">Contents</span>
              <div className="mt-0.5 font-semibold">
                {shipment.parcel_description || "General Parcel"}
              </div>
            </div>
            <div>
              <span className="text-muted-foreground">Courier Fee</span>
              <div className="mt-0.5 font-semibold">
                {shipment.currency} {shipment.total_charges.toFixed(2)}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Charges & Tracking Timeline */}
      <div className="grid gap-6 print:hidden lg:grid-cols-3">
        <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardHeader className="border-b border-border pb-3">
            <CardTitle className="text-base">Charges Breakdown</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 pt-4 text-sm">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Shipping Charges</span>
              <span>
                {shipment.currency} {shipment.shipping_charges.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Fuel Surcharge</span>
              <span>
                {shipment.currency} {shipment.fuel_charges.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Other / COD Fee</span>
              <span>
                {shipment.currency} {shipment.other_charges.toFixed(2)}
              </span>
            </div>
            <div className="flex justify-between border-t border-border pt-2.5 font-bold">
              <span>Total Charges</span>
              <span className="text-primary">
                {shipment.currency} {shipment.total_charges.toFixed(2)}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)] lg:col-span-2">
          <CardHeader className="border-b border-border pb-3">
            <CardTitle className="text-base">Tracking Timeline</CardTitle>
          </CardHeader>
          <CardContent className="pt-4">
            {events.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No tracking events recorded yet.
              </p>
            ) : (
              <div className="space-y-4">
                {events.map((ev) => (
                  <div key={ev.id} className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-accent-foreground">
                      <Clock size={14} />
                    </div>
                    <div className="flex-1 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-foreground">
                          {ev.description}
                        </span>
                        <ShipmentStatusBadge status={ev.status} />
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {new Date(ev.event_time).toLocaleString()}
                        {ev.location ? ` • ${ev.location}` : ""} • Source:{" "}
                        {ev.event_source}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Linked Pickups & Returns */}
      {(pickups.length > 0 || returns.length > 0) && (
        <div className="grid gap-6 print:hidden md:grid-cols-2">
          {pickups.length > 0 && (
            <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
              <CardHeader className="border-b border-border pb-3">
                <CardTitle className="text-base">
                  Linked Pickup Requests
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 pt-4 text-sm">
                {pickups.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-border p-3"
                  >
                    <div>
                      <div className="font-semibold">{p.pickup_reference}</div>
                      <div className="text-xs text-muted-foreground">
                        Date: {p.requested_date} • {p.pickup_city}
                      </div>
                    </div>
                    <ShipmentStatusBadge status={p.status} />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {returns.length > 0 && (
            <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
              <CardHeader className="border-b border-border pb-3">
                <CardTitle className="text-base">Return Requests</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 pt-4 text-sm">
                {returns.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center justify-between rounded-xl border border-border p-3"
                  >
                    <div>
                      <div className="font-semibold">{r.return_reference}</div>
                      <div className="text-xs text-muted-foreground">
                        {r.reason}
                      </div>
                    </div>
                    <ShipmentStatusBadge status={r.status} />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        title={
          confirmAction === "delete" ? "Delete Shipment" : "Cancel Shipment"
        }
        description={
          confirmAction === "delete"
            ? `Are you sure you want to permanently delete shipment ${shipment.tracking_number}? This action cannot be undone.`
            : `Are you sure you want to cancel shipment ${shipment.tracking_number}?`
        }
        confirmLabel={
          confirmAction === "delete" ? "Delete Shipment" : "Cancel Shipment"
        }
        variant={confirmAction === "delete" ? "destructive" : "warning"}
        loading={busy}
        onConfirm={handleConfirmedAction}
      />
    </div>
  );
}
