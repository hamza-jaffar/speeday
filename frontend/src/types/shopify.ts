export interface ShopifyConnectionStatus {
  connected: boolean;
  status: "connected" | "disconnected";
  is_configured: boolean;
  shop_domain: string | null;
  granted_scopes: string | null;
  auto_sync_enabled: boolean;
  connected_at: string | null;
  disconnected_at: string | null;
  last_synced_at: string | null;
  last_error: string | null;
}

export interface ShopifyOrderMapping {
  id: number;
  merchant_id: number;
  shopify_connection_id: number;
  shopify_order_id: string;
  shopify_order_number: string | null;
  shipment_id: number | null;
  tracking_number: string | null;
  shipment_status: string | null;
  sync_status: "synced" | "skipped" | "failed" | "cancelled";
  payment_type: "cod" | "prepaid" | null;
  error_message: string | null;
  last_webhook_topic: string | null;
  synced_at: string | null;
  created_at: string;
}

export interface ShopifyMappingsResponse {
  mappings: ShopifyOrderMapping[];
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}
