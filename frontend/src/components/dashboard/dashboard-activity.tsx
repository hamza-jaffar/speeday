import {
  Activity,
  ArrowRight,
  CalendarClock,
  MapPin,
  Package,
  Truck,
} from "lucide-react";
import { Link } from "react-router-dom";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type {
  RecentPickupRequestItem,
  RecentShipmentItem,
  RecentTrackingUpdateItem,
} from "@/types/dashboard";

function formatShortDateTime(dateStr: string): string {
  const date = new Date(dateStr.replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

function ActivitySkeletonRows({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center justify-between gap-3 rounded-xl border border-border/50 p-3"
        >
          <div className="space-y-1.5">
            <Skeleton className="h-3.5 w-28" />
            <Skeleton className="h-3 w-40" />
          </div>
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
      ))}
    </div>
  );
}

export function DashboardActivity({
  shipments,
  trackingUpdates,
  pickupRequests,
  loading,
}: {
  shipments: RecentShipmentItem[];
  trackingUpdates: RecentTrackingUpdateItem[];
  pickupRequests: RecentPickupRequestItem[];
  loading: boolean;
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-3">
      {/* Recent Shipments */}
      <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Package size={16} className="text-primary" />
              Recent Shipments
            </CardTitle>
            <CardDescription>Latest parcels created</CardDescription>
          </div>
          <Link
            to="/shipments"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            View all
            <ArrowRight size={13} />
          </Link>
        </CardHeader>
        <CardContent className="pt-0">
          {loading && shipments.length === 0 ? (
            <ActivitySkeletonRows />
          ) : shipments.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-5 text-center">
              <Package size={24} className="text-muted-foreground/50" />
              <p className="mt-2 text-sm font-medium text-foreground">
                No recent shipments
              </p>
              <Link
                to="/shipments/create"
                className="mt-1.5 text-xs font-medium text-primary hover:underline"
              >
                Create your first shipment
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {shipments.map((shipment) => (
                <Link
                  key={shipment.id}
                  to={`/shipments/${shipment.tracking_number}`}
                  className="-mx-2 flex items-start justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-mono text-xs font-semibold text-foreground">
                        {shipment.tracking_number}
                      </span>
                      <span className="text-[10px] uppercase text-muted-foreground">
                        {shipment.payment_type}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {shipment.receiver_name} · {shipment.delivery_city}
                    </p>
                    <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">
                      {shipment.payment_type === "cod"
                        ? formatCurrency(shipment.cod_amount, shipment.currency)
                        : "Prepaid"}{" "}
                      · {formatShortDateTime(shipment.created_at)}
                    </p>
                  </div>
                  <ShipmentStatusBadge
                    status={shipment.status}
                    className="shrink-0"
                  />
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Latest Tracking Updates */}
      <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Activity size={16} className="text-primary" />
              Latest Tracking Updates
            </CardTitle>
            <CardDescription>Real-time parcel event feed</CardDescription>
          </div>
          <Link
            to="/shipments"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            Track
            <ArrowRight size={13} />
          </Link>
        </CardHeader>
        <CardContent className="pt-0">
          {loading && trackingUpdates.length === 0 ? (
            <ActivitySkeletonRows />
          ) : trackingUpdates.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-5 text-center">
              <Activity size={24} className="text-muted-foreground/50" />
              <p className="mt-2 text-sm font-medium text-foreground">
                No tracking updates yet
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Shipment milestones and courier scans will show up here.
              </p>
            </div>
          ) : (
            <div className="relative space-y-0">
              {trackingUpdates.map((event, idx) => (
                <Link
                  key={event.id}
                  to={`/shipments/${event.tracking_number}`}
                  className="group relative -mx-2 flex gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/40"
                >
                  <div className="relative flex flex-col items-center">
                    <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-primary ring-4 ring-accent" />
                    {idx < trackingUpdates.length - 1 && (
                      <span className="mt-1 h-full w-px bg-border" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 pb-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="truncate font-mono text-xs font-semibold text-foreground group-hover:text-primary">
                        {event.tracking_number}
                      </span>
                      <ShipmentStatusBadge
                        status={event.status}
                        className="shrink-0 px-2 py-0 text-[10px]"
                      />
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-foreground/90">
                      {event.description}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
                      {event.location && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={11} />
                          {event.location}
                        </span>
                      )}
                      <span>{formatShortDateTime(event.event_time)}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Pickup Requests */}
      <Card className="rounded-2xl border-border/80 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="flex flex-row items-start justify-between gap-2 pb-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-semibold">
              <Truck size={16} className="text-primary" />
              Recent Pickup Requests
            </CardTitle>
            <CardDescription>Scheduled courier collections</CardDescription>
          </div>
          <Link
            to="/shipments/pickups"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            View all
            <ArrowRight size={13} />
          </Link>
        </CardHeader>
        <CardContent className="pt-0">
          {loading && pickupRequests.length === 0 ? (
            <ActivitySkeletonRows />
          ) : pickupRequests.length === 0 ? (
            <div className="flex h-44 flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/20 p-5 text-center">
              <Truck size={24} className="text-muted-foreground/50" />
              <p className="mt-2 text-sm font-medium text-foreground">
                No pickup requests
              </p>
              <Link
                to="/shipments/pickups"
                className="mt-1.5 text-xs font-medium text-primary hover:underline"
              >
                Request a courier pickup
              </Link>
            </div>
          ) : (
            <div className="divide-y divide-border/60">
              {pickupRequests.map((pickup) => (
                <div
                  key={pickup.id}
                  className="flex items-start justify-between gap-3 py-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-mono text-xs font-semibold text-foreground">
                      {pickup.pickup_reference}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {pickup.pickup_contact_name} · {pickup.pickup_city}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-muted-foreground">
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock size={11} />
                        {formatDate(pickup.requested_date)}
                        {pickup.preferred_time
                          ? ` (${pickup.preferred_time})`
                          : ""}
                      </span>
                      <span className="font-medium text-foreground/80">
                        {pickup.total_parcels} parcel
                        {pickup.total_parcels === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>
                  <ShipmentStatusBadge
                    status={pickup.status}
                    className="shrink-0"
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
