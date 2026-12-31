import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Plus, Search, Upload } from "lucide-react";
import { toast } from "sonner";

import { ShipmentsTable } from "@/components/table/shipments-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { extractApiError } from "@/lib/axios";
import { shipmentService } from "@/services/shipment.service";
import type { Shipment, ShipmentListResponse } from "@/types/shipment";

const STATUS_TABS = [
  { key: "", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "booked", label: "Booked" },
  { key: "pickup_requested", label: "Pickup Requested" },
  { key: "in_transit", label: "In Transit" },
  { key: "delivered", label: "Delivered" },
  { key: "returned", label: "Returned" },
  { key: "cancelled", label: "Cancelled" },
];

export default function ShipmentsListPage() {
  const navigate = useNavigate();
  const [data, setData] = useState<ShipmentListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [busyId, setBusyId] = useState<number | null>(null);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState<
    | { type: "cancel" | "delete"; shipment: Shipment }
    | {
        type: "bulk_cancel";
        shipments: Shipment[];
        clearSelection: () => void;
      }
    | null
  >(null);

  const loadShipments = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await shipmentService.list({
        page,
        per_page: 15,
        status: statusFilter || undefined,
        payment_type: paymentFilter === "all" ? undefined : paymentFilter,
        search: search.trim() || undefined,
      });
      setData(res);
    } catch (err) {
      setError(extractApiError(err, "Failed to load shipments.").message);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, paymentFilter, search]);

  useEffect(() => {
    let active = true;
    shipmentService
      .list({
        page,
        per_page: 15,
        status: statusFilter || undefined,
        payment_type: paymentFilter === "all" ? undefined : paymentFilter,
        search: search.trim() || undefined,
      })
      .then((res) => {
        if (!active) return;
        setData(res);
        setError("");
      })
      .catch((err) => {
        if (!active) return;
        setError(extractApiError(err, "Failed to load shipments.").message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [page, statusFilter, paymentFilter, search]);

  const handleBook = async (shipment: Shipment) => {
    setBusyId(shipment.id);
    setError("");
    try {
      await shipmentService.book(shipment.id);
      toast.success(`Shipment ${shipment.tracking_number} booked.`);
      await loadShipments();
    } catch (err) {
      const msg = extractApiError(err, "Failed to book shipment.").message;
      setError(msg);
      toast.error(msg);
    } finally {
      setBusyId(null);
    }
  };

  const handleBulkBook = async (
    selected: Shipment[],
    clearSelection: () => void,
  ) => {
    setBulkBusy(true);
    try {
      await Promise.all(selected.map((s) => shipmentService.book(s.id)));
      toast.success(`${selected.length} shipment(s) booked.`);
      clearSelection();
      await loadShipments();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to book shipments.").message);
    } finally {
      setBulkBusy(false);
    }
  };

  const handleConfirmedAction = async () => {
    if (!confirmAction) return;

    if (confirmAction.type === "bulk_cancel") {
      setBulkBusy(true);
      try {
        await Promise.all(
          confirmAction.shipments.map((s) => shipmentService.cancel(s.id)),
        );
        toast.success(
          `${confirmAction.shipments.length} shipment(s) cancelled.`,
        );
        confirmAction.clearSelection();
        setConfirmAction(null);
        await loadShipments();
      } catch (err) {
        toast.error(extractApiError(err, "Failed to cancel shipments.").message);
        setConfirmAction(null);
      } finally {
        setBulkBusy(false);
      }
      return;
    }

    const { type, shipment } = confirmAction;
    setBusyId(shipment.id);
    setError("");
    try {
      if (type === "cancel") {
        await shipmentService.cancel(shipment.id);
        toast.success(`Shipment ${shipment.tracking_number} cancelled.`);
      } else {
        await shipmentService.remove(shipment.id);
        toast.success(`Shipment ${shipment.tracking_number} deleted.`);
      }
      setConfirmAction(null);
      await loadShipments();
    } catch (err) {
      const msg = extractApiError(
        err,
        type === "cancel"
          ? "Failed to cancel shipment."
          : "Failed to delete shipment.",
      ).message;
      setError(msg);
      toast.error(msg);
      setConfirmAction(null);
    } finally {
      setBusyId(null);
    }
  };

  const shipments = data?.shipments ?? [];
  const summary = data?.summary;
  const pagination = data?.pagination;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-foreground sm:text-3xl">
            Shipments
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create, track, book, cancel, and manage all your courier shipments.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate("/shipments/bulk")}
            className="h-10 rounded-md px-4"
          >
            <Upload size={16} />
            <span>Bulk Upload</span>
          </Button>
          <Button
            type="button"
            onClick={() => navigate("/shipments/create")}
            className="h-10 rounded-md px-4 font-semibold"
          >
            <Plus size={16} />
            <span>Create Shipment</span>
          </Button>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => {
          const count =
            tab.key === ""
              ? (summary?.all ?? 0)
              : (summary?.[tab.key as keyof typeof summary] ?? 0);
          const active = statusFilter === tab.key;
          return (
            <button
              key={tab.key || "all"}
              type="button"
              onClick={() => {
                setStatusFilter(tab.key);
                setPage(1);
              }}
              className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-1.5 text-xs font-semibold transition ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-md px-1.5 py-0.5 text-[10px] ${
                  active
                    ? "bg-primary-foreground/20 text-primary-foreground"
                    : "bg-muted text-foreground"
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              size={16}
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search tracking #, order ref, receiver, phone, or city..."
              className="h-10 rounded-xl bg-background/40 pl-9 shadow-none"
            />
          </div>

          <div className="w-full sm:w-48">
            <Select
              value={paymentFilter}
              onValueChange={(val) => {
                setPaymentFilter(val ?? "all");
                setPage(1);
              }}
            >
              <SelectTrigger className="h-10">
                <SelectValue>
                  {paymentFilter === "cod"
                    ? "COD"
                    : paymentFilter === "prepaid"
                      ? "Prepaid"
                      : "All Payment Types"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Payment Types</SelectItem>
                <SelectItem value="cod">COD</SelectItem>
                <SelectItem value="prepaid">Prepaid</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {/* Data Table */}
      <Card className="overflow-hidden rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardContent className="p-0">
          <ShipmentsTable
            shipments={shipments}
            loading={loading}
            busyId={busyId}
            onBook={(s) => void handleBook(s)}
            onRequestCancel={(s) =>
              setConfirmAction({ type: "cancel", shipment: s })
            }
            onRequestDelete={(s) =>
              setConfirmAction({ type: "delete", shipment: s })
            }
            onBulkPickup={(selected, clearSelection) => {
              clearSelection();
              navigate("/shipments/pickups", {
                state: { selectedShipmentIds: selected.map((s) => s.id) },
              });
            }}
            onBulkBook={(selected, clearSelection) =>
              void handleBulkBook(selected, clearSelection)
            }
            onBulkCancel={(selected, clearSelection) =>
              setConfirmAction({
                type: "bulk_cancel",
                shipments: selected,
                clearSelection,
              })
            }
          />

          {pagination && pagination.total_pages > 1 && (
            <div className="flex items-center justify-between border-t border-border px-4 py-3 text-xs text-muted-foreground">
              <span>
                Page {pagination.page} of {pagination.total_pages} (
                {pagination.total} shipments)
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

      <ConfirmDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        title={
          confirmAction?.type === "delete"
            ? "Delete Shipment"
            : confirmAction?.type === "bulk_cancel"
              ? "Cancel Selected Shipments"
              : "Cancel Shipment"
        }
        description={
          confirmAction?.type === "delete"
            ? `Are you sure you want to permanently delete shipment ${confirmAction.shipment.tracking_number}? This action cannot be undone.`
            : confirmAction?.type === "bulk_cancel"
              ? `Are you sure you want to cancel ${confirmAction.shipments.length} selected shipment(s)?`
              : `Are you sure you want to cancel shipment ${confirmAction?.shipment.tracking_number ?? ""}?`
        }
        confirmLabel={
          confirmAction?.type === "delete"
            ? "Delete Shipment"
            : "Cancel Shipment(s)"
        }
        variant={confirmAction?.type === "delete" ? "destructive" : "warning"}
        loading={
          bulkBusy ||
          (confirmAction !== null &&
            confirmAction.type !== "bulk_cancel" &&
            busyId === confirmAction.shipment.id)
        }
        onConfirm={handleConfirmedAction}
      />
    </div>
  );
}
