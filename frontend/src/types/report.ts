export type ReportType =
  | "shipments"
  | "delivery-performance"
  | "rto"
  | "cod";

export interface ReportPagination {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface ReportBaseFilters {
  date_from?: string;
  date_to?: string;
  city?: string;
  search?: string;
  page?: number;
  per_page?: number;
}

// -----------------------------------------------------------------------------
// Shipment Reports
// -----------------------------------------------------------------------------

export interface ShipmentReportFilters extends ReportBaseFilters {
  status?: string;
  payment_type?: string;
}

export interface ShipmentReportSummary {
  total_shipments: number;
  pending_count: number;
  in_transit_count: number;
  delivered_count: number;
  rto_failed_count: number;
  cancelled_count: number;
  total_cod_amount: number;
  total_charges: number;
  total_weight: number;
  total_pieces: number;
  currency: string;
}

export interface ShipmentReportStatusItem {
  status: string;
  count: number;
  percentage: number;
  cod_amount: number;
}

export interface ShipmentReportCityItem {
  city: string;
  total: number;
  delivered: number;
  failed_or_returned: number;
  cod_amount: number;
}

export interface ShipmentReportRow {
  id: number;
  tracking_number: string;
  order_reference: string | null;
  receiver_name: string;
  receiver_phone: string;
  pickup_city: string;
  delivery_city: string;
  payment_type: "cod" | "prepaid";
  cod_amount: number;
  shipping_charges: number;
  fuel_charges: number;
  other_charges: number;
  total_charges: number;
  weight: number;
  quantity: number;
  currency: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface ShipmentReportResponse {
  summary: ShipmentReportSummary;
  status_breakdown: ShipmentReportStatusItem[];
  top_cities: ShipmentReportCityItem[];
  cities: string[];
  shipments: ShipmentReportRow[];
  pagination: ReportPagination;
}

// -----------------------------------------------------------------------------
// Delivery Performance Report
// -----------------------------------------------------------------------------

export interface DeliveryPerformanceFilters {
  date_from?: string;
  date_to?: string;
  city?: string;
  payment_type?: string;
}

export interface DeliveryPerformanceSummary {
  total_shipments: number;
  evaluated: number;
  delivered: number;
  delivery_failed: number;
  returned: number;
  failure_total: number;
  cancelled: number;
  in_progress: number;
  success_rate: number;
  failure_rate: number;
  rto_rate: number;
  cancellation_rate: number;
  avg_delivery_hours: number | null;
  delivered_cod: number;
  currency: string;
}

export interface DeliveryPerformanceDailyPoint {
  date: string;
  label: string;
  total: number;
  delivered: number;
  failed: number;
  returned: number;
  success_rate: number;
}

export interface CityDeliveryPerformance {
  city: string;
  total: number;
  delivered: number;
  delivery_failed: number;
  returned: number;
  cancelled: number;
  in_progress: number;
  evaluated: number;
  success_rate: number;
  rto_rate: number;
  total_cod: number;
  avg_delivery_hours: number | null;
}

export interface PaymentDeliveryPerformance {
  payment_type: string;
  total: number;
  delivered: number;
  failed_or_returned: number;
  cancelled: number;
  success_rate: number;
  rto_rate: number;
}

export interface DeliveryPerformanceResponse {
  summary: DeliveryPerformanceSummary;
  daily_trend: DeliveryPerformanceDailyPoint[];
  city_performance: CityDeliveryPerformance[];
  payment_breakdown: PaymentDeliveryPerformance[];
  cities: string[];
}

// -----------------------------------------------------------------------------
// RTO / Returns Report
// -----------------------------------------------------------------------------

export interface RtoReportFilters extends ReportBaseFilters {
  status?: string;
  return_type?: string;
}

export interface RtoReportSummary {
  total_returns: number;
  total_shipments_in_period: number;
  rto_rate: number;
  rto_count: number;
  merchant_requested_count: number;
  requested_count: number;
  approved_count: number;
  in_transit_count: number;
  received_count: number;
  rejected_count: number;
  cancelled_count: number;
  cod_at_risk: number;
  total_shipping_charges: number;
  currency: string;
}

export interface RtoReasonItem {
  reason: string;
  count: number;
  percentage: number;
  cod_at_risk: number;
}

export interface RtoCityItem {
  city: string;
  total_returns: number;
  rto_count: number;
  cod_at_risk: number;
}

export interface RtoReportRow {
  id: number;
  return_reference: string;
  return_type: "rto" | "merchant_requested";
  reason: string;
  status: string;
  requested_at: string;
  completed_at: string | null;
  tracking_number: string;
  order_reference: string | null;
  receiver_name: string;
  receiver_phone: string;
  delivery_city: string;
  payment_type: "cod" | "prepaid";
  cod_amount: number;
  total_charges: number;
  currency: string;
  shipment_status: string;
}

export interface RtoReportResponse {
  summary: RtoReportSummary;
  reason_breakdown: RtoReasonItem[];
  city_breakdown: RtoCityItem[];
  cities: string[];
  returns: RtoReportRow[];
  pagination: ReportPagination;
}

// -----------------------------------------------------------------------------
// COD Report
// -----------------------------------------------------------------------------

export interface CodReportFilters extends ReportBaseFilters {
  status?: string;
}

export interface CodReportSummary {
  total_count: number;
  total_expected: number;
  total_collected: number;
  pending_amount: number;
  failed_reversed_amount: number;
  collection_rate: number;
  pending_count: number;
  collected_count: number;
  partially_collected_count: number;
  failed_count: number;
  reversed_count: number;
  gross_settled: number;
  shipping_deductions: number;
  net_settled: number;
  paid_settlements_count: number;
  currency: string;
}

export interface CodStatusBreakdownItem {
  status: string;
  count: number;
  expected_amount: number;
  collected_amount: number;
  percentage: number;
}

export interface CodCityBreakdownItem {
  city: string;
  count: number;
  expected_amount: number;
  collected_amount: number;
  pending_amount: number;
  collection_rate: number;
}

export interface CodDailyTrendPoint {
  date: string;
  label: string;
  expected_amount: number;
  collected_amount: number;
}

export interface CodReportRow {
  id: number;
  shipment_id: number;
  tracking_number: string;
  order_reference: string | null;
  receiver_name: string;
  receiver_phone: string;
  delivery_city: string;
  expected_amount: number;
  collected_amount: number;
  total_charges: number;
  currency: string;
  status: string;
  shipment_status: string;
  courier_reference: string | null;
  collected_at: string | null;
  verified_at: string | null;
  remarks: string | null;
  created_at: string;
}

export interface CodReportResponse {
  summary: CodReportSummary;
  status_breakdown: CodStatusBreakdownItem[];
  city_breakdown: CodCityBreakdownItem[];
  daily_trend: CodDailyTrendPoint[];
  cities: string[];
  collections: CodReportRow[];
  pagination: ReportPagination;
}
