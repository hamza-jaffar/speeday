import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  LoaderCircle,
  RefreshCw,
  ShoppingBag,
  Unplug,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import Heading from "@/components/ui/heading";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { extractApiError } from "@/lib/axios";
import { shopifyService } from "@/services/shopify.service";
import type {
  ShopifyConnectionStatus,
  ShopifyMappingsResponse,
} from "@/types/shopify";

export default function ShopifyIntegrationPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [status, setStatus] = useState<ShopifyConnectionStatus | null>(null);
  const [mappingsData, setMappingsData] =
    useState<ShopifyMappingsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [shopDomain, setShopDomain] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [toggling, setToggling] = useState(false);
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [statusRes, ordersRes] = await Promise.all([
        shopifyService.getStatus(),
        shopifyService.listOrders({ page: 1, per_page: 10 }),
      ]);
      setStatus(statusRes);
      setMappingsData(ordersRes);
    } catch (err) {
      setError(
        extractApiError(err, "Failed to load Shopify integration status.")
          .message,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Surface OAuth callback result toast once
  useEffect(() => {
    const connected = searchParams.get("connected");
    const oauthError = searchParams.get("error");
    if (connected === "1") {
      toast.success("Shopify store connected successfully.");
      searchParams.delete("connected");
      setSearchParams(searchParams, { replace: true });
    } else if (oauthError) {
      toast.error(oauthError);
      searchParams.delete("error");
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = shopDomain.trim();
    if (!cleaned) {
      toast.error("Please enter your Shopify store domain.");
      return;
    }

    setConnecting(true);
    try {
      const authUrl = await shopifyService.initiateConnect(cleaned);
      window.location.href = authUrl;
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to initiate Shopify OAuth connection.")
          .message,
      );
      setConnecting(false);
    }
  };

  const handleToggleAutoSync = async () => {
    if (!status) return;
    setToggling(true);
    try {
      const updated = await shopifyService.toggleAutoSync(
        !status.auto_sync_enabled,
      );
      setStatus(updated);
      toast.success(
        updated.auto_sync_enabled
          ? "Automatic order synchronization enabled."
          : "Automatic order synchronization disabled.",
      );
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to update automatic sync setting.")
          .message,
      );
    } finally {
      setToggling(false);
    }
  };

  const handleConfirmDisconnect = async () => {
    setDisconnecting(true);
    try {
      const updated = await shopifyService.disconnect();
      setStatus(updated);
      setDisconnectOpen(false);
      toast.success(
        "Shopify store disconnected. Existing shipments remain intact.",
      );
      await loadData();
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to disconnect Shopify store.").message,
      );
    } finally {
      setDisconnecting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-72 items-center justify-center">
        <LoaderCircle size={28} className="animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="Shopify Integration"
          description="Connect your Shopify store to automatically sync new orders into SPEEDAY shipments."
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadData()}
          className="h-9 rounded-lg"
        >
          <RefreshCw size={14} />
          <span>Refresh</span>
        </Button>
      </div>

      {error && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {error}
        </div>
      )}

      {status && !status.is_configured && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-800">
          <AlertTriangle size={18} className="mt-0.5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">
              Shopify app credentials not configured
            </p>
            <p className="mt-0.5">
              Set <code className="font-mono">SHOPIFY_API_KEY</code>,{" "}
              <code className="font-mono">SHOPIFY_API_SECRET</code>, and{" "}
              <code className="font-mono">SHOPIFY_ENCRYPTION_KEY</code> in{" "}
              <code className="font-mono">backend/.env</code> to enable live
              OAuth connections.
            </p>
          </div>
        </div>
      )}

      {/* Connection Card */}
      {status?.connected ? (
        <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardHeader className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                <ShoppingBag size={22} />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-lg">
                    {status.shop_domain}
                  </CardTitle>
                  <Badge
                    variant="outline"
                    className="border-emerald-200 bg-emerald-50 text-emerald-700"
                  >
                    <CheckCircle2 size={12} className="mr-1" />
                    Connected
                  </Badge>
                </div>
                <CardDescription className="text-xs">
                  Official Shopify OAuth connection active
                </CardDescription>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disconnecting}
              onClick={() => setDisconnectOpen(true)}
              className="h-9 rounded-lg text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            >
              <Unplug size={14} />
              <span>Disconnect Store</span>
            </Button>
          </CardHeader>

          <CardContent className="w-full space-y-5 pt-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs">
                <p className="text-muted-foreground">Connected Date</p>
                <p className="mt-1 font-semibold text-foreground">
                  {status.connected_at
                    ? new Date(status.connected_at).toLocaleString()
                    : "—"}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs">
                <p className="text-muted-foreground">Last Synchronization</p>
                <p className="mt-1 font-semibold text-foreground">
                  {status.last_synced_at
                    ? new Date(status.last_synced_at).toLocaleString()
                    : "No orders synced yet"}
                </p>
              </div>
              <div className="rounded-xl border border-border bg-muted/30 p-3.5 text-xs">
                <p className="text-muted-foreground">Granted Scopes</p>
                <p className="mt-1 font-mono font-medium text-foreground">
                  {status.granted_scopes || "read_orders"}
                </p>
              </div>
            </div>

            {/* Auto-Sync Toggle Row */}
            <div className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Automatic Order Synchronization
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {status.auto_sync_enabled
                    ? "New Shopify orders will automatically create SPEEDAY shipments using your default pickup address."
                    : "Paused. Incoming Shopify orders will be ignored while keeping your connection and past shipments intact."}
                </p>
              </div>
              <Button
                type="button"
                variant={status.auto_sync_enabled ? "default" : "outline"}
                size="sm"
                disabled={toggling}
                onClick={() => void handleToggleAutoSync()}
                className="h-9 shrink-0 rounded-lg px-4"
              >
                {toggling && (
                  <LoaderCircle size={14} className="animate-spin" />
                )}
                <span>
                  {status.auto_sync_enabled ? "Enabled" : "Disabled"}
                </span>
              </Button>
            </div>

            {status.last_error && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-800">
                <strong>Last notice:</strong> {status.last_error}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
          <CardHeader className="border-b border-border pb-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                <ShoppingBag size={22} />
              </div>
              <div>
                <CardTitle className="text-lg">
                  Connect Your Shopify Store
                </CardTitle>
                <CardDescription className="text-xs">
                  Authorize SPEEDAY via official Shopify OAuth to sync orders
                  automatically using minimum permissions (
                  <code className="font-mono">read_orders</code>).
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="w-full pt-5">
            <form
              onSubmit={handleConnect}
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
            >
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="shop_domain" className="text-xs font-medium">
                  Shopify Store Domain
                </Label>
                <Input
                  id="shop_domain"
                  value={shopDomain}
                  onChange={(e) => setShopDomain(e.target.value)}
                  placeholder="your-store.myshopify.com"
                  className="h-10 text-sm"
                  disabled={connecting}
                />
              </div>
              <Button
                type="submit"
                disabled={connecting || !shopDomain.trim()}
                className="h-10 shrink-0 rounded-lg px-5 font-semibold"
              >
                {connecting ? (
                  <LoaderCircle size={16} className="animate-spin" />
                ) : (
                  <ExternalLink size={15} />
                )}
                <span>{connecting ? "Redirecting..." : "Connect Shopify"}</span>
              </Button>
            </form>
            {status?.disconnected_at && status.shop_domain && (
              <p className="mt-3 text-xs text-muted-foreground">
                Previously connected to{" "}
                <strong className="text-foreground">
                  {status.shop_domain}
                </strong>{" "}
                (disconnected{" "}
                {new Date(status.disconnected_at).toLocaleString()}).
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Order Sync Log */}
      <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="border-b border-border py-4">
          <CardTitle className="text-base">
            Recent Shopify Order Sync History
          </CardTitle>
          <CardDescription className="text-xs">
            Tracks synced, skipped, cancelled, and failed Shopify order webhook
            events.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {!mappingsData?.mappings.length ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No Shopify orders have been synchronized yet.
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead>Shopify Order</TableHead>
                  <TableHead>Shipment</TableHead>
                  <TableHead>Payment</TableHead>
                  <TableHead>Sync Status</TableHead>
                  <TableHead>Notes / Error</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {mappingsData.mappings.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="font-mono text-xs font-semibold">
                      {m.shopify_order_number || m.shopify_order_id}
                    </TableCell>
                    <TableCell className="text-xs">
                      {m.tracking_number ? (
                        <Link
                          to={`/shipments/${m.tracking_number}`}
                          className="font-mono font-semibold text-primary hover:underline"
                        >
                          {m.tracking_number}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell className="text-xs uppercase text-muted-foreground">
                      {m.payment_type || "—"}
                    </TableCell>
                    <TableCell>
                      <ShipmentStatusBadge
                        status={
                          m.sync_status === "synced"
                            ? "completed"
                            : m.sync_status === "skipped"
                              ? "pending"
                              : m.sync_status
                        }
                      />
                    </TableCell>
                    <TableCell
                      className="max-w-[260px] truncate text-xs text-muted-foreground"
                      title={m.error_message ?? undefined}
                    >
                      {m.error_message || "—"}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {new Date(m.created_at).toLocaleDateString()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={disconnectOpen}
        onOpenChange={setDisconnectOpen}
        title="Disconnect Shopify Store"
        description={`Disconnect ${status?.shop_domain}? Automatic order syncing will stop and credentials will be cleared, but all existing SPEEDAY shipments and order history will be preserved.`}
        confirmLabel="Disconnect Store"
        variant="destructive"
        loading={disconnecting}
        onConfirm={handleConfirmDisconnect}
      />
    </div>
  );
}
