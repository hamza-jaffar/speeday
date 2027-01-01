export type ShipperAdviceStatus =
  | "pending"
  | "answered"
  | "expired"
  | "cancelled";

export type ShipperAdviceAction = "reattempt" | "return_to_origin";

export interface ShipperAdvice {
  id: number;
  merchant_id: number;
  shipment_id: number;
  advice_reference: string;
  tracking_number: string;
  order_reference: string | null;
  receiver_name: string;
  receiver_phone: string;
  delivery_city: string;
  delivery_address: string;
  payment_type: "cod" | "prepaid";
  cod_amount: number;
  currency: string;
  shipment_status: string;
  failure_reason: string;
  attempt_number: number;
  status: ShipperAdviceStatus;
  action_taken: ShipperAdviceAction | null;
  corrected_phone: string | null;
  corrected_address: string | null;
  preferred_delivery_date: string | null;
  rider_instructions: string | null;
  merchant_remarks: string | null;
  responded_by_name: string | null;
  due_at: string | null;
  responded_at: string | null;
  is_overdue: boolean;
  waiting_hours: number;
  created_at: string;
  updated_at: string;
}

export interface ShipperAdviceSummary {
  pending_count: number;
  overdue_count: number;
  answered_count: number;
  reattempt_count: number;
  rto_count: number;
}

export interface ShipperAdviceListResponse {
  advices: ShipperAdvice[];
  summary: ShipperAdviceSummary;
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

export interface ShipperAdviceRespondPayload {
  advice_id: number;
  action: ShipperAdviceAction;
  corrected_phone?: string;
  corrected_address?: string;
  preferred_delivery_date?: string;
  rider_instructions?: string;
  merchant_remarks?: string;
}
