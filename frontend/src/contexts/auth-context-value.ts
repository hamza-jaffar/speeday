import { createContext } from "react";
import type { LoginFormValues, RegisterFormValues } from "@/schemas/auth.schema";
import type { AuthMerchant, AuthSession, AuthUser } from "@/types/auth";

export interface AuthContextValue {
  user: AuthUser | null;
  merchant: AuthMerchant | null;
  isActive: boolean;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (payload: LoginFormValues) => Promise<AuthSession>;
  register: (payload: RegisterFormValues) => Promise<AuthSession | null>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<AuthSession | null>;
}

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
);
