import { supabase } from "./supabase";
import type {
  AuthTokenResponse,
  AuthUser,
  BarcodeLookupResult,
  ComparisonResponse,
  HealthResponse,
  IngredientDetail,
  OTPPurpose,
  OTPSendResponse,
  OTPVerifyResponse,
  ProductDetail,
  Scan,
  ScanListItem,
  ScanReport,
  UserPreferences,
} from "@/types";

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "");

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {};
  if (typeof window !== "undefined") {
    try {
      const raw =
        localStorage.getItem("label-reader-auth-session") ||
        sessionStorage.getItem("label-reader-auth-session");
      if (raw) {
        const parsed = JSON.parse(raw) as { accessToken?: string; userId?: string };
        if (parsed?.accessToken) {
          headers["Authorization"] = `Bearer ${parsed.accessToken}`;
          return headers;
        }
        if (parsed?.userId) {
          headers["X-Dev-User-Id"] = parsed.userId;
        }
      }
    } catch {
      // ignore invalid storage payload
    }
  }
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (token) {
      headers["Authorization"] = `Bearer ${token}`;
      return headers;
    }
  }
  return headers;
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const authHeaders = await getAuthHeaders();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...authHeaders,
      ...(init.headers || {}),
    },
    cache: "no-store",
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) {
        message = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      // keep default message
    }
    throw new Error(message);
  }

  if (res.status === 204) {
    return undefined as T;
  }
  return (await res.json()) as T;
}

export const api = {
  health: () => apiFetch<HealthResponse>("/health"),

  register: (payload: {
    email?: string;
    phone?: string;
    password: string;
    display_name?: string;
  }) =>
    apiFetch<AuthTokenResponse>("/api/v1/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  login: (payload: { email?: string; phone?: string; password: string }) =>
    apiFetch<AuthTokenResponse>("/api/v1/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  guestLogin: () =>
    apiFetch<AuthTokenResponse>("/api/v1/auth/guest", {
      method: "POST",
    }),

  getMe: () => apiFetch<AuthUser>("/api/v1/auth/me"),

  linkContact: (payload: { email?: string; phone?: string; display_name?: string }) =>
    apiFetch<AuthUser>("/api/v1/auth/me/contact", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  logout: () =>
    apiFetch<void>("/api/v1/auth/logout", {
      method: "POST",
    }),

  sendOtp: (payload: { email?: string; phone?: string; purpose: OTPPurpose }) =>
    apiFetch<OTPSendResponse>("/api/v1/auth/otp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  verifyOtp: (payload: {
    email?: string;
    phone?: string;
    secondary_email?: string;
    secondary_phone?: string;
    code: string;
    purpose: OTPPurpose;
    display_name?: string;
    password?: string;
  }) =>
    apiFetch<OTPVerifyResponse>("/api/v1/auth/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  createScan: (payload: { product_name_hint?: string; brand_hint?: string; language?: string }) =>
    apiFetch<Scan>("/api/v1/scans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  uploadImage: async (scanId: string, file: File) => {
    const form = new FormData();
    form.append("file", file);
    return apiFetch<Scan>(`/api/v1/scans/${scanId}/upload`, {
      method: "POST",
      body: form,
    });
  },

  startExtract: (scanId: string) =>
    apiFetch<{ scan_id: string; status: string; ocr_confidence: number | null; message: string }>(
      `/api/v1/scans/${scanId}/extract`,
      { method: "POST" }
    ),

  getScan: (scanId: string) => apiFetch<Scan>(`/api/v1/scans/${scanId}`),

  saveText: (
    scanId: string,
    payload: { corrected_text: string; product_name_hint?: string; brand_hint?: string }
  ) =>
    apiFetch<Scan>(`/api/v1/scans/${scanId}/text`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  analyseScan: (scanId: string) =>
    apiFetch<ScanReport>(`/api/v1/scans/${scanId}/analyse`, {
      method: "POST",
    }),

  getReport: (scanId: string) => apiFetch<ScanReport>(`/api/v1/scans/${scanId}/report`),

  deleteScan: (scanId: string) =>
    apiFetch<void>(`/api/v1/scans/${scanId}`, {
      method: "DELETE",
    }),

  getHistory: () => apiFetch<ScanListItem[]>("/api/v1/users/history"),

  getPreferences: () => apiFetch<UserPreferences>("/api/v1/users/preferences"),

  updatePreferences: (payload: {
    language: "en" | "ml";
    units: "metric";
    show_advanced_details: boolean;
  }) =>
    apiFetch<UserPreferences>("/api/v1/users/preferences", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    }),

  searchIngredients: (q: string) =>
    apiFetch<IngredientDetail[]>(`/api/v1/ingredients/search?q=${encodeURIComponent(q)}`),

  getProduct: (productId: string) => apiFetch<ProductDetail>(`/api/v1/products/${productId}`),

  lookupBarcode: (code: string) =>
    apiFetch<BarcodeLookupResult>(`/api/v1/products/barcode/${encodeURIComponent(code)}`),

  createComparison: (title: string, scanIds: string[]) =>
    apiFetch<ComparisonResponse>("/api/v1/comparisons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, scan_ids: scanIds }),
    }),
};
