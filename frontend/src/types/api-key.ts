export type ApiKeyStatus = "active" | "revoked" | "expired";

export interface ApiKeyScopeOption {
  key: string;
  label: string;
  description: string;
}

export interface ApiKeyRecord {
  id: number;
  name: string;
  key_prefix: string;
  masked_key: string;
  scopes: string[];
  status: ApiKeyStatus;
  last_used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ApiKeysPagination {
  page: number;
  per_page: number;
  total: number;
  total_pages: number;
}

export interface ApiKeysListResponse {
  api_keys: ApiKeyRecord[];
  available_scopes: ApiKeyScopeOption[];
  pagination: ApiKeysPagination;
}

export interface CreateApiKeyPayload {
  name: string;
  scopes: string[];
  expires_at?: string | null;
}

export interface CreateApiKeyResponse {
  api_key: ApiKeyRecord;
  secret: string;
}

export interface ListApiKeysParams {
  page?: number;
  per_page?: number;
  status?: string;
  search?: string;
}
