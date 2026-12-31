import { apiClient } from "@/lib/axios";
import type {
  ChangePasswordFormValues,
  MerchantProfileFormValues,
  PickupAddressFormValues,
  ProfileFormValues,
} from "@/schemas/profile.schema";
import type { ApiResponse, AuthUser } from "@/types/auth";
import type {
  MerchantProfile,
  PickupAddress,
  ProfileData,
} from "@/types/profile";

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

  async changePassword(payload: ChangePasswordFormValues): Promise<void> {
    await apiClient.put("/profile/password", payload);
  },

  // Pickup addresses
  async listPickupAddresses(): Promise<PickupAddress[]> {
    const { data } = await apiClient.get<
      ApiResponse<{ addresses: PickupAddress[] }>
    >("/profile/pickup-addresses");
    return data.data.addresses;
  },

  async createPickupAddress(
    payload: PickupAddressFormValues,
  ): Promise<PickupAddress> {
    const { data } = await apiClient.post<
      ApiResponse<{ address: PickupAddress }>
    >("/profile/pickup-addresses", payload);
    return data.data.address;
  },

  async updatePickupAddress(
    payload: PickupAddressFormValues & { id: number },
  ): Promise<PickupAddress> {
    const { data } = await apiClient.put<
      ApiResponse<{ address: PickupAddress }>
    >("/profile/pickup-addresses", payload);
    return data.data.address;
  },

  async setDefaultPickupAddress(id: number): Promise<PickupAddress> {
    const { data } = await apiClient.post<
      ApiResponse<{ address: PickupAddress }>
    >("/profile/pickup-addresses/default", { id });
    return data.data.address;
  },

  async deletePickupAddress(id: number): Promise<void> {
    await apiClient.delete("/profile/pickup-addresses", { params: { id } });
  },
};
