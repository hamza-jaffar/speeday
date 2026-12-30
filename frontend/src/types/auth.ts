export interface AuthUser {
  id: number;
  name: string;
  email: string;
  status?: string;
}

export interface AuthMerchant {
  id: number;
  business_name: string;
  merchant_code: string;
  status?: string;
}

export interface AuthSession {
  user: AuthUser;
  merchant: AuthMerchant;
  is_active: boolean;
}

export type ValidationErrors<TField extends string = string> = Partial<
  Record<TField, string[]>
>;

export interface ApiResponse<TData = unknown, TField extends string = string> {
  success: boolean;
  message: string;
  data: TData;
  errors?: ValidationErrors<TField> | null;
}

export interface LoginResponseData {
  user: {
    id: number;
    name: string;
    email: string;
  };
  merchant: {
    id: number;
    name: string;
    code: string;
  };
}

export interface RegisterResponseData {
  merchantId: number;
  merchant_code: string;
  userId: number;
  business_email: string;
  business_name: string;
  owner_email: string;
  owner_name: string;
  status: string;
}

export interface MeResponseData {
  user: AuthUser;
  merchant: AuthMerchant;
  is_active: boolean;
}
