import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  LoadSheet,
  LoadSheetDetailResponse,
  LoadSheetListResponse,
  LoadSheetUnassignedResponse,
} from "@/types/load-sheet";

export const loadSheetService = {
  async list(
    params: {
      page?: number;
      per_page?: number;
      status?: string;
      date_from?: string;
      date_to?: string;
      search?: string;
    } = {},
  ): Promise<LoadSheetListResponse> {
    const { data } = await apiClient.get<ApiResponse<LoadSheetListResponse>>(
      "/load-sheets",
      { params },
    );
    return data.data;
  },

  async listUnassigned(
    params: { city?: string; search?: string } = {},
  ): Promise<LoadSheetUnassignedResponse> {
    const { data } = await apiClient.get<
      ApiResponse<LoadSheetUnassignedResponse>
    >("/load-sheets/unassigned", { params });
    return data.data;
  },

  async getByNumber(number: string): Promise<LoadSheetDetailResponse> {
    const { data } = await apiClient.get<ApiResponse<LoadSheetDetailResponse>>(
      "/load-sheets/show",
      { params: { number } },
    );
    return data.data;
  },

  async getById(id: number): Promise<LoadSheetDetailResponse> {
    const { data } = await apiClient.get<ApiResponse<LoadSheetDetailResponse>>(
      "/load-sheets/show",
      { params: { id } },
    );
    return data.data;
  },

  async create(payload: {
    shipment_ids: number[];
    rider_name?: string;
    vehicle_number?: string;
    notes?: string;
  }): Promise<LoadSheetDetailResponse> {
    const { data } = await apiClient.post<ApiResponse<LoadSheetDetailResponse>>(
      "/load-sheets",
      payload,
    );
    return data.data;
  },

  async cancel(id: number): Promise<LoadSheet> {
    const { data } = await apiClient.post<
      ApiResponse<{ load_sheet: LoadSheet }>
    >("/load-sheets/cancel", { id });
    return data.data.load_sheet;
  },
};
