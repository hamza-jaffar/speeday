import { z } from "zod";

const optionalNumberString = z
  .string()
  .trim()
  .optional()
  .or(z.literal(""))
  .refine(
    (val) => !val || (!Number.isNaN(Number(val)) && Number(val) >= 0),
    "Must be a non-negative number.",
  );

export const shipmentSchema = z
  .object({
    order_reference: z
      .string()
      .trim()
      .max(100, "Order reference cannot exceed 100 characters.")
      .optional()
      .or(z.literal("")),
    sender_name: z
      .string()
      .trim()
      .min(1, "Sender name is required.")
      .max(150, "Sender name cannot exceed 150 characters."),
    sender_phone: z
      .string()
      .trim()
      .min(1, "Sender phone is required.")
      .max(30, "Sender phone cannot exceed 30 characters."),
    pickup_city: z
      .string()
      .trim()
      .min(1, "Pickup city is required.")
      .max(100, "Pickup city cannot exceed 100 characters."),
    pickup_address: z
      .string()
      .trim()
      .min(1, "Pickup address is required.")
      .max(1000, "Pickup address cannot exceed 1000 characters."),
    receiver_name: z
      .string()
      .trim()
      .min(1, "Receiver name is required.")
      .max(150, "Receiver name cannot exceed 150 characters."),
    receiver_phone: z
      .string()
      .trim()
      .min(1, "Receiver phone is required.")
      .max(30, "Receiver phone cannot exceed 30 characters."),
    receiver_alternate_phone: z
      .string()
      .trim()
      .max(30, "Alternate phone cannot exceed 30 characters.")
      .optional()
      .or(z.literal("")),
    delivery_city: z
      .string()
      .trim()
      .min(1, "Delivery city is required.")
      .max(100, "Delivery city cannot exceed 100 characters."),
    delivery_address: z
      .string()
      .trim()
      .min(1, "Delivery address is required.")
      .max(1000, "Delivery address cannot exceed 1000 characters."),
    delivery_instructions: z
      .string()
      .trim()
      .max(500, "Delivery instructions cannot exceed 500 characters.")
      .optional()
      .or(z.literal("")),
    parcel_description: z
      .string()
      .trim()
      .max(255, "Parcel description cannot exceed 255 characters.")
      .optional()
      .or(z.literal("")),
    quantity: z
      .string()
      .trim()
      .refine(
        (val) =>
          val !== "" &&
          !Number.isNaN(Number(val)) &&
          Number.isInteger(Number(val)) &&
          Number(val) >= 1 &&
          Number(val) <= 1000,
        "Quantity must be a whole number between 1 and 1000.",
      ),
    weight: z
      .string()
      .trim()
      .refine(
        (val) =>
          val !== "" &&
          !Number.isNaN(Number(val)) &&
          Number(val) > 0 &&
          Number(val) <= 5000,
        "Weight must be greater than 0 and up to 5000 kg.",
      ),
    length: optionalNumberString,
    width: optionalNumberString,
    height: optionalNumberString,
    declared_value: optionalNumberString,
    payment_type: z.enum(["cod", "prepaid"]),
    cod_amount: z
      .string()
      .trim()
      .refine(
        (val) => val === "" || (!Number.isNaN(Number(val)) && Number(val) >= 0),
        "COD amount must be a non-negative number.",
      ),
    status: z.enum(["pending", "booked"]),
  })
  .superRefine((data, ctx) => {
    if (data.payment_type === "cod") {
      const cod = Number(data.cod_amount || 0);
      if (Number.isNaN(cod) || cod <= 0) {
        ctx.addIssue({
          code: "custom",
          path: ["cod_amount"],
          message: "COD amount must be greater than 0 for COD shipments.",
        });
      }
    }
  });

export type ShipmentFormValues = z.infer<typeof shipmentSchema>;

export const pickupRequestSchema = z.object({
  pickup_contact_name: z
    .string()
    .trim()
    .min(1, "Contact name is required.")
    .max(150),
  pickup_phone: z.string().trim().min(1, "Contact phone is required.").max(30),
  pickup_city: z.string().trim().min(1, "Pickup city is required.").max(100),
  pickup_address: z
    .string()
    .trim()
    .min(1, "Pickup address is required.")
    .max(1000),
  requested_date: z.string().trim().min(1, "Pickup date is required."),
  preferred_time: z.string().trim().max(50).optional().or(z.literal("")),
  instructions: z.string().trim().max(500).optional().or(z.literal("")),
});

export type PickupRequestFormValues = z.infer<typeof pickupRequestSchema>;

export const returnRequestSchema = z.object({
  shipment_id: z.string().min(1, "Please select a shipment."),
  return_type: z.enum(["merchant_requested", "rto"]),
  reason: z
    .string()
    .trim()
    .min(3, "Please provide a reason for the return.")
    .max(500, "Reason cannot exceed 500 characters."),
});

export type ReturnRequestFormValues = z.infer<typeof returnRequestSchema>;
