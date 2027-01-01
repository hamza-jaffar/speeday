import { Badge } from "@/components/ui/badge";
import { cn } from "cn";

const STATUS_STYLES: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  booked: "bg-blue-50 text-blue-700 border-blue-200",
  pickup_requested: "bg-indigo-50 text-indigo-700 border-indigo-200",
  picked_up: "bg-purple-50 text-purple-700 border-purple-200",
  in_transit: "bg-sky-50 text-sky-700 border-sky-200",
  out_for_delivery: "bg-cyan-50 text-cyan-700 border-cyan-200",
  delivered: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  processed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  valid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  validated: "bg-blue-50 text-blue-700 border-blue-200",
  approved: "bg-blue-50 text-blue-700 border-blue-200",
  confirmed: "bg-blue-50 text-blue-700 border-blue-200",
  assigned: "bg-indigo-50 text-indigo-700 border-indigo-200",
  requested: "bg-amber-50 text-amber-700 border-amber-200",
  processing: "bg-sky-50 text-sky-700 border-sky-200",
  received: "bg-emerald-50 text-emerald-700 border-emerald-200",
  delivery_failed: "bg-orange-50 text-orange-700 border-orange-200",
  returned: "bg-rose-50 text-rose-700 border-rose-200",
  cancelled: "bg-zinc-100 text-zinc-600 border-zinc-200",
  withdrawn: "bg-zinc-100 text-zinc-600 border-zinc-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
  failed: "bg-red-50 text-red-700 border-red-200",
  invalid: "bg-red-50 text-red-700 border-red-200",
  verified: "bg-emerald-50 text-emerald-700 border-emerald-200",
  inactive: "bg-zinc-100 text-zinc-600 border-zinc-200",
  collected: "bg-emerald-50 text-emerald-700 border-emerald-200",
  partially_collected: "bg-amber-50 text-amber-700 border-amber-200",
  reversed: "bg-rose-50 text-rose-700 border-rose-200",
  available: "bg-emerald-50 text-emerald-700 border-emerald-200",
  settled: "bg-blue-50 text-blue-700 border-blue-200",
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
};

export function ShipmentStatusBadge({
  status,
  className,
}: {
  status: string;
  className?: string;
}) {
  const label = status.replace(/_/g, " ");
  const style =
    STATUS_STYLES[status] ?? "bg-muted text-muted-foreground border-border";

  return (
    <Badge
      variant="outline"
      className={cn(
        "px-2.5 py-0.5 text-[11px] font-semibold capitalize",
        style,
        className,
      )}
    >
      {label}
    </Badge>
  );
}
