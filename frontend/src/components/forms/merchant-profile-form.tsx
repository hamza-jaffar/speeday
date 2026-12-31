import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Building2,
  CheckCircle2,
  Globe,
  LoaderCircle,
  Mail,
  MapPin,
  Phone,
  Save,
} from "lucide-react";
import { useForm } from "react-hook-form";

import FormInput from "@/components/forms/form-input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/use-auth";
import { extractApiError } from "@/lib/axios";
import {
  merchantProfileSchema,
  type MerchantProfileFormValues,
} from "@/schemas/profile.schema";
import { profileService } from "@/services/profile.service";
import type { MerchantProfile } from "@/types/profile";

interface MerchantProfileFormProps {
  merchant: MerchantProfile;
  onUpdated?: (merchant: MerchantProfile) => void;
}

export default function MerchantProfileForm({
  merchant,
  onUpdated,
}: MerchantProfileFormProps) {
  const { refreshAuth } = useAuth();
  const [formError, setFormError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<MerchantProfileFormValues>({
    resolver: zodResolver(merchantProfileSchema),
    defaultValues: {
      business_name: merchant.business_name,
      business_email: merchant.business_email,
      business_phone: merchant.business_phone,
      business_address: merchant.business_address,
      city: merchant.city ?? "",
      country: merchant.country,
    },
  });

  useEffect(() => {
    reset({
      business_name: merchant.business_name,
      business_email: merchant.business_email,
      business_phone: merchant.business_phone,
      business_address: merchant.business_address,
      city: merchant.city ?? "",
      country: merchant.country,
    });
  }, [merchant, reset]);

  const onSubmit = async (values: MerchantProfileFormValues) => {
    setFormError("");
    setSuccessMessage("");

    try {
      const updatedMerchant = await profileService.updateMerchant(values);
      reset({
        business_name: updatedMerchant.business_name,
        business_email: updatedMerchant.business_email,
        business_phone: updatedMerchant.business_phone,
        business_address: updatedMerchant.business_address,
        city: updatedMerchant.city ?? "",
        country: updatedMerchant.country,
      });
      await refreshAuth();
      onUpdated?.(updatedMerchant);
      setSuccessMessage("Merchant information updated successfully.");
    } catch (error) {
      const apiError = extractApiError<keyof MerchantProfileFormValues>(
        error,
        "Unable to update merchant information. Please try again.",
      );

      for (const [field, message] of Object.entries(apiError.fieldErrors)) {
        if (message) {
          setError(field as keyof MerchantProfileFormValues, { message });
        }
      }

      setFormError(apiError.message);
    }
  };

  return (
    <div className="space-y-4">
      {formError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
        >
          {formError}
        </div>
      )}

      {successMessage && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800"
        >
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormInput
            id="merchant_business_name"
            label="Business Name"
            placeholder="Your business name"
            leftIcon={<Building2 size={17} />}
            error={errors.business_name?.message}
            maxLength={150}
            autoComplete="organization"
            {...register("business_name")}
          />

          <FormInput
            id="merchant_business_email"
            label="Business Email"
            type="email"
            placeholder="hello@business.com"
            leftIcon={<Mail size={17} />}
            error={errors.business_email?.message}
            maxLength={191}
            autoComplete="email"
            {...register("business_email")}
          />

          <FormInput
            id="merchant_business_phone"
            label="Business Phone"
            type="tel"
            placeholder="+92 300 1234567"
            leftIcon={<Phone size={17} />}
            error={errors.business_phone?.message}
            maxLength={30}
            autoComplete="tel"
            {...register("business_phone")}
          />

          <FormInput
            id="merchant_city"
            label="City"
            placeholder="City"
            leftIcon={<MapPin size={17} />}
            error={errors.city?.message}
            maxLength={100}
            autoComplete="address-level2"
            {...register("city")}
          />

          <FormInput
            id="merchant_country"
            label="Country"
            placeholder="Pakistan"
            leftIcon={<Globe size={17} />}
            error={errors.country?.message}
            maxLength={100}
            autoComplete="country-name"
            {...register("country")}
          />

          <div className="space-y-2 sm:col-span-2">
            <Label
              htmlFor="merchant_business_address"
              className="text-sm font-semibold text-foreground"
            >
              Business Address
            </Label>
            <Textarea
              id="merchant_business_address"
              rows={3}
              placeholder="Street address, building, suite..."
              maxLength={500}
              autoComplete="street-address"
              aria-invalid={Boolean(errors.business_address)}
              className="min-h-22 rounded-xl bg-background/40 shadow-none"
              {...register("business_address")}
            />
            {errors.business_address?.message && (
              <p className="text-xs text-destructive">
                {errors.business_address.message}
              </p>
            )}
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            disabled={isSubmitting || !isDirty}
            className="h-11 w-full rounded-xl sm:w-auto sm:px-6"
          >
            {isSubmitting ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}
            <span>{isSubmitting ? "Saving..." : "Save Merchant Info"}</span>
          </Button>
        </div>
      </form>
    </div>
  );
}
