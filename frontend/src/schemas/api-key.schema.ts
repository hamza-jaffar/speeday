import { z } from "zod";

export const createApiKeySchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "API key name must be at least 2 characters.")
    .max(120, "API key name cannot exceed 120 characters."),
  scopes: z
    .array(z.string())
    .min(1, "Select at least one permission scope."),
  expires_at: z.string().optional().nullable(),
});

export type CreateApiKeyFormValues = z.infer<typeof createApiKeySchema>;
