import { useEffect, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  AlertTriangle,
  Check,
  Copy,
  KeyRound,
  LoaderCircle,
  ShieldAlert,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { extractApiError } from "@/lib/axios";
import { createApiKeySchema } from "@/schemas/api-key.schema";
import { apiKeyService } from "@/services/api-key.service";
import type { ApiKeyScopeOption, CreateApiKeyResponse } from "@/types/api-key";

interface CreateApiKeyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  availableScopes: ApiKeyScopeOption[];
  onCreated: () => void;
}

export function CreateApiKeyDialog({
  open,
  onOpenChange,
  availableScopes,
  onCreated,
}: CreateApiKeyDialogProps) {
  const [name, setName] = useState("");
  const [selectedScopes, setSelectedScopes] = useState<string[]>([]);
  const [expiresAt, setExpiresAt] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");

  // One-time secret is held strictly in transient React state and wiped on close.
  const [createdResult, setCreatedResult] =
    useState<CreateApiKeyResponse | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!open) {
      setName("");
      setSelectedScopes([]);
      setExpiresAt("");
      setFieldErrors({});
      setFormError("");
      setCreatedResult(null);
      setCopied(false);
    }
  }, [open]);

  const toggleScope = (scopeKey: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scopeKey)
        ? prev.filter((item) => item !== scopeKey)
        : [...prev, scopeKey],
    );
    setFieldErrors((prev) => {
      if (!prev.scopes) return prev;
      const next = { ...prev };
      delete next.scopes;
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFieldErrors({});

    const parsed = createApiKeySchema.safeParse({
      name,
      scopes: selectedScopes,
      expires_at: expiresAt || null,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      return;
    }

    setSubmitting(true);
    try {
      const result = await apiKeyService.create({
        name: parsed.data.name,
        scopes: parsed.data.scopes,
        expires_at: parsed.data.expires_at ? parsed.data.expires_at : null,
      });

      setCreatedResult(result);
      toast.success("API key created successfully.");
      onCreated();
    } catch (err) {
      const normalized = extractApiError(err, "Failed to create API key.");
      setFormError(normalized.message);
      setFieldErrors(normalized.fieldErrors as Record<string, string>);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopySecret = async () => {
    if (!createdResult?.secret) return;
    try {
      await navigator.clipboard.writeText(createdResult.secret);
      setCopied(true);
      toast.success("API key copied to clipboard.");
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      toast.error("Unable to copy automatically. Please copy the key manually.");
    }
  };

  const handleClose = () => {
    if (submitting) return;
    setCreatedResult(null);
    onOpenChange(false);
  };

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(nextOpen) => {
        if (!submitting) {
          if (!nextOpen) {
            setCreatedResult(null);
          }
          onOpenChange(nextOpen);
        }
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0" />
        <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 text-card-foreground shadow-xl transition duration-150 data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
          {!createdResult ? (
            <>
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <KeyRound size={20} />
                  </div>
                  <div>
                    <DialogPrimitive.Title className="text-base font-semibold text-foreground">
                      Create API Key
                    </DialogPrimitive.Title>
                    <DialogPrimitive.Description className="text-sm text-muted-foreground">
                      Generate a scoped credential for external integrations.
                    </DialogPrimitive.Description>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={submitting}
                  className="rounded-md p-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-50"
                  aria-label="Close dialog"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-5">
                {formError && (
                  <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5 text-xs text-destructive">
                    <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="api-key-name">Key Name</Label>
                  <Input
                    id="api-key-name"
                    type="text"
                    placeholder="e.g., Production ERP Integration"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      if (fieldErrors.name) {
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          delete next.name;
                          return next;
                        });
                      }
                    }}
                    disabled={submitting}
                    maxLength={120}
                    autoComplete="off"
                  />
                  {fieldErrors.name && (
                    <p className="text-xs text-destructive">
                      {fieldErrors.name}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label>Permissions / Scopes</Label>
                  <div className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
                    {availableScopes.map((scope) => {
                      const checked = selectedScopes.includes(scope.key);
                      const inputId = `scope-${scope.key}`;
                      return (
                        <label
                          key={scope.key}
                          htmlFor={inputId}
                          className={`flex cursor-pointer items-start gap-3 rounded-md border p-2.5 transition-colors ${
                            checked
                              ? "border-primary/40 bg-primary/5"
                              : "border-transparent hover:bg-muted/50"
                          }`}
                        >
                          <Checkbox
                            id={inputId}
                            checked={checked}
                            onCheckedChange={() => toggleScope(scope.key)}
                            disabled={submitting}
                            className="mt-0.5"
                          />
                          <div className="space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-foreground">
                                {scope.label}
                              </span>
                              <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                                {scope.key}
                              </code>
                            </div>
                            <p className="text-xs text-muted-foreground">
                              {scope.description}
                            </p>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                  {fieldErrors.scopes && (
                    <p className="text-xs text-destructive">
                      {fieldErrors.scopes}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="api-key-expires">
                    Expiration Date{" "}
                    <span className="font-normal text-muted-foreground">
                      (optional)
                    </span>
                  </Label>
                  <Input
                    id="api-key-expires"
                    type="date"
                    value={expiresAt}
                    min={new Date(Date.now() + 86400000)
                      .toISOString()
                      .slice(0, 10)}
                    onChange={(e) => {
                      setExpiresAt(e.target.value);
                      if (fieldErrors.expires_at) {
                        setFieldErrors((prev) => {
                          const next = { ...prev };
                          delete next.expires_at;
                          return next;
                        });
                      }
                    }}
                    disabled={submitting}
                  />
                  {fieldErrors.expires_at ? (
                    <p className="text-xs text-destructive">
                      {fieldErrors.expires_at}
                    </p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Leave blank for a key that does not expire automatically.
                    </p>
                  )}
                </div>

                <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleClose}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" disabled={submitting}>
                    {submitting && (
                      <LoaderCircle size={15} className="animate-spin" />
                    )}
                    <span>Create API Key</span>
                  </Button>
                </div>
              </form>
            </>
          ) : (
            <div className="space-y-5">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-600">
                  <Check size={20} />
                </div>
                <div>
                  <DialogPrimitive.Title className="text-base font-semibold text-foreground">
                    API Key Created
                  </DialogPrimitive.Title>
                  <DialogPrimitive.Description className="text-sm text-muted-foreground">
                    Copy your secret key for{" "}
                    <strong className="font-medium text-foreground">
                      {createdResult.api_key.name}
                    </strong>{" "}
                    now.
                  </DialogPrimitive.Description>
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-300">
                <ShieldAlert size={16} className="mt-0.5 shrink-0" />
                <p className="leading-relaxed">
                  <strong>Save this secret key somewhere safe.</strong> For your
                  security, this is the only time the full secret will be
                  displayed. Once you close this dialog, it cannot be retrieved
                  again.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="generated-api-secret">Secret API Key</Label>
                <div className="flex items-center gap-2">
                  <Input
                    id="generated-api-secret"
                    type="text"
                    readOnly
                    value={createdResult.secret}
                    className="font-mono text-xs"
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void handleCopySecret()}
                    className="shrink-0 gap-1.5"
                  >
                    {copied ? (
                      <>
                        <Check size={14} className="text-emerald-600" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy size={14} />
                        <span>Copy</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>

              <div className="rounded-lg border border-border bg-muted/30 p-3 text-xs text-muted-foreground">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>Key Prefix</span>
                  <code className="font-mono font-medium text-foreground">
                    {createdResult.api_key.key_prefix}
                  </code>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <span>Authorization Header</span>
                  <code className="font-mono text-[11px] text-foreground">
                    Authorization: Bearer {createdResult.api_key.key_prefix}...
                  </code>
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <Button type="button" onClick={handleClose}>
                  I Have Saved This Key
                </Button>
              </div>
            </div>
          )}
        </DialogPrimitive.Popup>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
