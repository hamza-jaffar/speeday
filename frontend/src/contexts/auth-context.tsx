import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  AuthContext,
  type AuthContextValue,
} from "@/contexts/auth-context-value";
import type { LoginFormValues, RegisterFormValues } from "@/schemas/auth.schema";
import { authService } from "@/services/auth.service";
import type { AuthSession } from "@/types/auth";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshAuth = useCallback(async (): Promise<AuthSession | null> => {
    try {
      const currentSession = await authService.me();
      setSession(currentSession);
      return currentSession;
    } catch {
      setSession(null);
      return null;
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const hydrate = async () => {
      try {
        const currentSession = await authService.me();
        if (mounted) {
          setSession(currentSession);
        }
      } catch {
        if (mounted) {
          setSession(null);
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    void hydrate();

    return () => {
      mounted = false;
    };
  }, []);

  const login = useCallback(
    async (payload: LoginFormValues): Promise<AuthSession> => {
      const nextSession = await authService.login(payload);
      setSession(nextSession);
      return nextSession;
    },
    [],
  );

  const register = useCallback(
    async (payload: RegisterFormValues): Promise<AuthSession | null> => {
      await authService.register(payload);
      return refreshAuth();
    },
    [refreshAuth],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await authService.logout();
    } finally {
      setSession(null);
    }
  }, []);

  const value = useMemo<AuthContextValue>(() => {
    const isActive = Boolean(session?.is_active);
    const isAuthenticated = Boolean(
      session?.user && session?.merchant && isActive,
    );

    return {
      user: session?.user ?? null,
      merchant: session?.merchant ?? null,
      isActive,
      isAuthenticated,
      isLoading,
      login,
      register,
      logout,
      refreshAuth,
    };
  }, [session, isLoading, login, register, logout, refreshAuth]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
