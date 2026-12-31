import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Calculator,
  LoaderCircle,
  MapPin,
  Package,
  Truck,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import FormInput from "@/components/forms/form-input";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { extractApiError } from "@/lib/axios";
import {
  shipmentSchema,
  type ShipmentFormValues,
} from "@/schemas/shipment.schema";
import { profileService } from "@/services/profile.service";
import { shipmentService } from "@/services/shipment.service";
import type { Shipment, ShipmentCharges } from "@/types/shipment";

interface ShipmentFormProps {
  initialShipment?: Shipment;
  onSuccess: (shipment: Shipment) => void;
  onCancel?: () => void;
}

export default function ShipmentForm({
  initialShipment,
  onSuccess,
  onCancel,
}: ShipmentFormProps) {
  const isEditing = Boolean(initialShipment);
  const [serverError, setServerError] = useState("");
  const [charges, setCharges] = useState<ShipmentCharges>({
    shipping_charges: initialShipment?.shipping_charges ?? 180,
    fuel_charges: initialShipment?.fuel_charges ?? 18,
    other_charges: initialShipment?.other_charges ?? 0,
    total_charges: initialShipment?.total_charges ?? 198,
    currency: initialShipment?.currency ?? "PKR",
  });
  const [calculating, setCalculating] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ShipmentFormValues>({
    resolver: zodResolver(shipmentSchema),
    defaultValues: {
      order_reference: initialShipment?.order_reference ?? "",
      sender_name: initialShipment?.sender_name ?? "",
      sender_phone: initialShipment?.sender_phone ?? "",
      pickup_city: initialShipment?.pickup_city ?? "",
      pickup_address: initialShipment?.pickup_address ?? "",
      receiver_name: initialShipment?.receiver_name ?? "",
      receiver_phone: initialShipment?.receiver_phone ?? "",
      receiver_alternate_phone: initialShipment?.receiver_alternate_phone ?? "",
      delivery_city: initialShipment?.delivery_city ?? "",
      delivery_address: initialShipment?.delivery_address ?? "",
      delivery_instructions: initialShipment?.delivery_instructions ?? "",
      parcel_description: initialShipment?.parcel_description ?? "",
      quantity: String(initialShipment?.quantity ?? 1),
      weight: String(initialShipment?.weight ?? 1),
      length:
        initialShipment?.length != null ? String(initialShipment.length) : "",
      width:
        initialShipment?.width != null ? String(initialShipment.width) : "",
      height:
        initialShipment?.height != null ? String(initialShipment.height) : "",
      declared_value:
        initialShipment?.declared_value != null
          ? String(initialShipment.declared_value)
          : "",
      payment_type: initialShipment?.payment_type ?? "cod",
      cod_amount: String(initialShipment?.cod_amount ?? ""),
      status:
        initialShipment?.status === "booked" ? "booked" : "pending",
    },
  });

  // Prefill merchant pickup details on create
  useEffect(() => {
    if (isEditing) return;
    let active = true;
    profileService
      .getProfile()
      .then((profile) => {
        if (!active) return;
        setValue("sender_name", profile.merchant.business_name || "");
        setValue("sender_phone", profile.merchant.business_phone || "");
        setValue("pickup_city", profile.merchant.city || "");
        setValue("pickup_address", profile.merchant.business_address || "");
      })
      .catch(() => {
        // Ignore prefill errors
      });
    return () => {
      active = false;
    };
  }, [isEditing, setValue]);

  const weight = watch("weight");
  const pickupCity = watch("pickup_city");
  const deliveryCity = watch("delivery_city");
  const paymentType = watch("payment_type");
  const codAmount = watch("cod_amount");
  const declaredValue = watch("declared_value");

  useEffect(() => {
    const numWeight = Number(weight);
    if (!numWeight || numWeight <= 0) return;

    const timer = setTimeout(async () => {
      setCalculating(true);
      try {
        const result = await shipmentService.calculateCharges({
          weight: numWeight,
          pickup_city: pickupCity,
          delivery_city: deliveryCity,
          payment_type: paymentType,
          cod_amount: paymentType === "cod" ? Number(codAmount || 0) : 0,
          declared_value: declaredValue ? Number(declaredValue) : 0,
        });
        setCharges(result);
      } catch {
        // Keep previous estimate if calculation fails
      } finally {
        setCalculating(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [weight, pickupCity, deliveryCity, paymentType, codAmount, declaredValue]);

  const submitWithStatus = (targetStatus: "pending" | "booked") => {
    setValue("status", targetStatus);
    return handleSubmit(async (values) => {
      setServerError("");
      try {
        const payload = {
          order_reference: values.order_reference || undefined,
          sender_name: values.sender_name,
          sender_phone: values.sender_phone,
          pickup_city: values.pickup_city,
          pickup_address: values.pickup_address,
          receiver_name: values.receiver_name,
          receiver_phone: values.receiver_phone,
          receiver_alternate_phone:
            values.receiver_alternate_phone || undefined,
          delivery_city: values.delivery_city,
          delivery_address: values.delivery_address,
          delivery_instructions: values.delivery_instructions || undefined,
          parcel_description: values.parcel_description || undefined,
          quantity: Number(values.quantity),
          weight: Number(values.weight),
          length: values.length ? Number(values.length) : null,
          width: values.width ? Number(values.width) : null,
          height: values.height ? Number(values.height) : null,
          declared_value: values.declared_value
            ? Number(values.declared_value)
            : null,
          payment_type: values.payment_type,
          cod_amount:
            values.payment_type === "cod" ? Number(values.cod_amount || 0) : 0,
          status: targetStatus,
        };

        const saved = isEditing && initialShipment
          ? await shipmentService.update({ ...payload, id: initialShipment.id })
          : await shipmentService.create(payload);

        toast.success(
          isEditing
            ? `Shipment ${saved.tracking_number} updated.`
            : targetStatus === "booked"
              ? `Shipment ${saved.tracking_number} booked.`
              : `Draft shipment ${saved.tracking_number} saved.`,
        );
        onSuccess(saved);
      } catch (err) {
        const apiError = extractApiError<keyof ShipmentFormValues>(
          err,
          "Failed to save shipment.",
        );
        setServerError(apiError.message);
        toast.error(apiError.message);
        for (const [field, msg] of Object.entries(apiError.fieldErrors)) {
          if (msg) {
            setError(field as keyof ShipmentFormValues, { message: msg });
          }
        }
      }
    });
  };

  return (
    <form className="space-y-6" onSubmit={(e) => e.preventDefault()}>
      {serverError && (
        <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
          {serverError}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Sender / Pickup */}
          <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <MapPin size={18} />
                </div>
                <div>
                  <CardTitle className="text-base">
                    Shipper &amp; Pickup Details
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Auto-filled from your merchant profile. Adjust if needed.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
              <FormInput
                id="sender_name"
                label="Sender / Business Name"
                error={errors.sender_name?.message}
                {...register("sender_name")}
              />
              <FormInput
                id="sender_phone"
                label="Sender Phone"
                placeholder="03001234567"
                error={errors.sender_phone?.message}
                {...register("sender_phone")}
              />
              <FormInput
                id="pickup_city"
                label="Pickup City"
                placeholder="Lahore"
                error={errors.pickup_city?.message}
                {...register("pickup_city")}
              />
              <FormInput
                id="order_reference"
                label="Order Reference (Optional)"
                placeholder="ORD-1001"
                error={errors.order_reference?.message}
                {...register("order_reference")}
              />
              <div className="space-y-2 sm:col-span-2">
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
            </CardContent>
          </Card>

          {/* Receiver / Delivery */}
          <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <UserRound size={18} />
                </div>
                <div>
                  <CardTitle className="text-base">
                    Receiver &amp; Delivery Details
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Recipient contact and destination address.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
              <FormInput
                id="receiver_name"
                label="Receiver Name"
                placeholder="Ali Khan"
                error={errors.receiver_name?.message}
                {...register("receiver_name")}
              />
              <FormInput
                id="receiver_phone"
                label="Primary Mobile"
                placeholder="03219876543"
                error={errors.receiver_phone?.message}
                {...register("receiver_phone")}
              />
              <FormInput
                id="receiver_alternate_phone"
                label="Alternate Mobile (Optional)"
                placeholder="03331234567"
                error={errors.receiver_alternate_phone?.message}
                {...register("receiver_alternate_phone")}
              />
              <FormInput
                id="delivery_city"
                label="Destination City"
                placeholder="Karachi"
                error={errors.delivery_city?.message}
                {...register("delivery_city")}
              />
              <div className="space-y-2 sm:col-span-2">
                <Label
                  htmlFor="delivery_address"
                  className="text-sm font-semibold text-foreground"
                >
                  Delivery Address
                </Label>
                <Textarea
                  id="delivery_address"
                  rows={2}
                  placeholder="House 45, Block B, Gulshan-e-Iqbal"
                  className="rounded-xl bg-background/40 shadow-none"
                  {...register("delivery_address")}
                />
                {errors.delivery_address && (
                  <p className="text-xs text-destructive">
                    {errors.delivery_address.message}
                  </p>
                )}
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label
                  htmlFor="delivery_instructions"
                  className="text-sm font-semibold text-foreground"
                >
                  Rider / Delivery Instructions (Optional)
                </Label>
                <Textarea
                  id="delivery_instructions"
                  rows={2}
                  placeholder="Call before delivery, fragile item..."
                  className="rounded-xl bg-background/40 shadow-none"
                  {...register("delivery_instructions")}
                />
                {errors.delivery_instructions && (
                  <p className="text-xs text-destructive">
                    {errors.delivery_instructions.message}
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Parcel & Payment */}
          <Card className="rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                  <Package size={18} />
                </div>
                <div>
                  <CardTitle className="text-base">
                    Parcel &amp; Payment Details
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Weight, dimensions, contents, and COD collection amount.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 pt-5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <FormInput
                  id="parcel_description"
                  label="Parcel Contents / Item Description"
                  placeholder="Apparel, Electronics, Accessories..."
                  error={errors.parcel_description?.message}
                  {...register("parcel_description")}
                />
              </div>
              <FormInput
                id="weight"
                label="Weight (kg)"
                type="number"
                step="0.01"
                min="0.01"
                error={errors.weight?.message}
                {...register("weight")}
              />
              <FormInput
                id="quantity"
                label="Piece Count / Quantity"
                type="number"
                min="1"
                error={errors.quantity?.message}
                {...register("quantity")}
              />
              <div className="grid grid-cols-3 gap-3 sm:col-span-2">
                <FormInput
                  id="length"
                  label="Length (cm)"
                  type="number"
                  step="0.1"
                  placeholder="Optional"
                  error={errors.length?.message}
                  {...register("length")}
                />
                <FormInput
                  id="width"
                  label="Width (cm)"
                  type="number"
                  step="0.1"
                  placeholder="Optional"
                  error={errors.width?.message}
                  {...register("width")}
                />
                <FormInput
                  id="height"
                  label="Height (cm)"
                  type="number"
                  step="0.1"
                  placeholder="Optional"
                  error={errors.height?.message}
                  {...register("height")}
                />
              </div>

              <div className="space-y-2">
                <Label
                  htmlFor="payment_type"
                  className="text-sm font-semibold text-foreground"
                >
                  Payment Type
                </Label>
                <Select
                  value={paymentType}
                  onValueChange={(val) =>
                    setValue(
                      "payment_type",
                      (val as "cod" | "prepaid") ?? "cod",
                      { shouldValidate: true },
                    )
                  }
                >
                  <SelectTrigger id="payment_type">
                    <SelectValue>
                      {paymentType === "prepaid"
                        ? "Prepaid"
                        : "Cash on Delivery (COD)"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="cod">Cash on Delivery (COD)</SelectItem>
                    <SelectItem value="prepaid">Prepaid</SelectItem>
                  </SelectContent>
                </Select>
                {errors.payment_type && (
                  <p className="text-xs text-destructive">
                    {errors.payment_type.message}
                  </p>
                )}
              </div>

              <FormInput
                id="cod_amount"
                label="COD Amount (PKR)"
                type="number"
                step="0.01"
                min="0"
                disabled={paymentType === "prepaid"}
                placeholder={paymentType === "prepaid" ? "0.00" : "2500"}
                error={errors.cod_amount?.message}
                {...register("cod_amount")}
              />

              <div className="sm:col-span-2">
                <FormInput
                  id="declared_value"
                  label="Declared Value for Insurance (PKR, Optional)"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="0.00"
                  error={errors.declared_value?.message}
                  {...register("declared_value")}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Live Charge Summary Sidebar */}
        <div className="space-y-6">
          <Card className="sticky top-20 rounded-2xl shadow-[0_6px_20px_rgba(47,37,26,.04)]">
            <CardHeader className="border-b border-border pb-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-accent-foreground">
                    <Calculator size={18} />
                  </div>
                  <div>
                    <CardTitle className="text-base">
                      Estimated Charges
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Live courier tariff breakdown
                    </CardDescription>
                  </div>
                </div>
                {calculating && (
                  <LoaderCircle
                    size={16}
                    className="animate-spin text-primary"
                  />
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4 pt-5">
              <div className="space-y-2.5 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Shipping Charges
                  </span>
                  <span className="font-medium">
                    {charges.currency} {charges.shipping_charges.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    Fuel Surcharge (10%)
                  </span>
                  <span className="font-medium">
                    {charges.currency} {charges.fuel_charges.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">
                    COD / Insurance Fee
                  </span>
                  <span className="font-medium">
                    {charges.currency} {charges.other_charges.toFixed(2)}
                  </span>
                </div>
                <div className="border-t border-border pt-3">
                  <div className="flex items-center justify-between text-base font-bold">
                    <span>Total Courier Charges</span>
                    <span className="text-primary">
                      {charges.currency} {charges.total_charges.toFixed(2)}
                    </span>
                  </div>
                </div>
                {paymentType === "cod" && (
                  <div className="rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                    COD to collect from receiver:{" "}
                    <span className="font-semibold text-foreground">
                      PKR {Number(codAmount || 0).toFixed(2)}
                    </span>
                  </div>
                )}
              </div>

              <div className="space-y-2.5 pt-2">
                <Button
                  type="button"
                  disabled={isSubmitting}
                  onClick={submitWithStatus("booked")}
                  className="h-11 w-full rounded-md font-semibold"
                >
                  {isSubmitting ? (
                    <LoaderCircle size={16} className="animate-spin" />
                  ) : (
                    <Truck size={16} />
                  )}
                  <span>
                    {isEditing ? "Save Changes" : "Confirm & Book Shipment"}
                  </span>
                </Button>

                {!isEditing && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isSubmitting}
                    onClick={submitWithStatus("pending")}
                    className="h-10 w-full rounded-md"
                  >
                    Save as Draft (Pending)
                  </Button>
                )}

                {onCancel && (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={isSubmitting}
                    onClick={onCancel}
                    className="h-10 w-full rounded-md"
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </form>
  );
}
