import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  AuditLog,
  AuditLogFilters,
  AuditLogListResponse,
} from "@/types/audit";

export const auditService = {
  async list(filters: AuditLogFilters = {}): Promise<AuditLogListResponse> {
    const { data } = await apiClient.get<ApiResponse<AuditLogListResponse>>(
      "/audit-logs",
      { params: filters },
    );
    return data.data;
  },

  async getById(id: number): Promise<AuditLog> {
    const { data } = await apiClient.get<ApiResponse<{ log: AuditLog }>>(
      "/audit-logs/show",
      { params: { id } },
    );
    return data.data.log;
  },
};
