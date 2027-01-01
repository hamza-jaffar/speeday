import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  ShipperAdvice,
  ShipperAdviceListResponse,
  ShipperAdviceRespondPayload,
} from "@/types/shipper-advice";

export const shipperAdviceService = {
  async list(
    params: {
      page?: number;
      per_page?: number;
      tab?: "pending" | "history";
      action_taken?: string;
      overdue_only?: boolean;
      search?: string;
    } = {},
  ): Promise<ShipperAdviceListResponse> {
    const { data } = await apiClient.get<
      ApiResponse<ShipperAdviceListResponse>
    >("/shipments/advice", { params });
    return data.data;
  },

  async getById(id: number): Promise<ShipperAdvice> {
    const { data } = await apiClient.get<
      ApiResponse<{ advice: ShipperAdvice }>
    >("/shipments/advice/show", { params: { id } });
    return data.data.advice;
  },

  async syncFailedShipments(): Promise<{ synced_count: number }> {
    const { data } = await apiClient.post<
      ApiResponse<{ synced_count: number }>
    >("/shipments/advice/sync", {});
    return data.data;
  },

  async respond(payload: ShipperAdviceRespondPayload): Promise<ShipperAdvice> {
    const { data } = await apiClient.post<
      ApiResponse<{ advice: ShipperAdvice }>
    >("/shipments/advice/respond", payload);
    return data.data.advice;
  },
};
