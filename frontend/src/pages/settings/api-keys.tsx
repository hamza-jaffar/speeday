import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  KeyRound,
  LoaderCircle,
  Plus,
  RefreshCw,
  ShieldBan,
} from "lucide-react";
import { toast } from "sonner";

import { CreateApiKeyDialog } from "@/components/api-keys/create-api-key-dialog";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { extractApiError } from "@/lib/axios";
import { apiKeyService } from "@/services/api-key.service";
import type {
  ApiKeyRecord,
  ApiKeyScopeOption,
  ApiKeyStatus,
  ApiKeysPagination,
} from "@/types/api-key";

const STATUS_STYLES: Record<
  ApiKeyStatus,
  { label: string; className: string }
> = {
  active: {
    label: "Active",
    className:
      "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  },
  revoked: {
    label: "Revoked",
    className:
      "border-destructive/30 bg-destructive/10 text-destructive",
  },
  expired: {
    label: "Expired",
    className:
      "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  },
};

function formatDateTime(value: string | null): string {
  if (!value) return "—";
  const parsed = new Date(value.replace(" ", "T"));
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(value: string | null): string {
  if (!value) return "Never";
  const parsed = new Date(value.replace(" ", "T"));
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export default function ApiKeysPage() {
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [availableScopes, setAvailableScopes] = useState<ApiKeyScopeOption[]>(
    [],
  );
  const [pagination, setPagination] = useState<ApiKeysPagination>({
    page: 1,
    per_page: 20,
    total: 0,
    total_pages: 1,
  });
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const [createOpen, setCreateOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<ApiKeyRecord | null>(null);
  const [revoking, setRevoking] = useState(false);

  const loadKeys = useCallback(
    async (targetPage: number, isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError("");

      try {
        const res = await apiKeyService.list({
          page: targetPage,
          per_page: 20,
        });
        setKeys(res.api_keys);
        setAvailableScopes(res.available_scopes);
        setPagination(res.pagination);
      } catch (err) {
        setError(
          extractApiError(err, "Failed to load API keys.").message,
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [],
  );

  useEffect(() => {
    void loadKeys(page);
  }, [loadKeys, page]);

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      await apiKeyService.revoke(revokeTarget.id);
      toast.success(`API key "${revokeTarget.name}" has been revoked.`);
      setRevokeTarget(null);
      await loadKeys(page, true);
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to revoke API key.").message,
      );
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="API Keys"
          description="Create, manage, and revoke API credentials for external integrations."
        />
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void loadKeys(page, true)}
            disabled={loading || refreshing}
          >
            <RefreshCw
              size={14}
              className={refreshing ? "animate-spin" : ""}
            />
            <span>Refresh</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => setCreateOpen(true)}
            disabled={availableScopes.length === 0 && loading}
          >
            <Plus size={15} />
            <span>Create API Key</span>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="border-b border-border/60">
          <CardTitle className="flex items-center gap-2 text-base">
            <KeyRound size={18} className="text-primary" />
            <span>Merchant API Credentials</span>
          </CardTitle>
          <CardDescription>
            Authenticate external requests using{" "}
            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px]">
              Authorization: Bearer spd_live_...
            </code>
            . Secrets are hashed and never stored in plaintext.
          </CardDescription>
        </CardHeader>

        <CardContent className="p-0">
          {loading ? (
            <div className="flex min-h-60 items-center justify-center gap-2 text-sm text-muted-foreground">
              <LoaderCircle size={20} className="animate-spin text-primary" />
              <span>Loading API keys...</span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-destructive/10 text-destructive">
                <AlertTriangle size={20} />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-medium text-foreground">
                  Unable to load API keys
                </p>
                <p className="text-xs text-muted-foreground">{error}</p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void loadKeys(page)}
              >
                Try Again
              </Button>
            </div>
          ) : keys.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
                <KeyRound size={22} />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-foreground">
                  No API keys yet
                </p>
                <p className="max-w-sm text-xs text-muted-foreground">
                  Create your first API key to allow external systems to
                  authenticate securely with SPEEDAY.
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                onClick={() => setCreateOpen(true)}
                className="mt-1"
              >
                <Plus size={15} />
                <span>Create API Key</span>
              </Button>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/40">
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Key</TableHead>
                      <TableHead>Scopes</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Created</TableHead>
                      <TableHead>Last Used</TableHead>
                      <TableHead>Expires</TableHead>
                      <TableHead className="text-right">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {keys.map((apiKey) => {
                      const statusMeta = STATUS_STYLES[apiKey.status];
                      const canRevoke = apiKey.status === "active";

                      return (
                        <TableRow key={apiKey.id}>
                          <TableCell className="font-medium text-foreground">
                            {apiKey.name}
                          </TableCell>
                          <TableCell>
                            <code className="rounded bg-muted px-2 py-1 font-mono text-xs text-foreground">
                              {apiKey.masked_key}
                            </code>
                          </TableCell>
                          <TableCell>
                            <div className="flex max-w-xs flex-wrap gap-1">
                              {apiKey.scopes.map((scope) => (
                                <Badge
                                  key={scope}
                                  variant="secondary"
                                  className="font-mono text-[10px]"
                                >
                                  {scope}
                                </Badge>
                              ))}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={statusMeta.className}
                            >
                              {statusMeta.label}
                            </Badge>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                            {formatDateTime(apiKey.created_at)}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                            {apiKey.last_used_at
                              ? formatDateTime(apiKey.last_used_at)
                              : "Never"}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                            {apiKey.status === "revoked" && apiKey.revoked_at
                              ? `Revoked ${formatDate(apiKey.revoked_at)}`
                              : formatDate(apiKey.expires_at)}
                          </TableCell>
                          <TableCell className="text-right">
                            {canRevoke ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-8 gap-1.5 border-destructive/30 text-destructive hover:bg-destructive/10 hover:text-destructive"
                                onClick={() => setRevokeTarget(apiKey)}
                              >
                                <ShieldBan size={13} />
                                <span>Revoke</span>
                              </Button>
                            ) : (
                              <span className="text-xs text-muted-foreground">
                                —
                              </span>
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {pagination.total_pages > 1 && (
                <div className="flex items-center justify-between border-t border-border/60 px-4 py-3 text-xs text-muted-foreground">
                  <span>
                    Showing page {pagination.page} of {pagination.total_pages}{" "}
                    ({pagination.total} total)
                  </span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={page <= 1 || loading || refreshing}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={
                        page >= pagination.total_pages || loading || refreshing
                      }
                      onClick={() =>
                        setPage((p) =>
                          Math.min(pagination.total_pages, p + 1),
                        )
                      }
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <CreateApiKeyDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
        availableScopes={availableScopes}
        onCreated={() => {
          setPage(1);
          void loadKeys(1, true);
        }}
      />

      <ConfirmDialog
        open={revokeTarget !== null}
        onOpenChange={(nextOpen) => {
          if (!nextOpen && !revoking) {
            setRevokeTarget(null);
          }
        }}
        title="Revoke API Key?"
        description={
          revokeTarget
            ? `Are you sure you want to revoke "${revokeTarget.name}" (${revokeTarget.key_prefix})? Any external applications using this key will immediately lose API access. This action cannot be undone.`
            : ""
        }
        confirmLabel="Revoke Key"
        cancelLabel="Cancel"
        variant="destructive"
        loading={revoking}
        onConfirm={handleConfirmRevoke}
      />
    </div>
  );
}
