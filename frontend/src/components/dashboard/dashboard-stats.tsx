import {
  Banknote,
  CheckCircle2,
  Clock,
  Package,
  RotateCcw,
  Truck,
} from "lucide-react";
import { Link } from "react-router-dom";

import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { DashboardStats } from "@/types/dashboard";

function formatNumber(value: number): string {
  return new Intl.NumberFormat("en-US").format(value);
}

function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

interface StatCardConfig {
  label: string;
  value: string;
  subtitle: string;
  href: string;
  icon: typeof Package;
  iconClassName: string;
  accentBarClassName: string;
}

export function DashboardStatsGrid({
  stats,
  loading,
}: {
  stats: DashboardStats | null;
  loading: boolean;
}) {
  if (loading && !stats) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, index) => (
          <Card
            key={index}
            className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]"
          >
            <CardContent className="p-5">
              <div className="flex items-start justify-between gap-2">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="h-9 w-9 rounded-xl" />
              </div>
              <Skeleton className="mt-4 h-7 w-20" />
              <Skeleton className="mt-2 h-3 w-28" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  const s = stats ?? {
    total_shipments: 0,
    pending_shipments: 0,
    in_transit_shipments: 0,
    delivered_shipments: 0,
    returned_rto_shipments: 0,
    returned_only_count: 0,
    delivery_failed_count: 0,
    cancelled_shipments: 0,
    total_cod_amount: 0,
    delivered_cod_amount: 0,
    total_returns: 0,
    pending_pickups: 0,
    currency: "PKR",
  };

  const deliveredPercent =
    s.total_shipments > 0
      ? Math.round((s.delivered_shipments / s.total_shipments) * 100)
      : 0;

  const cards: StatCardConfig[] = [
    {
      label: "Total Shipments",
      value: formatNumber(s.total_shipments),
      subtitle:
        s.cancelled_shipments > 0
          ? `${formatNumber(s.cancelled_shipments)} cancelled`
          : "All booked & created",
      href: "/shipments",
      icon: Package,
      iconClassName: "bg-accent text-accent-foreground",
      accentBarClassName: "bg-primary",
    },
    {
      label: "Pending Shipments",
      value: formatNumber(s.pending_shipments),
      subtitle:
        s.pending_pickups > 0
          ? `${formatNumber(s.pending_pickups)} active pickups`
          : "Pending / booked",
      href: "/shipments?status=pending",
      icon: Clock,
      iconClassName: "bg-amber-50 text-amber-600",
      accentBarClassName: "bg-amber-500",
    },
    {
      label: "In Transit",
      value: formatNumber(s.in_transit_shipments),
      subtitle: "Picked up & on the way",
      href: "/shipments?status=in_transit",
      icon: Truck,
      iconClassName: "bg-sky-50 text-sky-600",
      accentBarClassName: "bg-sky-500",
    },
    {
      label: "Delivered",
      value: formatNumber(s.delivered_shipments),
      subtitle: `${deliveredPercent}% of total volume`,
      href: "/shipments?status=delivered",
      icon: CheckCircle2,
      iconClassName: "bg-emerald-50 text-emerald-600",
      accentBarClassName: "bg-emerald-500",
    },
    {
      label: "Returned / RTO",
      value: formatNumber(s.returned_rto_shipments),
      subtitle: `${formatNumber(s.returned_only_count)} returned · ${formatNumber(s.delivery_failed_count)} failed`,
      href: "/shipments/returns",
      icon: RotateCcw,
      iconClassName: "bg-rose-50 text-rose-600",
      accentBarClassName: "bg-rose-500",
    },
    {
      label: "Total COD Amount",
      value: formatCurrency(s.total_cod_amount, s.currency),
      subtitle: `${formatCurrency(s.delivered_cod_amount, s.currency)} delivered`,
      href: "/shipments?payment_type=cod",
      icon: Banknote,
      iconClassName: "bg-violet-50 text-violet-600",
      accentBarClassName: "bg-violet-500",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Link
            key={card.label}
            to={card.href}
            className="group block focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-2xl"
          >
            <Card className="relative h-full overflow-hidden rounded-2xl border-border/80 py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[0_10px_28px_rgba(47,37,26,.08)]">
              <div
                className={`absolute inset-x-0 top-0 h-0.5 opacity-0 transition-opacity duration-200 group-hover:opacity-100 ${card.accentBarClassName}`}
              />
              <CardContent className="flex h-full flex-col justify-between p-5">
                <div className="flex items-start justify-between gap-2">
                  <p className="text-xs font-medium text-muted-foreground">
                    {card.label}
                  </p>
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-200 group-hover:scale-105 ${card.iconClassName}`}
                  >
                    <Icon size={18} />
                  </div>
                </div>
                <div className="mt-3">
                  <p className="truncate text-xl font-bold tracking-[-0.02em] text-foreground tabular-nums">
                    {card.value}
                  </p>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">
                    {card.subtitle}
                  </p>
                </div>
              </CardContent>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}
