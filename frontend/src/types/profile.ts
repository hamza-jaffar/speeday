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

export type ChangeRequestType = "contact_change" | "bank_account_change";
export type ChangeRequestStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "withdrawn";

export interface ChangeRequest {
  id: number;
  merchant_id: number;
  target_bank_account_id: number | null;
  request_reference: string;
  request_type: ChangeRequestType;
  before_values: Record<string, string> | null;
  after_values: Record<string, string>;
  reason: string;
  status: ChangeRequestStatus;
  admin_notes: string | null;
  requested_by_name: string | null;
  reviewed_at: string | null;
  withdrawn_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ChangeRequestSummary {
  total_count: number;
  pending_count: number;
  approved_count: number;
  withdrawn_count: number;
  rejected_count: number;
}

export interface ChangeRequestListResponse {
  requests: ChangeRequest[];
  summary: ChangeRequestSummary;
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

export type AwbLabelSize = "4x6" | "a4_2up" | "a4_4up";

export interface PrintPreferences {
  default_label_size: AwbLabelSize;
  copies_per_parcel: number;
  consignee_only: boolean;
  hide_contents_in_consignee_only: boolean;
  hide_charges_in_consignee_only: boolean;
}
