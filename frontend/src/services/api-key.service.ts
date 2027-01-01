import { apiClient } from "@/lib/axios";
import type { ApiResponse } from "@/types/auth";
import type {
  ApiKeyRecord,
  ApiKeyScopeOption,
  ApiKeysListResponse,
  CreateApiKeyPayload,
  CreateApiKeyResponse,
  ListApiKeysParams,
} from "@/types/api-key";

export const apiKeyService = {
  async list(params: ListApiKeysParams = {}): Promise<ApiKeysListResponse> {
    const { data } = await apiClient.get<ApiResponse<ApiKeysListResponse>>(
      "/api-keys",
      { params },
    );
    return data.data;
  },

  async scopes(): Promise<ApiKeyScopeOption[]> {
    const { data } = await apiClient.get<
      ApiResponse<{ scopes: ApiKeyScopeOption[] }>
    >("/api-keys/scopes");
    return data.data.scopes;
  },

  async create(payload: CreateApiKeyPayload): Promise<CreateApiKeyResponse> {
    const { data } = await apiClient.post<ApiResponse<CreateApiKeyResponse>>(
      "/api-keys",
      payload,
    );
    return data.data;
  },

  async revoke(id: number): Promise<ApiKeyRecord> {
    const { data } = await apiClient.post<
      ApiResponse<{ api_key: ApiKeyRecord }>
    >("/api-keys/revoke", { id });
    return data.data.api_key;
  },
};
