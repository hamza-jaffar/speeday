import { apiClient } from "@/lib/axios";
import type { LoginFormValues, RegisterFormValues } from "@/schemas/auth.schema";
import type {
  ApiResponse,
  AuthSession,
  LoginResponseData,
  MeResponseData,
  RegisterResponseData,
} from "@/types/auth";

export const authService = {
  async login(payload: LoginFormValues): Promise<AuthSession> {
    const { data } = await apiClient.post<ApiResponse<LoginResponseData>>(
      "/auth/login",
      payload,
    );

    return {
      user: {
        id: data.data.user.id,
        name: data.data.user.name,
        email: data.data.user.email,
        status: "active",
      },
      merchant: {
        id: data.data.merchant.id,
        business_name: data.data.merchant.name,
        merchant_code: data.data.merchant.code,
        status: "active",
      },
      is_active: true,
    };
  },

  async register(
    payload: RegisterFormValues,
  ): Promise<ApiResponse<RegisterResponseData>> {
    const { data } = await apiClient.post<ApiResponse<RegisterResponseData>>(
      "/auth/register",
      payload,
    );

    return data;
  },

  async logout(): Promise<void> {
    await apiClient.post<ApiResponse<null>>("/auth/logout");
  },

  async me(): Promise<AuthSession | null> {
    const { data } = await apiClient.get<ApiResponse<MeResponseData>>(
      "/auth/me",
    );

    if (!data.success || !data.data) {
      return null;
    }

    return {
      user: data.data.user,
      merchant: data.data.merchant,
      is_active: data.data.is_active,
    };
  },

  async forgotPassword(email: string): Promise<ApiResponse<null>> {
    const { data } = await apiClient.post<ApiResponse<null>>(
      "/auth/forgot-password",
      { email },
    );
    return data;
  },

  async verifyResetToken(
    email: string,
    token: string,
  ): Promise<ApiResponse<{ valid: boolean }>> {
    const { data } = await apiClient.post<ApiResponse<{ valid: boolean }>>(
      "/auth/verify-reset-token",
      { email, token },
    );
    return data;
  },

  async resetPassword(payload: {
    email: string;
    token: string;
    password: string;
    password_confirmation: string;
  }): Promise<ApiResponse<null>> {
    const { data } = await apiClient.post<ApiResponse<null>>(
      "/auth/reset-password",
      payload,
    );
    return data;
  },
};
