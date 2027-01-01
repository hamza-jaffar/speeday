import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  ShopifyConnectionStatus,
  ShopifyMappingsResponse,
} from "@/types/shopify";

export const shopifyService = {
  async getStatus(): Promise<ShopifyConnectionStatus> {
    const { data } = await apiClient.get<ApiResponse<ShopifyConnectionStatus>>(
      "/integrations/shopify",
    );
    return data.data;
  },

  async initiateConnect(shopDomain: string): Promise<string> {
    const { data } = await apiClient.post<
      ApiResponse<{ authorization_url: string }>
    >("/integrations/shopify/connect", { shop_domain: shopDomain });
    return data.data.authorization_url;
  },

  async toggleAutoSync(enabled: boolean): Promise<ShopifyConnectionStatus> {
    const { data } = await apiClient.post<ApiResponse<ShopifyConnectionStatus>>(
      "/integrations/shopify/auto-sync",
      { enabled },
    );
    return data.data;
  },

  async disconnect(): Promise<ShopifyConnectionStatus> {
    const { data } = await apiClient.post<ApiResponse<ShopifyConnectionStatus>>(
      "/integrations/shopify/disconnect",
      {},
    );
    return data.data;
  },

  async listOrders(
    params: { page?: number; per_page?: number } = {},
  ): Promise<ShopifyMappingsResponse> {
    const { data } = await apiClient.get<ApiResponse<ShopifyMappingsResponse>>(
      "/integrations/shopify/orders",
      { params },
    );
    return data.data;
  },
};
