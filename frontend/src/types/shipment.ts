export type ShipmentStatus =
  | "pending"
  | "booked"
  | "pickup_requested"
  | "picked_up"
  | "in_transit"
  | "out_for_delivery"
  | "delivered"
  | "delivery_failed"
  | "returned"
  | "cancelled";

export type PaymentType = "cod" | "prepaid";

export interface Shipment {
  id: number;
  merchant_id: number;
  created_by_user_id: number;
  tracking_number: string;
  order_reference: string | null;
  sender_name: string;
  sender_phone: string;
  pickup_address: string;
  pickup_city: string;
  receiver_name: string;
  receiver_phone: string;
  receiver_alternate_phone: string | null;
  delivery_address: string;
  delivery_city: string;
  delivery_instructions: string | null;
  parcel_description: string | null;
  quantity: number;
  weight: number;
  length: number | null;
  width: number | null;
  height: number | null;
  declared_value: number | null;
  payment_type: PaymentType;
  cod_amount: number;
  shipping_charges: number;
  fuel_charges: number;
  other_charges: number;
  total_charges: number;
  currency: string;
  status: ShipmentStatus;
  created_at: string;
  updated_at: string;
}

export interface ShipmentCharges {
  shipping_charges: number;
  fuel_charges: number;
  other_charges: number;
  total_charges: number;
  currency: string;
}

export interface ShipmentEvent {
  id: number;
  shipment_id: number;
  merchant_id: number;
  event_type: string;
  description: string;
  location: string | null;
  status: ShipmentStatus;
  event_source: "system" | "courier" | "merchant" | "staff";
  event_time: string;
  created_at: string;
}

export interface PickupRequest {
  id: number;
  merchant_id: number;
  pickup_reference: string;
  pickup_contact_name: string;
  pickup_phone: string;
  pickup_address: string;
  pickup_city: string;
  requested_date: string;
  preferred_time: string | null;
  total_parcels: number;
  instructions: string | null;
  status:
    | "pending"
    | "confirmed"
    | "assigned"
    | "picked_up"
    | "completed"
    | "rejected"
    | "cancelled";
  rejection_reason: string | null;
  shipment_count?: number;
  tracking_numbers?: string[];
  created_at: string;
  updated_at: string;
}

export interface ShipmentReturn {
  id: number;
  shipment_id: number;
  merchant_id: number;
  return_reference: string;
  return_type: "rto" | "merchant_requested";
  reason: string;
  status:
    | "requested"
    | "approved"
    | "in_transit"
    | "received"
    | "rejected"
    | "cancelled";
  requested_at: string;
  completed_at: string | null;
  tracking_number?: string;
  receiver_name?: string;
  delivery_city?: string;
  cod_amount?: number;
  shipment_status?: ShipmentStatus;
}

export interface BulkUpload {
  id: number;
  merchant_id: number;
  uploaded_by_user_id: number;
  file_name: string;
  file_path: string;
  total_rows: number;
  successful_rows: number;
  failed_rows: number;
  status:
    | "uploaded"
    | "validating"
    | "validated"
    | "processing"
    | "completed"
    | "failed";
  created_at: string;
  updated_at: string;
}

export interface BulkUploadRow {
  id: number;
  bulk_upload_id: number;
  row_number: number;
  row_data: Record<string, string | number | null>;
  status: "pending" | "valid" | "invalid" | "processed" | "failed";
  error_message: string | null;
  shipment_id: number | null;
  tracking_number?: string | null;
  created_at: string;
}

export interface BulkUploadDetail {
  upload: BulkUpload;
  rows: BulkUploadRow[];
}

export interface ShipmentListResponse {
  shipments: Shipment[];
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
  summary: Record<ShipmentStatus | "all", number>;
}

export interface ShipmentDetailResponse {
  shipment: Shipment;
  events: ShipmentEvent[];
  pickups: PickupRequest[];
  returns: ShipmentReturn[];
}

export interface ShipmentFilters {
  page?: number;
  per_page?: number;
  status?: string;
  payment_type?: string;
  delivery_city?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
}
