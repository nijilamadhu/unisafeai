"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api } from "@/lib/api";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import type { AuthTokenResponse, AuthUser } from "@/types";

export type AuthMethod = "email" | "phone" | "guest";

export interface AuthSession {
  userId: string;
  identifier: string;
  displayLabel: string;
  authMethod: AuthMethod;
  mode: "guest" | "verified" | "supabase";
  email?: string | null;
  phone?: string | null;
  displayName?: string | null;
  emailVerified?: boolean;
  phoneVerified?: boolean;
  accessToken?: string;
  signedInAt: string;
}

export const AUTH_STORAGE_KEY = "label-reader-auth-session";

export function formatDisplayLabel(
  identifier: string,
  method: AuthMethod,
  displayName?: string | null
): string {
  if (method === "guest") return "Guest";
  if (displayName && displayName.trim()) {
    const clean = displayName.trim();
    return clean.length > 14 ? `${clean.slice(0, 12)}…` : clean;
  }
  if (method === "email") {
    const parts = identifier.split("@");
    if (parts[0]) {
      return parts[0].length > 14 ? `${parts[0].slice(0, 12)}…` : parts[0];
    }
    return identifier;
  }
  const clean = identifier.replace(/\s+/g, "");
  if (clean.length > 6) {
    return `${clean.slice(0, 3)} ••••${clean.slice(-4)}`;
  }
  return clean;
}

interface AuthContextValue {
  session: AuthSession | null;
  ready: boolean;
  setServerSession: (
    resp: AuthTokenResponse,
    preferredMethod: AuthMethod,
    remember?: boolean
  ) => AuthSession;
  updateSessionUser: (user: AuthUser) => void;
  refreshSupabaseSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  ready: false,
  setServerSession: () => ({
    userId: "",
    identifier: "guest",
    displayLabel: "Guest",
    authMethod: "guest",
    mode: "guest",
    signedInAt: new Date().toISOString(),
  }),
  updateSessionUser: () => {},
  refreshSupabaseSession: async () => {},
  signOut: async () => {},
});

function readStoredSession(): AuthSession | null {
  try {
    const raw =
      localStorage.getItem(AUTH_STORAGE_KEY) || sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (parsed && parsed.userId && parsed.authMethod) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function persistSession(next: AuthSession, remember: boolean) {
  try {
    localStorage.removeItem(AUTH_STORAGE_KEY);
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    const store = remember ? localStorage : sessionStorage;
    store.setItem(AUTH_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [ready, setReady] = useState(false);

  const refreshSupabaseSession = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (user) {
      const isAnon = Boolean(user.is_anonymous);
      const authMethod: AuthMethod = isAnon
        ? "guest"
        : user.phone
        ? "phone"
        : "email";
      const identifier = isAnon ? "guest" : user.phone || user.email || user.id;
      setSession({
        userId: user.id,
        identifier,
        displayLabel: formatDisplayLabel(identifier, authMethod),
        authMethod,
        mode: isAnon ? "guest" : "supabase",
        email: user.email,
        phone: user.phone,
        signedInAt: new Date().toISOString(),
      });
    } else {
      setSession(readStoredSession());
    }
  }, []);

  useEffect(() => {
    const bootstrap = async () => {
      const stored = readStoredSession();
      if (stored?.accessToken) {
        setSession(stored);
        // Validate token against backend silently
        try {
          const me = await api.getMe();
          const identifier =
            stored.authMethod === "phone"
              ? me.phone || me.email || stored.identifier
              : me.email || me.phone || stored.identifier;
          const refreshed: AuthSession = {
            ...stored,
            userId: me.id,
            email: me.email,
            phone: me.phone,
            displayName: me.display_name,
            emailVerified: Boolean(me.email_verified),
            phoneVerified: Boolean(me.phone_verified),
            identifier,
            displayLabel: formatDisplayLabel(identifier, stored.authMethod, me.display_name),
            mode: me.is_guest ? "guest" : "verified",
          };
          setSession(refreshed);
          const inLocal = Boolean(localStorage.getItem(AUTH_STORAGE_KEY));
          persistSession(refreshed, inLocal);
        } catch {
          // Token expired or revoked server-side
          localStorage.removeItem(AUTH_STORAGE_KEY);
          sessionStorage.removeItem(AUTH_STORAGE_KEY);
          setSession(null);
        } finally {
          setReady(true);
        }
        return;
      }

      if (isSupabaseConfigured && supabase) {
        await refreshSupabaseSession();
        setReady(true);
        return;
      }

      setSession(stored);
      setReady(true);
    };

    bootstrap();
  }, [refreshSupabaseSession]);

  const setServerSession = useCallback(
    (
      resp: AuthTokenResponse,
      preferredMethod: AuthMethod,
      remember = true
    ): AuthSession => {
      const { user, access_token } = resp;
      const method: AuthMethod = user.is_guest ? "guest" : preferredMethod;
      const identifier = user.is_guest
        ? "guest"
        : method === "phone"
        ? user.phone || user.email || user.id
        : user.email || user.phone || user.id;

      const next: AuthSession = {
        userId: user.id,
        identifier,
        displayLabel: formatDisplayLabel(identifier, method, user.display_name),
        authMethod: method,
        mode: user.is_guest ? "guest" : "verified",
        email: user.email,
        phone: user.phone,
        displayName: user.display_name,
        emailVerified: Boolean(user.email_verified),
        phoneVerified: Boolean(user.phone_verified),
        accessToken: access_token,
        signedInAt: new Date().toISOString(),
      };
      setSession(next);
      persistSession(next, remember);
      return next;
    },
    []
  );

  const updateSessionUser = useCallback((user: AuthUser) => {
    setSession((prev) => {
      if (!prev) return prev;
      const identifier =
        prev.authMethod === "phone"
          ? user.phone || user.email || prev.identifier
          : user.email || user.phone || prev.identifier;
      const updated: AuthSession = {
        ...prev,
        email: user.email,
        phone: user.phone,
        displayName: user.display_name,
        emailVerified: Boolean(user.email_verified),
        phoneVerified: Boolean(user.phone_verified),
        identifier,
        displayLabel: formatDisplayLabel(identifier, prev.authMethod, user.display_name),
      };
      const inLocal = Boolean(localStorage.getItem(AUTH_STORAGE_KEY));
      persistSession(updated, inLocal);
      return updated;
    });
  }, []);

  const signOut = useCallback(async () => {
    const stored = readStoredSession();
    if (stored?.accessToken) {
      try {
        await api.logout();
      } catch {
        // ignore network error on logout
      }
    }
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch {
        // ignore signOut errors
      }
    }
    try {
      localStorage.removeItem(AUTH_STORAGE_KEY);
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    setSession(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        ready,
        setServerSession,
        updateSessionUser,
        refreshSupabaseSession,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
