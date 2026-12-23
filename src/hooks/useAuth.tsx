"use client";

import { useState, useEffect, createContext, useContext, useCallback } from "react";
import type { ReactNode } from "react";
import { syncActiveUserScope } from "~/lib/user-storage";

export interface AuthUser {
  id: string;
  email: string;
  plan: "free" | "premium";
  credits: number;
  created_at: string;
}

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  signOutLocally: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        credentials: "same-origin",
      });
      if (res.ok) {
        const data = (await res.json()) as {
          ok?: boolean;
          loggedIn?: boolean;
          user?: AuthUser;
        };
        if (data.loggedIn && data.user) {
          syncActiveUserScope(data.user.id);
          setUser(data.user);
        } else {
          syncActiveUserScope(null);
          setUser(null);
        }
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  const signOutLocally = useCallback(() => {
    syncActiveUserScope(null);
    setUser(null);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <AuthContext.Provider value={{ user, loading, refresh, signOutLocally }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
