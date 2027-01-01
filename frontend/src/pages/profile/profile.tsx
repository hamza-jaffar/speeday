import { useCallback, useEffect, useState } from "react";
import { Building2, KeyRound, LoaderCircle, RefreshCw, UserRound } from "lucide-react";

import ChangePasswordForm from "@/components/forms/change-password-form";
import MerchantProfileForm from "@/components/forms/merchant-profile-form";
import ProfileForm from "@/components/forms/profile-form";
import { ChangeRequestsSection } from "@/components/profile/change-requests-section";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import Heading from "@/components/ui/heading";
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

    const fetchInitial = async () => {
      try {
        const profileData = await profileService.getProfile();
        if (active) {
          setProfile(profileData);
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

    void fetchInitial();

    return () => {
      active = false;
    };
  }, []);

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
          title="Profile &amp; Merchant"
          description="Manage your account details, password, merchant profile, and sensitive change requests."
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
    </div>
  );
}
