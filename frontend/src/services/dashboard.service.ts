import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  DashboardOverviewResponse,
  DashboardRange,
} from "@/types/dashboard";

export const dashboardService = {
  async getOverview(
    days: DashboardRange = 30,
  ): Promise<DashboardOverviewResponse> {
    const { data } = await apiClient.get<
      ApiResponse<DashboardOverviewResponse>
    >("/dashboard", {
      params: { days },
    });
    return data.data;
  },
};
