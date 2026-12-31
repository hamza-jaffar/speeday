import { z } from "zod";

export const profileSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Your name is required.")
    .max(150, "Name must not exceed 150 characters."),
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address.")
    .max(191, "Email must not exceed 191 characters."),
});

export type ProfileFormValues = z.infer<typeof profileSchema>;

export const merchantProfileSchema = z.object({
  business_name: z
    .string()
    .trim()
    .min(1, "Business name is required.")
    .max(150, "Business name must not exceed 150 characters."),
  business_email: z
    .string()
    .trim()
    .min(1, "Business email is required.")
    .email("Please enter a valid business email.")
    .max(191, "Business email must not exceed 191 characters."),
  business_phone: z
    .string()
    .trim()
    .min(1, "Business phone is required.")
    .max(30, "Business phone must not exceed 30 characters."),
  city: z
    .string()
    .trim()
    .max(100, "City must not exceed 100 characters.")
    .optional()
    .or(z.literal("")),
  country: z
    .string()
    .trim()
    .min(1, "Country is required.")
    .max(100, "Country must not exceed 100 characters."),
  business_address: z
    .string()
    .trim()
    .min(1, "Business address is required.")
    .max(500, "Business address must not exceed 500 characters."),
});

export type MerchantProfileFormValues = z.infer<typeof merchantProfileSchema>;

export const changePasswordSchema = z
  .object({
    current_password: z.string().min(1, "Current password is required."),
    new_password: z
      .string()
      .min(8, "New password must be at least 8 characters.")
      .max(255, "New password is too long."),
    new_password_confirmation: z
      .string()
      .min(1, "Please confirm your new password."),
  })
  .refine((data) => data.new_password === data.new_password_confirmation, {
    message: "New password confirmation does not match.",
    path: ["new_password_confirmation"],
  });

export type ChangePasswordFormValues = z.infer<typeof changePasswordSchema>;

export const pickupAddressSchema = z.object({
  label: z
    .string()
    .trim()
    .min(1, "Address label is required.")
    .max(100, "Label must not exceed 100 characters."),
  sender_name: z
    .string()
    .trim()
    .min(1, "Sender name is required.")
    .max(150, "Sender name must not exceed 150 characters."),
  sender_phone: z
    .string()
    .trim()
    .min(1, "Sender phone is required.")
    .max(30, "Sender phone must not exceed 30 characters."),
  pickup_city: z
    .string()
    .trim()
    .min(1, "Pickup city is required.")
    .max(100, "Pickup city must not exceed 100 characters."),
  pickup_address: z
    .string()
    .trim()
    .min(1, "Pickup address is required.")
    .max(1000, "Pickup address must not exceed 1000 characters."),
  is_default: z.boolean().optional(),
});

export type PickupAddressFormValues = z.infer<typeof pickupAddressSchema>;
