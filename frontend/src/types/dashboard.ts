import type { PaymentType, ShipmentStatus } from "@/types/shipment";

export type DashboardRange = 7 | 14 | 30 | 90;

export interface DashboardStats {
  total_shipments: number;
  pending_shipments: number;
  in_transit_shipments: number;
  delivered_shipments: number;
  returned_rto_shipments: number;
  returned_only_count: number;
  delivery_failed_count: number;
  cancelled_shipments: number;
  total_cod_amount: number;
  delivered_cod_amount: number;
  total_returns: number;
  pending_pickups: number;
  currency: string;
}

export interface ShipmentsOverTimePoint {
  date: string;
  label: string;
  total: number;
  delivered: number;
  failed_or_returned: number;
}

export interface StatusDistributionItem {
  status: ShipmentStatus;
  count: number;
  percentage: number;
}

export interface DeliveryOutcome {
  delivered: number;
  delivery_failed: number;
  returned: number;
  failure_total: number;
  cancelled: number;
  in_progress: number;
  evaluated_total: number;
  success_rate: number;
  failure_rate: number;
}

export interface RecentShipmentItem {
  id: number;
  tracking_number: string;
  order_reference: string | null;
  receiver_name: string;
  delivery_city: string;
  payment_type: PaymentType;
  cod_amount: number;
  currency: string;
  status: ShipmentStatus;
  created_at: string;
}

export interface RecentTrackingUpdateItem {
  id: number;
  shipment_id: number;
  tracking_number: string;
  event_type: string;
  description: string;
  location: string | null;
  status: ShipmentStatus;
  event_source: "system" | "courier" | "merchant" | "staff";
  event_time: string;
}

export interface RecentPickupRequestItem {
  id: number;
  pickup_reference: string;
  pickup_contact_name: string;
  pickup_city: string;
  requested_date: string;
  preferred_time: string | null;
  total_parcels: number;
  status: string;
  created_at: string;
}

export interface DashboardCodOverview {
  unsettled_cod: number;
  unsettled_count: number;
  settled_this_month: number;
  settled_this_month_count: number;
  last_payout_amount: number;
  last_payout_date: string | null;
  last_payout_reference: string | null;
}

export interface DashboardCreditOverview {
  currency: string;
  total_charges: number;
  total_paid: number;
  total_credits: number;
  outstanding_balance: number;
  overdue_amount: number;
  uninvoiced_charges: number;
  outstanding_invoices_count: number;
}

export interface DashboardNeedsAttention {
  pending_advice: number;
  unassigned_load_sheet_shipments: number;
  overdue_credit_invoices: number;
  unread_complaint_replies: number;
}

export interface CityPerformanceItem {
  city: string;
  total: number;
  delivered: number;
  returned: number;
  success_rate: number;
}

export interface DashboardOverviewResponse {
  range_days: DashboardRange;
  stats: DashboardStats;
  cod_overview?: DashboardCodOverview;
  credit_overview?: DashboardCreditOverview;
  needs_attention?: DashboardNeedsAttention;
  city_performance?: CityPerformanceItem[];
  charts: {
    shipments_over_time: ShipmentsOverTimePoint[];
    status_distribution: StatusDistributionItem[];
    delivery_outcome: DeliveryOutcome;
  };
  recent: {
    shipments: RecentShipmentItem[];
    tracking_updates: RecentTrackingUpdateItem[];
    pickup_requests: RecentPickupRequestItem[];
  };
}
