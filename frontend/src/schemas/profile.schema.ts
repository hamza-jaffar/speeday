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
