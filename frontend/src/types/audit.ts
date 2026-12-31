export interface AuditLog {
  id: number;
  merchant_id: number | null;
  user_id: number | null;
  user_name: string | null;
  user_email: string | null;
  action: string;
  module: string;
  description: string | null;
  entity_type: string | null;
  entity_id: number | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  request_method: string | null;
  request_url: string | null;
  created_at: string;
}

export interface AuditLogListResponse {
  logs: AuditLog[];
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
  filters: {
    modules: string[];
    actions: string[];
  };
}

export interface AuditLogFilters {
  page?: number;
  per_page?: number;
  module?: string;
  action?: string;
  entity_type?: string;
  date_from?: string;
  date_to?: string;
  search?: string;
}
