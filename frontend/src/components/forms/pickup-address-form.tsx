import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import FormInput from "@/components/forms/form-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { extractApiError } from "@/lib/axios";
import {
  pickupAddressSchema,
  type PickupAddressFormValues,
} from "@/schemas/profile.schema";
import { profileService } from "@/services/profile.service";
import type { PickupAddress } from "@/types/profile";

interface PickupAddressFormProps {
  initialAddress?: PickupAddress | null;
  defaultSenderName?: string;
  defaultSenderPhone?: string;
  defaultCity?: string;
  onSuccess: (address: PickupAddress) => void;
  onCancel?: () => void;
}

export default function PickupAddressForm({
  initialAddress,
  defaultSenderName = "",
  defaultSenderPhone = "",
  defaultCity = "",
  onSuccess,
  onCancel,
}: PickupAddressFormProps) {
  const isEditing = Boolean(initialAddress);
  const [formError, setFormError] = useState("");

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<PickupAddressFormValues>({
    resolver: zodResolver(pickupAddressSchema),
    defaultValues: {
      label: initialAddress?.label ?? "",
      sender_name: initialAddress?.sender_name ?? defaultSenderName,
      sender_phone: initialAddress?.sender_phone ?? defaultSenderPhone,
      pickup_city: initialAddress?.pickup_city ?? defaultCity,
      pickup_address: initialAddress?.pickup_address ?? "",
      is_default: initialAddress?.is_default ?? false,
    },
  });

  const isDefault = watch("is_default") ?? false;

  const onSubmit = async (values: PickupAddressFormValues) => {
    setFormError("");
    try {
      const saved =
        isEditing && initialAddress
          ? await profileService.updatePickupAddress({
              ...values,
              id: initialAddress.id,
            })
          : await profileService.createPickupAddress(values);

      toast.success(
        isEditing
          ? `Pickup address "${saved.label}" updated.`
          : `Pickup address "${saved.label}" added.`,
      );
      onSuccess(saved);
    } catch (err) {
      const normalized = extractApiError<keyof PickupAddressFormValues>(
        err,
        "Failed to save pickup address.",
      );
      setFormError(normalized.message);
      Object.entries(normalized.fieldErrors).forEach(([field, message]) => {
        if (message) {
          setError(field as keyof PickupAddressFormValues, { message });
        }
      });
      toast.error(normalized.message);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {formError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {formError}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormInput
          id="pa_label"
          label="Address Label"
          placeholder="e.g. Main Warehouse, Lahore Branch"
          error={errors.label?.message}
          {...register("label")}
        />
        <FormInput
          id="pa_sender_name"
          label="Sender / Contact Name"
          placeholder="e.g. Degvora Store"
          error={errors.sender_name?.message}
          {...register("sender_name")}
        />
        <FormInput
          id="pa_sender_phone"
          label="Sender Phone"
          placeholder="e.g. 03001234567"
          error={errors.sender_phone?.message}
          {...register("sender_phone")}
        />
        <FormInput
          id="pa_pickup_city"
          label="Pickup City"
          placeholder="e.g. Lahore"
          error={errors.pickup_city?.message}
          {...register("pickup_city")}
        />
        <div className="space-y-2 sm:col-span-2">
          <Label
            htmlFor="pa_pickup_address"
            className="text-sm font-semibold text-foreground"
          >
            Full Pickup Address
          </Label>
          <Textarea
            id="pa_pickup_address"
            rows={2}
            placeholder="House/Plot, Street, Area, Landmark..."
            className="rounded-md bg-background/40 shadow-none"
            {...register("pickup_address")}
          />
          {errors.pickup_address && (
            <p className="text-xs text-destructive">
              {errors.pickup_address.message}
            </p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 pt-1">
        <Checkbox
          id="pa_is_default"
          checked={isDefault}
          onCheckedChange={(checked) => setValue("is_default", Boolean(checked))}
        />
        <Label htmlFor="pa_is_default" className="cursor-pointer text-xs">
          Set as default pickup address for new shipments
        </Label>
      </div>

      <div className="flex items-center justify-end gap-2 border-t border-border pt-4">
        {onCancel && (
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            className="h-10 rounded-md px-4"
          >
            Cancel
          </Button>
        )}
        <Button
          type="submit"
          disabled={isSubmitting}
          className="h-10 rounded-md px-5 font-semibold"
        >
          {isSubmitting && <LoaderCircle size={16} className="animate-spin" />}
          <span>{isEditing ? "Save Changes" : "Add Pickup Address"}</span>
        </Button>
      </div>
    </form>
  );
}
