export type LoadSheetStatus =
  | "draft"
  | "generated"
  | "handed_over"
  | "cancelled";

export interface LoadSheetShipmentItem {
  id: number;
  tracking_number: string;
  order_reference: string | null;
  receiver_name: string;
  receiver_phone: string;
  pickup_city: string;
  delivery_city: string;
  delivery_address: string;
  quantity: number;
  weight: number;
  payment_type: "cod" | "prepaid";
  cod_amount: number;
  currency: string;
  status: string;
  created_at: string;
}

export interface LoadSheet {
  id: number;
  merchant_id: number;
  load_sheet_number: string;
  total_shipments: number;
  total_pieces: number;
  total_weight: number;
  total_cod_amount: number;
  destinations_summary: string | null;
  currency: string;
  status: LoadSheetStatus;
  rider_name: string | null;
  vehicle_number: string | null;
  notes: string | null;
  handed_over_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface LoadSheetSummary {
  total_sheets: number;
  generated_count: number;
  handed_over_count: number;
  cancelled_count: number;
  total_shipments: number;
}

export interface LoadSheetListResponse {
  load_sheets: LoadSheet[];
  summary: LoadSheetSummary;
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

export interface LoadSheetUnassignedResponse {
  shipments: LoadSheetShipmentItem[];
  cities: string[];
}

export interface LoadSheetDetailResponse {
  load_sheet: LoadSheet;
  shipments: LoadSheetShipmentItem[];
}
