import { apiClient } from "@/lib/axios";
import type {
  ChangePasswordFormValues,
  MerchantProfileFormValues,
  PickupAddressFormValues,
  ProfileFormValues,
} from "@/schemas/profile.schema";
import type { ApiResponse, AuthUser } from "@/types/auth";
import type {
  ChangeRequest,
  ChangeRequestListResponse,
  MerchantProfile,
  PickupAddress,
  PrintPreferences,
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

  // Change requests (approval workflow)
  async listChangeRequests(
    params: {
      page?: number;
      per_page?: number;
      request_type?: string;
      status?: string;
    } = {},
  ): Promise<ChangeRequestListResponse> {
    const { data } = await apiClient.get<
      ApiResponse<ChangeRequestListResponse>
    >("/profile/change-requests", { params });
    return data.data;
  },

  async submitContactChangeRequest(payload: {
    business_email: string;
    business_phone: string;
    business_address: string;
    city?: string;
    country: string;
    reason: string;
  }): Promise<ChangeRequest> {
    const { data } = await apiClient.post<
      ApiResponse<{ request: ChangeRequest }>
    >("/profile/change-requests/contact", payload);
    return data.data.request;
  },

  async submitBankChangeRequest(payload: {
    target_bank_account_id?: number;
    bank_name: string;
    account_title: string;
    account_number: string;
    iban?: string;
    branch_name?: string;
    branch_code?: string;
    reason: string;
  }): Promise<ChangeRequest> {
    const { data } = await apiClient.post<
      ApiResponse<{ request: ChangeRequest }>
    >("/profile/change-requests/bank", payload);
    return data.data.request;
  },

  async withdrawChangeRequest(id: number): Promise<ChangeRequest> {
    const { data } = await apiClient.post<
      ApiResponse<{ request: ChangeRequest }>
    >("/profile/change-requests/withdraw", { id });
    return data.data.request;
  },

  // Printing preferences
  async getPrintPreferences(): Promise<PrintPreferences> {
    const { data } = await apiClient.get<
      ApiResponse<{ preferences: PrintPreferences }>
    >("/profile/print-preferences");
    return data.data.preferences;
  },

  async updatePrintPreferences(
    payload: PrintPreferences,
  ): Promise<PrintPreferences> {
    const { data } = await apiClient.put<
      ApiResponse<{ preferences: PrintPreferences }>
    >("/profile/print-preferences", payload);
    return data.data.preferences;
  },
};
