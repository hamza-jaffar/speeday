import { z } from "zod";

export const bankAccountSchema = z.object({
  bank_name: z
    .string()
    .trim()
    .min(2, "Bank name must be at least 2 characters.")
    .max(150, "Bank name is too long."),
  account_title: z
    .string()
    .trim()
    .min(2, "Account title must be at least 2 characters.")
    .max(150, "Account title is too long."),
  account_number: z
    .string()
    .trim()
    .min(5, "Account number must be at least 5 characters.")
    .max(100, "Account number is too long."),
  iban: z
    .string()
    .trim()
    .max(34, "IBAN must not exceed 34 characters.")
    .optional()
    .or(z.literal("")),
  branch_name: z.string().trim().max(150).optional().or(z.literal("")),
  branch_code: z.string().trim().max(30).optional().or(z.literal("")),
  is_default: z.boolean().optional(),
});

export type BankAccountFormValues = z.infer<typeof bankAccountSchema>;

export const settlementRequestSchema = z.object({
  bank_account_id: z.string().min(1, "Please select a bank account."),
  period_start: z.string().optional().or(z.literal("")),
  period_end: z.string().optional().or(z.literal("")),
});

export type SettlementRequestFormValues = z.infer<
  typeof settlementRequestSchema
>;
