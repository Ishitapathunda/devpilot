import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import * as authApi from "../../api/auth";
import { setToken, clearToken, getToken } from "../../api/client";
import type { User } from "../../types";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  // isLoading covers the "checking for an existing token on page load" phase —
  // without it, a logged-out flash would appear before the /me check resolves.
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setIsLoading(false);
      return;
    }

    authApi
      .fetchMe()
      .then(({ user }) => setUser(user))
      .catch(() => clearToken()) // stale/expired token — silently drop it
      .finally(() => setIsLoading(false));
  }, []);

  async function login(email: string, password: string) {
    const { user, token } = await authApi.login(email, password);
    setToken(token);
    setUser(user);
  }

  async function register(email: string, password: string) {
    const { user, token } = await authApi.register(email, password);
    setToken(token);
    setUser(user);
  }

  function logout() {
    // Stateless JWT: "logout" is just discarding the client-side token.
    // See backend/src/api/auth.routes.ts for why.
    clearToken();
    setUser(null);
  }

  return (
    <AuthContext.Provider value={{ user, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
