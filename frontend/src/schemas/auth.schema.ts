import { z } from "zod";

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(20, "Password must not exceed 20 characters."),
  remember_me: z.boolean(),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerAccountSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Your name is required.")
    .max(150, "Name must not exceed 150 characters."),
  email: z
    .string()
    .trim()
    .min(1, "Login email is required.")
    .email("Please enter a valid email address.")
    .max(191, "Email must not exceed 191 characters."),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(72, "Password must not exceed 72 characters."),
  password_confirmation: z
    .string()
    .min(1, "Please confirm your password.")
    .max(72, "Password must not exceed 72 characters."),
});

export const registerMerchantSchema = z.object({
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
  business_address: z
    .string()
    .trim()
    .min(1, "Business address is required.")
    .max(500, "Business address must not exceed 500 characters."),
});

export const registerSchema = registerAccountSchema
  .merge(registerMerchantSchema)
  .refine((data) => data.password === data.password_confirmation, {
    message: "Passwords do not match.",
    path: ["password_confirmation"],
  });

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address.")
    .max(191, "Email must not exceed 191 characters."),
});

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .max(72, "Password must not exceed 72 characters."),
    password_confirmation: z
      .string()
      .min(1, "Please confirm your new password.")
      .max(72, "Password must not exceed 72 characters."),
  })
  .refine((data) => data.password === data.password_confirmation, {
    message: "Passwords do not match.",
    path: ["password_confirmation"],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
