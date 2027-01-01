import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  LoaderCircle,
  MapPin,
  Package,
  Search,
  Truck,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import Logo from "@/components/logo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { extractApiError } from "@/lib/axios";
import { publicTrackingService } from "@/services/public-tracking.service";
import type {
  PublicTrackingDetail,
  PublicTrackingSummary,
} from "@/types/public-tracking";

const STATUS_BANNERS: Record<
  string,
  { label: string; className: string }
> = {
  delivered: {
    label: "This shipment has been delivered.",
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700",
  },
  delivery_failed: {
    label: "Delivery attempt failed. Awaiting merchant advice or next attempt.",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-800",
  },
  returned: {
    label: "This shipment has been returned (RTO).",
    className: "border-rose-500/30 bg-rose-500/10 text-rose-700",
  },
  cancelled: {
    label: "This shipment was cancelled.",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
};

export default function PublicTrackingPage() {
  const { cn: routeCn } = useParams();
  const navigate = useNavigate();

  const [query, setQuery] = useState(routeCn ?? "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [detail, setDetail] = useState<PublicTrackingDetail | null>(null);
  const [matches, setMatches] = useState<PublicTrackingSummary[]>([]);

  const performLookup = useCallback(async (input: string, exactCn = false) => {
    const cleaned = input.trim();
    if (!cleaned) return;
    setLoading(true);
    setError("");
    setDetail(null);
    setMatches([]);

    try {
      const res = exactCn
        ? await publicTrackingService.byCn(cleaned)
        : await publicTrackingService.search(cleaned);

      if (res.exact_match && res.shipment) {
        setDetail(res.shipment);
      } else {
        setMatches(res.matches);
        if (res.matches.length === 0) {
          setError("No shipments found matching your search.");
        }
      }
    } catch (err) {
      setError(
        extractApiError(err, "Unable to find shipment tracking information.")
          .message,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (routeCn) {
      setQuery(routeCn);
      void performLookup(routeCn, true);
    }
  }, [routeCn, performLookup]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) return;
    if (cleaned.toUpperCase().startsWith("SPD-")) {
      navigate(`/track/${encodeURIComponent(cleaned)}`);
    } else {
      void performLookup(cleaned, false);
    }
  };

  const banner = detail ? STATUS_BANNERS[detail.summary.status] : undefined;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card px-4 py-3">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Link to="/track" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-sm font-bold text-primary-foreground">
              S
            </div>
            <Logo className="text-lg" />
          </Link>
          <Button variant="outline" size="sm" render={<Link to="/login" />}>
            Merchant Login
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-4 py-10">
        <div className="text-center">
          <h1 className="text-2xl font-bold tracking-tight">
            Track Your Shipment
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Enter your tracking number (CN), phone number, receiver name, or
            order reference.
          </p>
        </div>

        <form
          onSubmit={handleSearch}
          className="mx-auto flex max-w-xl items-center gap-2"
        >
          <div className="relative flex-1">
            <Search
              size={14}
              className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., SPD-20261231-XXXXXX"
              className="pl-8"
            />
          </div>
          <Button type="submit" size="sm" disabled={loading}>
            {loading && <LoaderCircle size={14} className="animate-spin" />}
            <span>Track</span>
          </Button>
        </form>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            <AlertTriangle size={16} />
            <span>{error}</span>
          </div>
        )}

        {matches.length > 1 && !detail && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Multiple Shipments Found ({matches.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {matches.map((m) => (
                <button
                  key={m.tracking_number}
                  type="button"
                  onClick={() =>
                    navigate(`/track/${encodeURIComponent(m.tracking_number)}`)
                  }
                  className="flex w-full items-center justify-between rounded-lg border p-3 text-left transition hover:bg-muted/50"
                >
                  <div>
                    <p className="font-mono text-sm font-semibold">
                      {m.tracking_number}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {m.origin_city} → {m.destination_city} · {m.receiver_name}
                    </p>
                  </div>
                  <Badge variant="outline" className="capitalize">
                    {m.status.replace(/_/g, " ")}
                  </Badge>
                </button>
              ))}
            </CardContent>
          </Card>
        )}

        {detail && (
          <div className="space-y-5">
            {banner && (
              <div
                className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${banner.className}`}
              >
                <CheckCircle2 size={16} />
                <span>{banner.label}</span>
              </div>
            )}

            <Card>
              <CardContent className="grid gap-4 p-6 sm:grid-cols-2 lg:grid-cols-4">
                <div>
                  <p className="text-xs text-muted-foreground">Tracking Number</p>
                  <p className="mt-1 font-mono text-sm font-bold">
                    {detail.summary.tracking_number}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Current Status</p>
                  <Badge className="mt-1 capitalize">
                    {detail.summary.status.replace(/_/g, " ")}
                  </Badge>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Route</p>
                  <p className="mt-1 flex items-center gap-1 text-sm font-medium">
                    <Truck size={14} className="text-primary" />
                    {detail.summary.origin_city} →{" "}
                    {detail.summary.destination_city}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-muted-foreground">Booked Date</p>
                  <p className="mt-1 text-sm font-medium">
                    {new Date(
                      detail.summary.booked_at.replace(" ", "T"),
                    ).toLocaleDateString()}
                  </p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Package size={16} className="text-primary" />
                  <span>Tracking Timeline</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {detail.events.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No tracking events recorded yet.
                  </p>
                ) : (
                  <ol className="space-y-4 border-l-2 border-border pl-5">
                    {detail.events.map((ev) => (
                      <li key={ev.id} className="relative space-y-0.5">
                        <span className="absolute -left-[25px] top-1 h-2.5 w-2.5 rounded-full bg-primary" />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold capitalize">
                            {ev.status.replace(/_/g, " ")}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {ev.event_time}
                          </span>
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {ev.description}
                        </p>
                        {ev.location && (
                          <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                            <MapPin size={11} />
                            <span>{ev.location}</span>
                          </p>
                        )}
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
