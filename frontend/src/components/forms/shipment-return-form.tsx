import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckIcon,
  ChevronDownIcon,
  LoaderCircle,
  RotateCcw,
  Search,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "cn";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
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
  returnRequestSchema,
  type ReturnRequestFormValues,
} from "@/schemas/shipment.schema";
import { shipmentService } from "@/services/shipment.service";
import type { Shipment, ShipmentReturn } from "@/types/shipment";

interface ShipmentReturnFormProps {
  eligibleShipments: Shipment[];
  initialShipmentId?: number;
  onCreated: (ret: ShipmentReturn) => void;
}

export default function ShipmentReturnForm({
  eligibleShipments,
  initialShipmentId,
  onCreated,
}: ShipmentReturnFormProps) {
  const [serverError, setServerError] = useState("");
  const [shipmentDropdownOpen, setShipmentDropdownOpen] = useState(false);
  const [shipmentSearch, setShipmentSearch] = useState("");

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReturnRequestFormValues>({
    resolver: zodResolver(returnRequestSchema),
    defaultValues: {
      shipment_id: initialShipmentId ? String(initialShipmentId) : "",
      return_type: "merchant_requested",
      reason: "",
    },
  });

  const selectedShipmentId = watch("shipment_id");
  const selectedReturnType = watch("return_type");

  const selectedShipment = eligibleShipments.find(
    (s) => String(s.id) === selectedShipmentId,
  );

  const filteredShipments = useMemo(() => {
    const q = shipmentSearch.trim().toLowerCase();
    if (!q) return eligibleShipments;
    return eligibleShipments.filter(
      (s) =>
        s.tracking_number.toLowerCase().includes(q) ||
        s.receiver_name.toLowerCase().includes(q) ||
        s.delivery_city.toLowerCase().includes(q) ||
        (s.order_reference ?? "").toLowerCase().includes(q),
    );
  }, [eligibleShipments, shipmentSearch]);

  const onSubmit = async (values: ReturnRequestFormValues) => {
    setServerError("");
    try {
      const created = await shipmentService.createReturn({
        shipment_id: Number(values.shipment_id),
        return_type: values.return_type,
        reason: values.reason,
      });
      toast.success(`Return request ${created.return_reference} submitted.`);
      reset({
        shipment_id: "",
        return_type: "merchant_requested",
        reason: "",
      });
      setShipmentSearch("");
      onCreated(created);
    } catch (err) {
      const msg = extractApiError(
        err,
        "Failed to submit return request.",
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
            <RotateCcw size={20} />
          </div>
          <div>
            <CardTitle className="text-base">Request a Return</CardTitle>
            <CardDescription className="text-xs">
              Available for shipments in transit, out for delivery, failed, or
              delivered.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-5">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              {serverError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-sm font-semibold text-foreground">
                Shipment
              </Label>
              <Popover
                open={shipmentDropdownOpen}
                onOpenChange={setShipmentDropdownOpen}
              >
                <PopoverTrigger
                  type="button"
                  className={cn(
                    "flex h-11 w-full items-center justify-between gap-2 rounded-xl border border-input bg-background/40 px-3 text-left text-sm outline-none transition focus:border-primary",
                    !selectedShipment && "text-muted-foreground",
                  )}
                >
                  <span className="truncate">
                    {selectedShipment
                      ? `${selectedShipment.tracking_number} — ${selectedShipment.receiver_name} (${selectedShipment.delivery_city})`
                      : "Select eligible shipment..."}
                  </span>
                  <ChevronDownIcon className="size-4 shrink-0 text-muted-foreground" />
                </PopoverTrigger>
                <PopoverContent
                  className="w-(--anchor-width) p-2"
                  align="start"
                >
                  <div className="relative mb-2">
                    <Search
                      size={14}
                      className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
                    />
                    <Input
                      value={shipmentSearch}
                      onChange={(e) => setShipmentSearch(e.target.value)}
                      placeholder="Search tracking #, receiver, city..."
                      className="h-9 rounded-lg bg-background/60 pl-8 text-xs shadow-none"
                    />
                  </div>
                  <div className="max-h-56 space-y-0.5 overflow-y-auto">
                    {filteredShipments.length === 0 ? (
                      <div className="px-2.5 py-4 text-center text-xs text-muted-foreground">
                        No matching eligible shipments.
                      </div>
                    ) : (
                      filteredShipments.map((s) => {
                        const isSelected = String(s.id) === selectedShipmentId;
                        return (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              setValue("shipment_id", String(s.id), {
                                shouldValidate: true,
                              });
                              setShipmentDropdownOpen(false);
                            }}
                            className={cn(
                              "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition hover:bg-accent hover:text-accent-foreground",
                              isSelected && "bg-accent/70 font-semibold",
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <div className="truncate font-semibold text-foreground">
                                {s.tracking_number}
                              </div>
                              <div className="truncate text-muted-foreground">
                                {s.receiver_name} • {s.delivery_city}
                              </div>
                            </div>
                            {isSelected && (
                              <CheckIcon className="size-4 shrink-0 text-primary" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </PopoverContent>
              </Popover>
              {errors.shipment_id && (
                <p className="text-xs text-destructive">
                  {errors.shipment_id.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-semibold text-foreground">
                Return Type
              </Label>
              <Select
                value={selectedReturnType}
                onValueChange={(val) =>
                  setValue(
                    "return_type",
                    (val as "merchant_requested" | "rto") ??
                      "merchant_requested",
                    { shouldValidate: true },
                  )
                }
              >
                <SelectTrigger>
                  <SelectValue>
                    {selectedReturnType === "rto"
                      ? "Return to Origin (RTO)"
                      : "Merchant Requested Return"}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="merchant_requested">
                    Merchant Requested Return
                  </SelectItem>
                  <SelectItem value="rto">Return to Origin (RTO)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label
              htmlFor="reason"
              className="text-sm font-semibold text-foreground"
            >
              Reason for Return
            </Label>
            <Textarea
              id="reason"
              rows={2}
              placeholder="Customer refused parcel / order cancelled by buyer..."
              className="rounded-xl bg-background/40 shadow-none"
              {...register("reason")}
            />
            {errors.reason && (
              <p className="text-xs text-destructive">
                {errors.reason.message}
              </p>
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
              <span>Submit Return Request</span>
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
