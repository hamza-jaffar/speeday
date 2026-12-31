import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { toast } from "sonner";

import ShipmentReturnForm from "@/components/forms/shipment-return-form";
import { ShipmentReturnsTable } from "@/components/table/shipment-returns-table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { extractApiError } from "@/lib/axios";
import { shipmentService } from "@/services/shipment.service";
import type { Shipment, ShipmentReturn } from "@/types/shipment";

export default function ShipmentReturnsPage() {
  const location = useLocation();
  const preselectedId = (location.state as { shipmentId?: number } | null)
    ?.shipmentId;

  const [returns, setReturns] = useState<ShipmentReturn[]>([]);
  const [eligibleShipments, setEligibleShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmCancel, setConfirmCancel] = useState<
    | { type: "single"; ret: ShipmentReturn }
    | {
        type: "bulk";
        returns: ShipmentReturn[];
        clearSelection: () => void;
      }
    | null
  >(null);
  const [cancelling, setCancelling] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [returnList, shipmentsRes] = await Promise.all([
        shipmentService.listReturns(),
        shipmentService.list({ per_page: 100 }),
      ]);
      setReturns(returnList);
      setEligibleShipments(
        shipmentsRes.shipments.filter((s) =>
          [
            "in_transit",
            "out_for_delivery",
            "delivered",
            "delivery_failed",
          ].includes(s.status),
        ),
      );
    } catch (err) {
      setError(extractApiError(err, "Failed to load returns.").message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      shipmentService.listReturns(),
      shipmentService.list({ per_page: 100 }),
    ])
      .then(([returnList, shipmentsRes]) => {
        if (!active) return;
        setReturns(returnList);
        setEligibleShipments(
          shipmentsRes.shipments.filter((s) =>
            [
              "in_transit",
              "out_for_delivery",
              "delivered",
              "delivery_failed",
            ].includes(s.status),
          ),
        );
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiError(err, "Failed to load returns.").message);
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
          confirmCancel.returns.map((r) => shipmentService.cancelReturn(r.id)),
        );
        toast.success(
          `${confirmCancel.returns.length} return request(s) cancelled.`,
        );
        confirmCancel.clearSelection();
      } else {
        await shipmentService.cancelReturn(confirmCancel.ret.id);
        toast.success(
          `Return request ${confirmCancel.ret.return_reference} cancelled.`,
        );
      }
      setConfirmCancel(null);
      await loadData();
    } catch (err) {
      const msg = extractApiError(
        err,
        "Failed to cancel return request.",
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
          Shipment Returns
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Request and track Return-to-Origin (RTO) or merchant-requested parcel
          returns.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      <ShipmentReturnForm
        eligibleShipments={eligibleShipments}
        initialShipmentId={preselectedId}
        onCreated={() => void loadData()}
      />

      <Card className="overflow-hidden rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="border-b border-border pb-3">
          <CardTitle className="text-base">Return History</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <ShipmentReturnsTable
            returns={returns}
            loading={loading}
            onRequestCancel={(r) =>
              setConfirmCancel({ type: "single", ret: r })
            }
            onBulkCancel={(selected, clearSelection) =>
              setConfirmCancel({
                type: "bulk",
                returns: selected,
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
            ? "Cancel Selected Return Requests"
            : "Cancel Return Request"
        }
        description={
          confirmCancel?.type === "bulk"
            ? `Are you sure you want to cancel ${confirmCancel.returns.length} selected return request(s)?`
            : `Are you sure you want to cancel return request ${confirmCancel?.ret.return_reference ?? ""}?`
        }
        confirmLabel="Cancel Return(s)"
        variant="warning"
        loading={cancelling}
        onConfirm={handleConfirmCancel}
      />
    </div>
  );
}
