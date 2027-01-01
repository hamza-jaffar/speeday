import { useCallback, useEffect, useState } from "react";
import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  Building2,
  KeyRound,
  LoaderCircle,
  MapPin,
  Plus,
  RefreshCw,
  UserRound,
  X,
} from "lucide-react";
import { toast } from "sonner";

import ChangePasswordForm from "@/components/forms/change-password-form";
import MerchantProfileForm from "@/components/forms/merchant-profile-form";
import PickupAddressForm from "@/components/forms/pickup-address-form";
import ProfileForm from "@/components/forms/profile-form";
import { ChangeRequestsSection } from "@/components/profile/change-requests-section";
import { PickupAddressesTable } from "@/components/table/pickup-addresses-table";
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
import { extractApiError } from "@/lib/axios";
import { profileService } from "@/services/profile.service";
import type { PickupAddress, ProfileData } from "@/types/profile";

export default function ProfilePage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await profileService.getProfile();
      setProfile(data);
    } catch (err) {
      const apiError = extractApiError(err, "Failed to load profile details.");
      setError(apiError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const fetchInitial = async () => {
      try {
        const [profileData, addressList] = await Promise.all([
          profileService.getProfile(),
          profileService.listPickupAddresses(),
        ]);
        if (active) {
          setProfile(profileData);
          setAddresses(addressList);
        }
      } catch (err) {
        if (active) {
          const apiError = extractApiError(
            err,
            "Failed to load profile details.",
          );
          setError(apiError.message);
        }
      } finally {
        if (active) {
          setLoading(false);
          setAddressesLoading(false);
        }
      }
    };

    void fetchInitial();

    return () => {
      active = false;
    };
  }, []);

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
            {error || "Unable to load your profile."}
          </p>
          <Button
            type="button"
            variant="outline"
            onClick={() => void loadProfile()}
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Heading
          title="Profile &amp; Merchant Settings"
          description="Manage your account details, password, merchant profile, and saved pickup addresses."
        />

        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline" className="bg-card px-3 py-1 font-semibold">
            {profile.merchant.merchant_code}
          </Badge>
          <Badge
            variant="secondary"
            className="bg-green-50 px-3 py-1 font-semibold capitalize text-green-700"
          >
            {profile.merchant.status}
          </Badge>
        </div>
      </div>

      {/* Personal Information */}
      <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <UserRound size={20} />
            </div>
            <div>
              <CardTitle className="text-lg">Personal Information</CardTitle>
              <CardDescription className="text-xs">
                Update your account owner name and login email address.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <ProfileForm
            user={profile.user}
            onUpdated={(updatedUser) =>
              setProfile((prev) =>
                prev ? { ...prev, user: updatedUser } : prev,
              )
            }
          />
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <KeyRound size={20} />
            </div>
            <div>
              <CardTitle className="text-lg">Change Password</CardTitle>
              <CardDescription className="text-xs">
                Keep your account secure by using a strong password.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <ChangePasswordForm />
        </CardContent>
      </Card>

      {/* Merchant Information */}
      <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <CardHeader className="border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
              <Building2 size={20} />
            </div>
            <div>
              <CardTitle className="text-lg">Merchant Information</CardTitle>
              <CardDescription className="text-xs">
                Keep your business contact and registered address details up to
                date.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <MerchantProfileForm
            merchant={profile.merchant}
            onUpdated={(updatedMerchant) =>
              setProfile((prev) =>
                prev ? { ...prev, merchant: updatedMerchant } : prev,
              )
            }
          />
        </CardContent>
      </Card>

      {/* Sensitive Detail Change Requests */}
      <ChangeRequestsSection merchant={profile.merchant} />

      {/* Saved Pickup Addresses */}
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
