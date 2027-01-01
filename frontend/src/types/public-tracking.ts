export interface PublicTrackingSummary {
  tracking_number: string;
  order_reference: string | null;
  status: string;
  origin_city: string;
  destination_city: string;
  sender_name: string;
  sender_phone_masked: string;
  receiver_name: string;
  receiver_phone_masked: string;
  payment_type: string;
  quantity: number;
  weight: number;
  booked_at: string;
  updated_at: string;
}

export interface PublicTrackingEvent {
  id: number;
  event_type: string;
  status: string;
  location: string | null;
  description: string;
  source: string;
  event_time: string;
}

export interface PublicTrackingDetail {
  summary: PublicTrackingSummary;
  events: PublicTrackingEvent[];
}

export interface PublicTrackingResponse {
  exact_match: boolean;
  shipment: PublicTrackingDetail | null;
  matches: PublicTrackingSummary[];
}
