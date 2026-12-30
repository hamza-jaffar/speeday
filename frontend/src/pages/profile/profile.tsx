import { useCallback, useEffect, useState } from "react";
import { Building2, LoaderCircle, RefreshCw, UserRound } from "lucide-react";

import MerchantProfileForm from "@/components/forms/merchant-profile-form";
import ProfileForm from "@/components/forms/profile-form";
import Button from "@/components/ui/button";
import { extractApiError } from "@/lib/axios";
import { profileService } from "@/services/profile.service";
import type { ProfileData } from "@/types/profile";

export default function ProfilePage() {
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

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

    const fetchInitialProfile = async () => {
      try {
        const data = await profileService.getProfile();
        if (active) {
          setProfile(data);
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
        }
      }
    };

    void fetchInitialProfile();

    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-72 items-center justify-center">
        <LoaderCircle size={28} className="animate-spin text-brand-orange" />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="rounded-2xl border border-red-200 bg-white p-6 text-center shadow-[0_6px_20px_rgba(47,37,26,.04)]">
        <p className="text-sm text-red-600">
          {error || "Unable to load your profile."}
        </p>
        <Button
          type="button"
          variant="outline"
          onClick={() => void loadProfile()}
          className="mx-auto mt-4 h-10 w-auto px-5"
        >
          <RefreshCw size={15} />
          <span>Try again</span>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#171717] sm:text-3xl">
            Profile & Merchant Settings
          </h1>
          <p className="mt-1 text-sm text-[#858078]">
            Manage your personal account details and merchant business profile.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-[#E8E2DA] bg-white px-3 py-1 text-xs font-semibold text-[#514C45]">
            {profile.merchant.merchant_code}
          </span>
          <span className="rounded-full bg-green-50 px-3 py-1 text-xs font-semibold capitalize text-green-700">
            {profile.merchant.status}
          </span>
        </div>
      </div>

      {/* Personal Profile Card */}
      <section className="rounded-2xl border border-[#EAE5DE] bg-white p-5 shadow-[0_6px_20px_rgba(47,37,26,.04)] sm:p-6">
        <div className="mb-5 flex items-center gap-3 border-b border-[#EFECE7] pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-brand-orange">
            <UserRound size={20} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[#171717]">
              Personal Information
            </h2>
            <p className="text-xs text-[#858078]">
              Update your account owner name and login email address.
            </p>
          </div>
        </div>

        <ProfileForm
          user={profile.user}
          onUpdated={(updatedUser) =>
            setProfile((prev) => (prev ? { ...prev, user: updatedUser } : prev))
          }
        />
      </section>

      {/* Merchant Business Card */}
      <section className="rounded-2xl border border-[#EAE5DE] bg-white p-5 shadow-[0_6px_20px_rgba(47,37,26,.04)] sm:p-6">
        <div className="mb-5 flex items-center gap-3 border-b border-[#EFECE7] pb-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-brand-orange">
            <Building2 size={20} />
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[#171717]">
              Merchant Information
            </h2>
            <p className="text-xs text-[#858078]">
              Keep your business contact and pickup address details up to date.
            </p>
          </div>
        </div>

        <MerchantProfileForm
          merchant={profile.merchant}
          onUpdated={(updatedMerchant) =>
            setProfile((prev) =>
              prev ? { ...prev, merchant: updatedMerchant } : prev,
            )
          }
        />
      </section>
    </div>
  );
}
