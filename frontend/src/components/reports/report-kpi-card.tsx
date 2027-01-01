import type { ReactNode } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "cn";

interface ReportKpiCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon?: ReactNode;
  valueClassName?: string;
  iconClassName?: string;
  loading?: boolean;
}

export function ReportKpiCard({
  label,
  value,
  sublabel,
  icon,
  valueClassName,
  iconClassName,
  loading = false,
}: ReportKpiCardProps) {
  return (
    <Card className="rounded-2xl border-border/80 py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">{label}</p>
          {loading ? (
            <Skeleton className="mt-2 h-7 w-24" />
          ) : (
            <p
              className={cn(
                "mt-1 truncate text-xl font-bold tabular-nums text-foreground",
                valueClassName,
              )}
            >
              {value}
            </p>
          )}
          {sublabel && (
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {sublabel}
            </p>
          )}
        </div>
        {icon && (
          <div
            className={cn(
              "flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary",
              iconClassName,
            )}
          >
            {icon}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
