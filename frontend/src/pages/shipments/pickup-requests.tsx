import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import { X } from "lucide-react";
import { toast } from "sonner";

import PickupRequestForm from "@/components/forms/pickup-request-form";
import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { PickupRequestsTable } from "@/components/table/pickup-requests-table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { extractApiError } from "@/lib/axios";
import { shipmentService } from "@/services/shipment.service";
import type { PickupRequest, Shipment } from "@/types/shipment";

export default function PickupRequestsPage() {
  const location = useLocation();
  const preselectedIds: number[] =
    (location.state as { selectedShipmentIds?: number[] } | null)
      ?.selectedShipmentIds ?? [];

  const [pickups, setPickups] = useState<PickupRequest[]>([]);
  const [eligibleShipments, setEligibleShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [viewPickup, setViewPickup] = useState<PickupRequest | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<
    | { type: "single"; pickup: PickupRequest }
    | {
        type: "bulk";
        pickups: PickupRequest[];
        clearSelection: () => void;
      }
    | null
  >(null);
  const [cancelling, setCancelling] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [pickupList, bookedRes, pendingRes] = await Promise.all([
        shipmentService.listPickups(),
        shipmentService.list({ status: "booked", per_page: 50 }),
        shipmentService.list({ status: "pending", per_page: 50 }),
      ]);
      setPickups(pickupList);
      setEligibleShipments([...bookedRes.shipments, ...pendingRes.shipments]);
    } catch (err) {
      setError(extractApiError(err, "Failed to load pickup requests.").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      shipmentService.listPickups(),
      shipmentService.list({ status: "booked", per_page: 50 }),
      shipmentService.list({ status: "pending", per_page: 50 }),
    ])
      .then(([pickupList, bookedRes, pendingRes]) => {
        if (!active) return;
        setPickups(pickupList);
        setEligibleShipments([...bookedRes.shipments, ...pendingRes.shipments]);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          extractApiError(err, "Failed to load pickup requests.").message,
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleConfirmCancel = async () => {
    if (!confirmCancel) return;
    setCancelling(true);
    setError("");
    try {
      if (confirmCancel.type === "bulk") {
        await Promise.all(
          confirmCancel.pickups.map((p) => shipmentService.cancelPickup(p.id)),
        );
        toast.success(
          `${confirmCancel.pickups.length} pickup request(s) cancelled.`,
        );
        confirmCancel.clearSelection();
      } else {
        await shipmentService.cancelPickup(confirmCancel.pickup.id);
        toast.success(
          `Pickup request ${confirmCancel.pickup.pickup_reference} cancelled.`,
        );
      }
      setConfirmCancel(null);
      await loadData();
    } catch (err) {
      const msg = extractApiError(
        err,
        "Failed to cancel pickup request.",
      ).message;
      setError(msg);
      toast.error(msg);
      setConfirmCancel(null);
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-[-0.03em] text-foreground sm:text-3xl">
          Pickup Requests
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Schedule courier pickups for your pending or booked shipments.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <PickupRequestForm
        eligibleShipments={eligibleShipments}
        initialSelectedIds={preselectedIds}
        onCreated={() => void loadData()}
      />

      <Card className="overflow-hidden rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle className="text-base">Pickup Request History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <PickupRequestsTable
            pickups={pickups}
            loading={loading}
            onView={(p) => setViewPickup(p)}
            onRequestCancel={(p) =>
              setConfirmCancel({ type: "single", pickup: p })
            }
            onBulkCancel={(selected, clearSelection) =>
              setConfirmCancel({
                type: "bulk",
                pickups: selected,
                clearSelection,
              })
            }
          />
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmCancel !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmCancel(null);
        }}
        title={
          confirmCancel?.type === "bulk"
            ? "Cancel Selected Pickup Requests"
            : "Cancel Pickup Request"
        }
        description={
          confirmCancel?.type === "bulk"
            ? `Are you sure you want to cancel ${confirmCancel.pickups.length} selected pickup request(s)? Linked shipments will revert to booked status.`
            : `Are you sure you want to cancel pickup request ${confirmCancel?.pickup.pickup_reference ?? ""}? Linked shipments will revert to booked status.`
        }
        confirmLabel="Cancel Pickup(s)"
        variant="warning"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
      />

      <DialogPrimitive.Root
        open={viewPickup !== null}
        onOpenChange={(open) => {
          if (!open) setViewPickup(null);
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[85vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-xl transition duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            {viewPickup && (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <DialogPrimitive.Title className="text-lg font-bold text-foreground">
                        {viewPickup.pickup_reference}
                      </DialogPrimitive.Title>
                      <ShipmentStatusBadge status={viewPickup.status} />
                    </div>
                    <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                      Created{" "}
                      {new Date(viewPickup.created_at).toLocaleString()}
                    </DialogPrimitive.Description>
                  </div>
                  <Button
                    type="button"
                    size="icon-sm"
                    variant="ghost"
                    onClick={() => setViewPickup(null)}
                    className="rounded-md"
                    aria-label="Close"
                  >
                    <X size={16} />
                  </Button>
                </div>

                <div className="grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <div className="text-xs font-semibold uppercase text-muted-foreground">
                      Contact
                    </div>
                    <div className="mt-0.5 font-medium">
                      {viewPickup.pickup_contact_name}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {viewPickup.pickup_phone}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs font-semibold uppercase text-muted-foreground">
                      Schedule
                    </div>
                    <div className="mt-0.5 font-medium">
                      {viewPickup.requested_date}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {viewPickup.preferred_time || "Any time"}
                    </div>
                  </div>
                  <div className="sm:col-span-2">
                    <div className="text-xs font-semibold uppercase text-muted-foreground">
                      Pickup Address
                    </div>
                    <div className="mt-0.5 text-sm">
                      {viewPickup.pickup_address}, {viewPickup.pickup_city}
                    </div>
                  </div>
                  {viewPickup.instructions && (
                    <div className="sm:col-span-2">
                      <div className="text-xs font-semibold uppercase text-muted-foreground">
                        Instructions
                      </div>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        {viewPickup.instructions}
                      </div>
                    </div>
                  )}
                  {viewPickup.rejection_reason && (
                    <div className="sm:col-span-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-xs text-destructive">
                      Rejection Reason: {viewPickup.rejection_reason}
                    </div>
                  )}
                </div>

                <div className="space-y-2 border-t border-border pt-3">
                  <div className="text-xs font-semibold uppercase text-muted-foreground">
                    Shipments ({viewPickup.tracking_numbers?.length ?? 0} •{" "}
                    {viewPickup.total_parcels} parcel(s))
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {viewPickup.tracking_numbers &&
                    viewPickup.tracking_numbers.length > 0 ? (
                      viewPickup.tracking_numbers.map((tn) => (
                        <Badge
                          key={tn}
                          variant="outline"
                          className="rounded-md bg-muted/40 px-2.5 py-1 text-xs font-medium"
                        >
                          {tn}
                        </Badge>
                      ))
                    ) : (
                      <span className="text-xs text-muted-foreground">
                        No tracking numbers linked.
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setViewPickup(null)}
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
