import { useCallback, useEffect, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  Building2,
  Eye,
  Landmark,
  LoaderCircle,
  ShieldCheck,
  Undo2,
  X,
} from "lucide-react";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { extractApiError } from "@/lib/axios";
import { financeService } from "@/services/finance.service";
import { profileService } from "@/services/profile.service";
import type { BankAccount } from "@/types/finance";
import type {
  ChangeRequest,
  ChangeRequestListResponse,
  MerchantProfile,
} from "@/types/profile";

interface ChangeRequestsSectionProps {
  merchant: MerchantProfile;
}

const FIELD_LABELS: Record<string, string> = {
  business_email: "Business Email",
  business_phone: "Business Phone",
  business_address: "Business Address",
  city: "City",
  country: "Country",
  bank_name: "Bank Name",
  account_title: "Account Title",
  account_number: "Account Number",
  iban: "IBAN",
  branch_name: "Branch Name",
  branch_code: "Branch Code",
};

export function ChangeRequestsSection({
  merchant,
}: ChangeRequestsSectionProps) {
  const [data, setData] = useState<ChangeRequestListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>([]);

  // Contact modal
  const [contactOpen, setContactOpen] = useState(false);
  const [cEmail, setCEmail] = useState(merchant.business_email);
  const [cPhone, setCPhone] = useState(merchant.business_phone);
  const [cAddress, setCAddress] = useState(merchant.business_address);
  const [cCity, setCCity] = useState(merchant.city);
  const [cCountry, setCCountry] = useState(merchant.country);
  const [cReason, setCReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // Bank modal
  const [bankOpen, setBankOpen] = useState(false);
  const [targetBankId, setTargetBankId] = useState("new");
  const [bName, setBName] = useState("");
  const [bTitle, setBTitle] = useState("");
  const [bNumber, setBNumber] = useState("");
  const [bIban, setBIban] = useState("");
  const [bBranchName, setBBranchName] = useState("");
  const [bBranchCode, setBBranchCode] = useState("");
  const [bReason, setBReason] = useState("");

  // Detail & Withdraw
  const [detailTarget, setDetailTarget] = useState<ChangeRequest | null>(null);
  const [withdrawTarget, setWithdrawTarget] = useState<ChangeRequest | null>(
    null,
  );
  const [withdrawing, setWithdrawing] = useState(false);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    try {
      const res = await profileService.listChangeRequests({
        request_type: typeFilter === "all" ? undefined : typeFilter,
        status: statusFilter === "all" ? undefined : statusFilter,
        per_page: 20,
      });
      setData(res);
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to load change requests.").message,
      );
    } finally {
      setLoading(false);
    }
  }, [typeFilter, statusFilter]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const openContactModal = () => {
    setCEmail(merchant.business_email);
    setCPhone(merchant.business_phone);
    setCAddress(merchant.business_address);
    setCCity(merchant.city);
    setCCountry(merchant.country);
    setCReason("");
    setContactOpen(true);
  };

  const openBankModal = async () => {
    setTargetBankId("new");
    setBName("");
    setBTitle("");
    setBNumber("");
    setBIban("");
    setBBranchName("");
    setBBranchCode("");
    setBReason("");
    setBankOpen(true);
    try {
      const list = await financeService.listBankAccounts();
      setBankAccounts(list.filter((a) => a.status !== "inactive"));
    } catch {
      setBankAccounts([]);
    }
  };

  const handleSubmitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const req = await profileService.submitContactChangeRequest({
        business_email: cEmail,
        business_phone: cPhone,
        business_address: cAddress,
        city: cCity,
        country: cCountry,
        reason: cReason,
      });
      toast.success(
        `Contact change request ${req.request_reference} submitted for approval.`,
      );
      setContactOpen(false);
      await loadRequests();
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to submit contact change request.")
          .message,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitBank = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const req = await profileService.submitBankChangeRequest({
        target_bank_account_id:
          targetBankId !== "new" ? Number(targetBankId) : undefined,
        bank_name: bName,
        account_title: bTitle,
        account_number: bNumber,
        iban: bIban || undefined,
        branch_name: bBranchName || undefined,
        branch_code: bBranchCode || undefined,
        reason: bReason,
      });
      toast.success(
        `Bank change request ${req.request_reference} submitted for approval.`,
      );
      setBankOpen(false);
      await loadRequests();
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to submit bank change request.").message,
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmWithdraw = async () => {
    if (!withdrawTarget) return;
    setWithdrawing(true);
    try {
      await profileService.withdrawChangeRequest(withdrawTarget.id);
      toast.success(`Request ${withdrawTarget.request_reference} withdrawn.`);
      setWithdrawTarget(null);
      await loadRequests();
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to withdraw change request.").message,
      );
    } finally {
      setWithdrawing(false);
    }
  };

  const summary = data?.summary;

  return (
    <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
      <CardHeader className="flex flex-col gap-3 border-b border-border py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <ShieldCheck size={20} />
          </div>
          <div>
            <CardTitle className="text-lg">
              Sensitive Detail Change Requests
            </CardTitle>
            <CardDescription className="text-xs">
              Verified contact and bank/IBAN details require approval. Submit a
              change request with a mandatory reason.
            </CardDescription>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={openContactModal}
            className="h-9 rounded-lg text-xs"
          >
            <Building2 size={14} />
            <span>Request Contact Change</span>
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => void openBankModal()}
            className="h-9 rounded-lg text-xs"
          >
            <Landmark size={14} />
            <span>Request Bank / IBAN Change</span>
          </Button>
        </div>
      </CardHeader>

      <CardContent className="w-full space-y-4 p-4">
        {/* Status Summary & Filters */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200">
              Pending: {summary?.pending_count ?? 0}
            </Badge>
            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">
              Approved: {summary?.approved_count ?? 0}
            </Badge>
            <Badge variant="outline" className="bg-zinc-100 text-zinc-700 border-zinc-200">
              Withdrawn: {summary?.withdrawn_count ?? 0}
            </Badge>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Select
              value={typeFilter}
              onValueChange={(val) => setTypeFilter(val ?? "all")}
            >
              <SelectTrigger className="h-9 w-[170px] text-xs">
                <SelectValue>
                  {typeFilter === "contact_change"
                    ? "Contact Change"
                    : typeFilter === "bank_account_change"
                      ? "Bank / IBAN Change"
                      : "All Types"}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="contact_change">Contact Change</SelectItem>
                <SelectItem value="bank_account_change">
                  Bank / IBAN Change
                </SelectItem>
              </SelectContent>
            </Select>

            <Select
              value={statusFilter}
              onValueChange={(val) => setStatusFilter(val ?? "all")}
            >
              <SelectTrigger className="h-9 w-[140px] text-xs">
                <SelectValue>
                  {statusFilter === "all" ? "All Statuses" : statusFilter}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="approved">Approved</SelectItem>
                <SelectItem value="withdrawn">Withdrawn</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-xl border border-border">
          {loading ? (
            <div className="flex min-h-36 items-center justify-center">
              <LoaderCircle size={22} className="animate-spin text-primary" />
            </div>
          ) : !data?.requests.length ? (
            <div className="p-8 text-center text-xs text-muted-foreground">
              No change requests submitted yet.
            </div>
          ) : (
            <Table>
              <TableHeader className="bg-muted/40">
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Submitted</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.requests.map((req) => (
                  <TableRow key={req.id}>
                    <TableCell className="font-mono text-xs font-semibold text-foreground">
                      {req.request_reference}
                    </TableCell>
                    <TableCell className="text-xs">
                      {req.request_type === "contact_change"
                        ? "Contact Change"
                        : "Bank / IBAN Change"}
                    </TableCell>
                    <TableCell>
                      <p
                        className="max-w-[260px] truncate text-xs text-muted-foreground"
                        title={req.reason}
                      >
                        {req.reason}
                      </p>
                    </TableCell>
                    <TableCell>
                      <ShipmentStatusBadge status={req.status} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                      {new Date(req.created_at).toLocaleDateString()}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          title="View Before / After"
                          onClick={() => setDetailTarget(req)}
                        >
                          <Eye size={15} />
                        </Button>
                        {req.status === "pending" && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            title="Withdraw Request"
                            onClick={() => setWithdrawTarget(req)}
                            className="text-amber-700 hover:text-amber-800"
                          >
                            <Undo2 size={15} />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
      </CardContent>

      {/* Contact Change Request Modal */}
      <DialogPrimitive.Root open={contactOpen} onOpenChange={setContactOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <DialogPrimitive.Title className="text-base font-semibold">
                  Request Contact Change
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                  Before and after values will be recorded for approval.
                </DialogPrimitive.Description>
              </div>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => setContactOpen(false)}
              >
                <X size={16} />
              </Button>
            </div>
            <form onSubmit={handleSubmitContact} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Business Email</Label>
                  <Input
                    type="email"
                    required
                    value={cEmail}
                    onChange={(e) => setCEmail(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Business Phone</Label>
                  <Input
                    required
                    value={cPhone}
                    onChange={(e) => setCPhone(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">City</Label>
                  <Input
                    value={cCity}
                    onChange={(e) => setCCity(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Country</Label>
                  <Input
                    required
                    value={cCountry}
                    onChange={(e) => setCCountry(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Business Address</Label>
                <Textarea
                  required
                  rows={2}
                  value={cAddress}
                  onChange={(e) => setCAddress(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Reason for Change *</Label>
                <Textarea
                  required
                  minLength={10}
                  rows={2}
                  placeholder="Explain why these contact details need to be updated..."
                  value={cReason}
                  onChange={(e) => setCReason(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setContactOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting && (
                    <LoaderCircle size={14} className="animate-spin" />
                  )}
                  Submit Request
                </Button>
              </div>
            </form>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Bank Account / IBAN Change Request Modal */}
      <DialogPrimitive.Root open={bankOpen} onOpenChange={setBankOpen}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <DialogPrimitive.Title className="text-base font-semibold">
                  Request Bank / IBAN Change
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                  Sensitive payout details require approval before taking effect.
                </DialogPrimitive.Description>
              </div>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => setBankOpen(false)}
              >
                <X size={16} />
              </Button>
            </div>
            <form onSubmit={handleSubmitBank} className="space-y-3">
              <div className="space-y-1">
                <Label className="text-xs">Target Account</Label>
                <Select
                  value={targetBankId}
                  onValueChange={(val) => setTargetBankId(val ?? "new")}
                >
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue>
                      {targetBankId === "new"
                        ? "Add New Verified Bank Account"
                        : (() => {
                            const acc = bankAccounts.find(
                              (a) => String(a.id) === targetBankId,
                            );
                            return acc
                              ? `Update ${acc.bank_name} (${acc.account_number_masked})`
                              : "Select account";
                          })()}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="new">
                      Add New Verified Bank Account
                    </SelectItem>
                    {bankAccounts.map((acc) => (
                      <SelectItem key={acc.id} value={String(acc.id)}>
                        Update {acc.bank_name} ({acc.account_number_masked})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Bank Name *</Label>
                  <Input
                    required
                    value={bName}
                    onChange={(e) => setBName(e.target.value)}
                    placeholder="e.g. HBL, Meezan Bank"
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Account Title *</Label>
                  <Input
                    required
                    value={bTitle}
                    onChange={(e) => setBTitle(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Account Number *</Label>
                  <Input
                    required
                    value={bNumber}
                    onChange={(e) => setBNumber(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">IBAN (Optional)</Label>
                  <Input
                    value={bIban}
                    onChange={(e) => setBIban(e.target.value)}
                    placeholder="PK..."
                    className="h-9 text-xs"
                  />
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">Branch Name</Label>
                  <Input
                    value={bBranchName}
                    onChange={(e) => setBBranchName(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Branch Code</Label>
                  <Input
                    value={bBranchCode}
                    onChange={(e) => setBBranchCode(e.target.value)}
                    className="h-9 text-xs"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Reason for Change *</Label>
                <Textarea
                  required
                  minLength={10}
                  rows={2}
                  placeholder="Explain why you are adding or updating bank/IBAN details..."
                  value={bReason}
                  onChange={(e) => setBReason(e.target.value)}
                  className="text-xs"
                />
              </div>
              <div className="flex justify-end gap-2 border-t border-border pt-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setBankOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={submitting}>
                  {submitting && (
                    <LoaderCircle size={14} className="animate-spin" />
                  )}
                  Submit Request
                </Button>
              </div>
            </form>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Before / After Details Modal */}
      <DialogPrimitive.Root
        open={detailTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDetailTarget(null);
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <DialogPrimitive.Title className="font-mono text-base font-bold">
                  {detailTarget?.request_reference}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                  {detailTarget?.request_type === "contact_change"
                    ? "Contact Change Request"
                    : "Bank Account / IBAN Change Request"}
                </DialogPrimitive.Description>
              </div>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => setDetailTarget(null)}
              >
                <X size={16} />
              </Button>
            </div>

            {detailTarget && (
              <div className="space-y-4 text-xs">
                <div className="flex items-center justify-between rounded-xl border border-border bg-muted/30 p-3">
                  <ShipmentStatusBadge status={detailTarget.status} />
                  <span className="text-muted-foreground">
                    {new Date(detailTarget.created_at).toLocaleString()}
                  </span>
                </div>

                <div className="rounded-xl border border-border p-3">
                  <p className="font-semibold text-foreground">Reason</p>
                  <p className="mt-1 text-muted-foreground">
                    {detailTarget.reason}
                  </p>
                </div>

                <div className="overflow-hidden rounded-xl border border-border">
                  <Table>
                    <TableHeader className="bg-muted/40">
                      <TableRow>
                        <TableHead>Field</TableHead>
                        <TableHead>Before</TableHead>
                        <TableHead>After</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {Object.keys(detailTarget.after_values).map((key) => {
                        const beforeVal = detailTarget.before_values?.[key] ?? "—";
                        const afterVal = detailTarget.after_values[key] || "—";
                        const changed = beforeVal !== afterVal;
                        return (
                          <TableRow key={key}>
                            <TableCell className="font-medium text-foreground">
                              {FIELD_LABELS[key] ?? key}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {beforeVal}
                            </TableCell>
                            <TableCell
                              className={
                                changed
                                  ? "font-semibold text-emerald-700"
                                  : "text-muted-foreground"
                              }
                            >
                              {afterVal}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {detailTarget.admin_notes && (
                  <div className="rounded-xl border border-border bg-muted/20 p-3">
                    <p className="font-semibold text-foreground">Review Notes</p>
                    <p className="mt-1 text-muted-foreground">
                      {detailTarget.admin_notes}
                    </p>
                  </div>
                )}
              </div>
            )}
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <ConfirmDialog
        open={withdrawTarget !== null}
        onOpenChange={(open) => {
          if (!open) setWithdrawTarget(null);
        }}
        title="Withdraw Change Request"
        description={`Withdraw pending request ${withdrawTarget?.request_reference}? You can submit a new request anytime afterward.`}
        confirmLabel="Withdraw"
        variant="warning"
        loading={withdrawing}
        onConfirm={handleConfirmWithdraw}
      />
    </Card>
  );
}
