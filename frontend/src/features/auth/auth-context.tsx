'use client';

import { useRouter } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, tokenStore, type ApiUser } from '@/lib/api';

interface AuthState {
  user: ApiUser | null;
  /** true trong lúc đang thử gia hạn phiên khi mới tải trang */
  loading: boolean;
  login: (email: string, password: string) => Promise<ApiUser>;
  register: (input: {
    email: string;
    password: string;
    fullName: string;
  }) => Promise<ApiUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  hasRole: (role: ApiUser['roles'][number]) => boolean;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ApiUser | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // Khi tải trang, access token trong bộ nhớ đã mất. Thử gia hạn bằng cookie
  // httpOnly để người dùng không phải đăng nhập lại sau mỗi lần làm mới trang.
  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const result = await api.refresh();
        if (cancelled) return;
        tokenStore.set(result.accessToken);
        setUser(result.user);
      } catch {
        if (!cancelled) {
          tokenStore.set(null);
          setUser(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.login({ email, password });
    tokenStore.set(result.accessToken);
    setUser(result.user);
    return result.user;
  }, []);

  const register = useCallback(
    async (input: { email: string; password: string; fullName: string }) => {
      const result = await api.register(input);
      tokenStore.set(result.accessToken);
      setUser(result.user);
      return result.user;
    },
    [],
  );

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      tokenStore.set(null);
      setUser(null);
      router.push('/');
    }
  }, [router]);

  const refreshUser = useCallback(async () => {
    try {
      setUser(await api.me());
    } catch {
      /* giữ nguyên trạng thái hiện tại */
    }
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      loading,
      login,
      register,
      logout,
      refreshUser,
      hasRole: (role) => user?.roles.includes(role) ?? false,
    }),
    [user, loading, login, register, logout, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth phải được dùng bên trong AuthProvider');
  }
  return ctx;
}
