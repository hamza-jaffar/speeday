import axios from "axios";
import type { ApiResponse, ValidationErrors } from "@/types/auth";

export const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "/speeday/backend",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
    Accept: "application/json",
  },
});

export interface NormalizedApiError<TField extends string = string> {
  message: string;
  status?: number;
  fieldErrors: Partial<Record<TField, string>>;
}

export function extractApiError<TField extends string = string>(
  error: unknown,
  fallbackMessage = "Something went wrong. Please try again.",
): NormalizedApiError<TField> {
  if (!axios.isAxiosError<ApiResponse<unknown, TField>>(error)) {
    return {
      message: error instanceof Error ? error.message : fallbackMessage,
      fieldErrors: {},
    };
  }

  const responseData = error.response?.data;
  const fieldErrors: Partial<Record<TField, string>> = {};

  if (responseData?.errors && typeof responseData.errors === "object") {
    for (const [field, messages] of Object.entries(
      responseData.errors as ValidationErrors<TField>,
    )) {
      if (Array.isArray(messages) && messages[0]) {
        fieldErrors[field as TField] = messages[0];
      }
    }
  }

  return {
    message: responseData?.message ?? fallbackMessage,
    status: error.response?.status,
    fieldErrors,
  };
}
