import axios from "axios";
import type { ApiResponse } from "@/types/auth";
import type { PublicTrackingResponse } from "@/types/public-tracking";

const publicClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? "/speeday/backend",
  withCredentials: false,
  headers: { Accept: "application/json" },
});

export const publicTrackingService = {
  async byCn(cn: string): Promise<PublicTrackingResponse> {
    const { data } = await publicClient.get<
      ApiResponse<PublicTrackingResponse>
    >("/track", { params: { cn } });
    return data.data;
  },

  async search(q: string, city?: string): Promise<PublicTrackingResponse> {
    const { data } = await publicClient.get<
      ApiResponse<PublicTrackingResponse>
    >("/track", { params: { q, ...(city ? { city } : {}) } });
    return data.data;
  },
};
