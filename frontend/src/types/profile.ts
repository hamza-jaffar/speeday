import type { AuthUser } from "@/types/auth";

export interface MerchantProfile {
  id: number;
  merchant_code: string;
  business_name: string;
  business_email: string;
  business_phone: string;
  business_address: string;
  city: string;
  country: string;
  status: string;
}

export interface ProfileData {
  user: AuthUser;
  merchant: MerchantProfile;
}

export interface PickupAddress {
  id: number;
  merchant_id: number;
  label: string;
  sender_name: string;
  sender_phone: string;
  pickup_city: string;
  pickup_address: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}
