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
