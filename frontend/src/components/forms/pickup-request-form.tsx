import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle, Truck } from "lucide-react";
import { toast } from "sonner";

import FormInput from "@/components/forms/form-input";
import { ShipmentStatusBadge } from "@/components/shipments/shipment-status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { DatePicker } from "@/components/ui/date-picker";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { TimeRangePicker } from "@/components/ui/time-range-picker";
import { extractApiError } from "@/lib/axios";
import {
  pickupRequestSchema,
  type PickupRequestFormValues,
} from "@/schemas/shipment.schema";
import { profileService } from "@/services/profile.service";
import { shipmentService } from "@/services/shipment.service";
import type { PickupRequest, Shipment } from "@/types/shipment";

interface PickupRequestFormProps {
  eligibleShipments: Shipment[];
  initialSelectedIds?: number[];
  onCreated: (pickup: PickupRequest) => void;
}

export default function PickupRequestForm({
  eligibleShipments,
  initialSelectedIds = [],
  onCreated,
}: PickupRequestFormProps) {
  const [selectedIds, setSelectedIds] = useState<number[]>(initialSelectedIds);
  const [serverError, setServerError] = useState("");

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PickupRequestFormValues>({
    resolver: zodResolver(pickupRequestSchema),
    defaultValues: {
      pickup_contact_name: "",
      pickup_phone: "",
      pickup_city: "",
      pickup_address: "",
      requested_date: new Date().toISOString().slice(0, 10),
      preferred_time: "02:00 PM - 05:00 PM",
      instructions: "",
    },
  });

  const requestedDate = watch("requested_date");
  const preferredTime = watch("preferred_time");

  useEffect(() => {
    let active = true;
    profileService
      .getProfile()
      .then((profile) => {
        if (!active) return;
        setValue("pickup_contact_name", profile.merchant.business_name || "");
        setValue("pickup_phone", profile.merchant.business_phone || "");
        setValue("pickup_city", profile.merchant.city || "");
        setValue("pickup_address", profile.merchant.business_address || "");
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [setValue]);

  const toggleShipment = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const onSubmit = async (values: PickupRequestFormValues) => {
    if (selectedIds.length === 0) {
      const msg = "Please select at least one shipment for pickup.";
      setServerError(msg);
      toast.error(msg);
      return;
    }

    setServerError("");
    try {
      const created = await shipmentService.createPickup({
        ...values,
        shipment_ids: selectedIds,
      });
      toast.success(`Pickup request ${created.pickup_reference} created.`);
      setSelectedIds([]);
      reset({
        ...values,
        instructions: "",
      });
      onCreated(created);
    } catch (err) {
      const msg = extractApiError(
        err,
        "Failed to create pickup request.",
      ).message;
      setServerError(msg);
      toast.error(msg);
    }
  };

  return (
    <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
      <CardHeader className="border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-accent-foreground">
            <Truck size={20} />
          </div>
          <div>
            <CardTitle className="text-base">Schedule New Pickup</CardTitle>
            <CardDescription className="text-xs">
              Select shipments below and specify your pickup date and address.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-5">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          {serverError && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              {serverError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <FormInput
              id="pickup_contact_name"
              label="Contact Name"
              error={errors.pickup_contact_name?.message}
              {...register("pickup_contact_name")}
            />
            <FormInput
              id="pickup_phone"
              label="Contact Phone"
              error={errors.pickup_phone?.message}
              {...register("pickup_phone")}
            />
            <FormInput
              id="pickup_city"
              label="Pickup City"
              error={errors.pickup_city?.message}
              {...register("pickup_city")}
            />
            <div className="w-full space-y-2">
              <Label
                htmlFor="requested_date"
                className="text-sm font-semibold text-foreground"
              >
                Pickup Date
              </Label>
              <DatePicker
                id="requested_date"
                value={requestedDate}
                onChange={(val) =>
                  setValue("requested_date", val, { shouldValidate: true })
                }
              />
              {errors.requested_date && (
                <p className="text-xs text-destructive">
                  {errors.requested_date.message}
                </p>
              )}
            </div>
            <div className="w-full space-y-2">
              <Label
                htmlFor="preferred_time"
                className="text-sm font-semibold text-foreground"
              >
                Preferred Time Window
              </Label>
              <TimeRangePicker
                id="preferred_time"
                value={preferredTime}
                onChange={(val) =>
                  setValue("preferred_time", val, { shouldValidate: true })
                }
              />
              {errors.preferred_time && (
                <p className="text-xs text-destructive">
                  {errors.preferred_time.message}
                </p>
              )}
            </div>
            <FormInput
              id="instructions"
              label="Driver Instructions (Optional)"
              placeholder="Gate #2, call on arrival"
              error={errors.instructions?.message}
              {...register("instructions")}
            />
            <div className="space-y-2 sm:col-span-2 lg:col-span-3">
              <Label
                htmlFor="pickup_address"
                className="text-sm font-semibold text-foreground"
              >
                Pickup Address
              </Label>
              <Textarea
                id="pickup_address"
                rows={2}
                className="rounded-xl bg-background/40 shadow-none"
                {...register("pickup_address")}
              />
              {errors.pickup_address && (
                <p className="text-xs text-destructive">
                  {errors.pickup_address.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-sm font-semibold text-foreground">
              Select Shipments ({selectedIds.length} selected)
            </Label>
            {eligibleShipments.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">
                No pending or booked shipments available for pickup.
              </p>
            ) : (
              <div className="grid max-h-56 gap-2 overflow-y-auto rounded-xl border border-border p-3 sm:grid-cols-2">
                {eligibleShipments.map((s) => (
                  <label
                    key={s.id}
                    className="flex cursor-pointer items-center gap-3 rounded-lg border border-border/70 p-2.5 text-xs hover:bg-muted/40"
                  >
                    <Checkbox
                      checked={selectedIds.includes(s.id)}
                      onCheckedChange={() => toggleShipment(s.id)}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold text-foreground">
                        {s.tracking_number}
                      </div>
                      <div className="truncate text-muted-foreground">
                        {s.receiver_name} • {s.delivery_city} • {s.weight} kg
                      </div>
                    </div>
                    <ShipmentStatusBadge status={s.status} />
                  </label>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={isSubmitting || eligibleShipments.length === 0}
              className="h-11 rounded-md px-6 font-semibold"
            >
              {isSubmitting && (
                <LoaderCircle size={16} className="animate-spin" />
              )}
              <span>Request Pickup</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
