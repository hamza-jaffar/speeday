import { useCallback, useEffect, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  LoaderCircle,
  MapPin,
  Plus,
  Printer,
  RefreshCw,
  Save,
  X,
} from "lucide-react";
import { toast } from "sonner";

import PickupAddressForm from "@/components/forms/pickup-address-form";
import { PickupAddressesTable } from "@/components/table/pickup-addresses-table";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import Heading from "@/components/ui/heading";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { extractApiError } from "@/lib/axios";
import { profileService } from "@/services/profile.service";
import type {
  AwbLabelSize,
  PickupAddress,
  PrintPreferences,
  ProfileData,
} from "@/types/profile";

const LABEL_SIZE_OPTIONS: { value: AwbLabelSize; label: string; desc: string }[] = [
  { value: "4x6", label: "4×6 Thermal Label", desc: "Standard single label per page" },
  { value: "a4_2up", label: "A4 — 2 Labels per Sheet", desc: "Two stacked labels on A4 portrait" },
  { value: "a4_4up", label: "A4 — 4 Labels per Sheet", desc: "Four-grid compact layout on A4 portrait" },
];

export default function SettingsPage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [prefs, setPrefs] = useState<PrintPreferences>({
    default_label_size: "4x6",
    copies_per_parcel: 1,
    consignee_only: false,
    hide_contents_in_consignee_only: true,
    hide_charges_in_consignee_only: true,
  });
  const [loading, setLoading] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [error, setError] = useState("");

  // Pickup addresses (moved from Profile page)
  const [addresses, setAddresses] = useState<PickupAddress[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(true);
  const [busyAddressId, setBusyAddressId] = useState<number | null>(null);
  const [addressModalOpen, setAddressModalOpen] = useState(false);
  const [editingAddress, setEditingAddress] = useState<PickupAddress | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<PickupAddress | null>(null);

  const loadAddresses = useCallback(async () => {
    setAddressesLoading(true);
    try {
      const list = await profileService.listPickupAddresses();
      setAddresses(list);
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to load pickup addresses.").message,
      );
    } finally {
      setAddressesLoading(false);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [profileData, prefsData, addressList] = await Promise.all([
        profileService.getProfile(),
        profileService.getPrintPreferences(),
        profileService.listPickupAddresses(),
      ]);
      setProfile(profileData);
      setPrefs(prefsData);
      setAddresses(addressList);
    } catch (err) {
      setError(extractApiError(err, "Failed to load settings.").message);
    } finally {
      setLoading(false);
      setAddressesLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPrefs(true);
    try {
      const saved = await profileService.updatePrintPreferences(prefs);
      setPrefs(saved);
      toast.success("Printing preferences saved successfully.");
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to save printing preferences.").message,
      );
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleSetDefaultAddress = async (address: PickupAddress) => {
    setBusyAddressId(address.id);
    try {
      await profileService.setDefaultPickupAddress(address.id);
      toast.success(`"${address.label}" set as default pickup address.`);
      await loadAddresses();
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to set default pickup address.").message,
      );
    } finally {
      setBusyAddressId(null);
    }
  };

  const handleConfirmDeleteAddress = async () => {
    if (!deleteTarget) return;
    setBusyAddressId(deleteTarget.id);
    try {
      await profileService.deletePickupAddress(deleteTarget.id);
      toast.success(`Pickup address "${deleteTarget.label}" deleted.`);
      setDeleteTarget(null);
      await loadAddresses();
    } catch (err) {
      toast.error(
        extractApiError(err, "Failed to delete pickup address.").message,
      );
    } finally {
      setBusyAddressId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-72 items-center justify-center">
        <LoaderCircle size={28} className="animate-spin text-primary" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <Card className="rounded-2xl border-destructive/30">
        <CardContent className="p-6 text-center">
          <p className="text-sm text-destructive">
            {error || "Unable to load settings."}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadAll()}
            className="mt-4 h-10 rounded-xl px-5"
          >
            <RefreshCw size={15} />
            <span>Try again</span>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Heading
        title="Settings"
        description="Configure your default AWB printing preferences and manage saved pickup addresses."
      />

      {/* Printing Preferences */}
      <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Printer size={20} />
            </div>
            <div>
              <CardTitle className="text-lg">
                AWB Printing Preferences
              </CardTitle>
              <CardDescription className="text-xs">
                Customize label format, copies per parcel, and consignee-only
                privacy options.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="w-full pt-6">
          <form onSubmit={handleSavePrefs} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-medium">
                  Default AWB Label Size
                </Label>
                <Select
                  value={prefs.default_label_size}
                  onValueChange={(val) =>
                    setPrefs((prev) => ({
                      ...prev,
                      default_label_size: (val as AwbLabelSize) || "4x6",
                    }))
                  }
                >
                  <SelectTrigger className="h-10 text-xs">
                    <SelectValue>
                      {LABEL_SIZE_OPTIONS.find(
                        (o) => o.value === prefs.default_label_size,
                      )?.label ?? "4×6 Thermal Label"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {LABEL_SIZE_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  {
                    LABEL_SIZE_OPTIONS.find(
                      (o) => o.value === prefs.default_label_size,
                    )?.desc
                  }
                </p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-medium">Copies per Parcel</Label>
                <Select
                  value={String(prefs.copies_per_parcel)}
                  onValueChange={(val) =>
                    setPrefs((prev) => ({
                      ...prev,
                      copies_per_parcel: Number(val || 1),
                    }))
                  }
                >
                  <SelectTrigger className="h-10 text-xs">
                    <SelectValue>
                      {prefs.copies_per_parcel} copy
                      {prefs.copies_per_parcel === 1 ? "" : "ies"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <SelectItem key={n} value={String(n)}>
                        {n} {n === 1 ? "copy" : "copies"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-[11px] text-muted-foreground">
                  Number of AWB labels printed per shipment.
                </p>
              </div>
            </div>

            <div className="space-y-3 rounded-xl border border-border bg-muted/20 p-4">
              <div className="flex items-start gap-3">
                <Checkbox
                  id="consignee_only"
                  checked={prefs.consignee_only}
                  onCheckedChange={(checked) =>
                    setPrefs((prev) => ({
                      ...prev,
                      consignee_only: Boolean(checked),
                    }))
                  }
                />
                <div className="space-y-0.5">
                  <Label
                    htmlFor="consignee_only"
                    className="cursor-pointer text-xs font-semibold text-foreground"
                  >
                    Consignee-only AWB format
                  </Label>
                  <p className="text-[11px] text-muted-foreground">
                    Omits shipper contact block for clean customer-facing labels.
                  </p>
                </div>
              </div>

              <div
                className={`ml-7 space-y-2.5 border-l border-border pl-4 ${
                  prefs.consignee_only ? "" : "opacity-55"
                }`}
              >
                <div className="flex items-start gap-3">
                  <Checkbox
                    id="hide_contents"
                    disabled={!prefs.consignee_only}
                    checked={prefs.hide_contents_in_consignee_only}
                    onCheckedChange={(checked) =>
                      setPrefs((prev) => ({
                        ...prev,
                        hide_contents_in_consignee_only: Boolean(checked),
                      }))
                    }
                  />
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="hide_contents"
                      className="cursor-pointer text-xs font-medium text-foreground"
                    >
                      Hide sensitive parcel contents
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Hides item description from the printed consignee label.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Checkbox
                    id="hide_charges"
                    disabled={!prefs.consignee_only}
                    checked={prefs.hide_charges_in_consignee_only}
                    onCheckedChange={(checked) =>
                      setPrefs((prev) => ({
                        ...prev,
                        hide_charges_in_consignee_only: Boolean(checked),
                      }))
                    }
                  />
                  <div className="space-y-0.5">
                    <Label
                      htmlFor="hide_charges"
                      className="cursor-pointer text-xs font-medium text-foreground"
                    >
                      Hide internal courier charges
                    </Label>
                    <p className="text-[11px] text-muted-foreground">
                      Removes courier fee and merchant ID from consignee labels.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={savingPrefs}
                className="h-10 rounded-lg px-5 font-semibold"
              >
                {savingPrefs ? (
                  <LoaderCircle size={15} className="animate-spin" />
                ) : (
                  <Save size={15} />
                )}
                <span>Save Preferences</span>
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Saved Pickup Addresses (moved from Profile page) */}
      <Card className="gap-0 overflow-hidden rounded-2xl py-0 shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="flex flex-col gap-3 border-b border-border py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <MapPin size={20} />
            </div>
            <div>
              <CardTitle className="text-lg">Saved Pickup Addresses</CardTitle>
              <CardDescription className="text-xs">
                Save multiple warehouses or branches to pick from a single
                dropdown when creating shipments.
              </CardDescription>
            </div>
          </div>
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setEditingAddress(null);
              setAddressModalOpen(true);
            }}
            className="h-9 rounded-lg"
          >
            <Plus size={14} />
            <span>Add Pickup Address</span>
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <PickupAddressesTable
            addresses={addresses}
            loading={addressesLoading}
            busyId={busyAddressId}
            onEdit={(addr) => {
              setEditingAddress(addr);
              setAddressModalOpen(true);
            }}
            onSetDefault={(addr) => void handleSetDefaultAddress(addr)}
            onDelete={(addr) => setDeleteTarget(addr)}
          />
        </CardContent>
      </Card>

      {/* Add / Edit Pickup Address Modal */}
      <DialogPrimitive.Root
        open={addressModalOpen}
        onOpenChange={(open) => {
          setAddressModalOpen(open);
          if (!open) setEditingAddress(null);
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Backdrop className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
          <DialogPrimitive.Popup className="fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-6 shadow-xl">
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-border pb-3">
              <div>
                <DialogPrimitive.Title className="text-base font-semibold text-foreground">
                  {editingAddress
                    ? "Edit Pickup Address"
                    : "Add Pickup Address"}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="mt-0.5 text-xs text-muted-foreground">
                  This address will appear in the shipment booking dropdown.
                </DialogPrimitive.Description>
              </div>
              <Button
                type="button"
                size="icon-sm"
                variant="ghost"
                onClick={() => setAddressModalOpen(false)}
              >
                <X size={16} />
              </Button>
            </div>

            <PickupAddressForm
              initialAddress={editingAddress}
              defaultSenderName={profile.merchant.business_name}
              defaultSenderPhone={profile.merchant.business_phone}
              defaultCity={profile.merchant.city}
              onCancel={() => setAddressModalOpen(false)}
              onSuccess={() => {
                setAddressModalOpen(false);
                setEditingAddress(null);
                void loadAddresses();
              }}
            />
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete Pickup Address"
        description={`Are you sure you want to delete "${deleteTarget?.label}"? Existing shipments will not be affected.`}
        confirmLabel="Delete"
        variant="destructive"
        loading={busyAddressId !== null}
        onConfirm={handleConfirmDeleteAddress}
      />
    </div>
  );
}
