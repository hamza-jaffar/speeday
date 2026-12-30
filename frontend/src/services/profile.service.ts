import { apiClient } from "@/lib/axios";
import type {
  MerchantProfileFormValues,
  ProfileFormValues,
} from "@/schemas/profile.schema";
import type { ApiResponse, AuthUser } from "@/types/auth";
import type { MerchantProfile, ProfileData } from "@/types/profile";

export const profileService = {
  async getProfile(): Promise<ProfileData> {
    const { data } = await apiClient.get<ApiResponse<ProfileData>>("/profile");
    return data.data;
  },

  async updateProfile(payload: ProfileFormValues): Promise<AuthUser> {
    const { data } = await apiClient.put<ApiResponse<{ user: AuthUser }>>(
      "/profile",
      payload,
    );
    return data.data.user;
  },

  async updateMerchant(
    payload: MerchantProfileFormValues,
  ): Promise<MerchantProfile> {
    const { data } = await apiClient.put<
      ApiResponse<{ merchant: MerchantProfile }>
    >("/profile/merchant", payload);
    return data.data.merchant;
  },
};
