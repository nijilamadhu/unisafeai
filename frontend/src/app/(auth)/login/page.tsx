"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { AuthShowcasePanel } from "@/components/auth/AuthShowcasePanel";
import { useAuth } from "@/components/providers/AuthProvider";
import { api } from "@/lib/api";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";

const COUNTRY_CODES = [
  { code: "+91", label: "IN" },
  { code: "+1", label: "US" },
  { code: "+44", label: "UK" },
  { code: "+971", label: "AE" },
  { code: "+65", label: "SG" },
  { code: "+61", label: "AU" },
  { code: "+49", label: "DE" },
  { code: "+33", label: "FR" },
];

export default function LoginPage() {
  const router = useRouter();
  const { setServerSession } = useAuth();

  const [method, setMethod] = useState<"email" | "phone">("email");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const normalizedPhoneDigits = phoneNumber.replace(/\D/g, "");
  const fullPhone = `${countryCode}${normalizedPhoneDigits}`;

  const validate = (): boolean => {
    setError(null);
    if (method === "email") {
      if (!email.trim()) {
        setError("Please enter your email address.");
        return false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError("Please enter a valid email address.");
        return false;
      }
    } else {
      if (!normalizedPhoneDigits) {
        setError("Please enter your phone number.");
        return false;
      }
      if (normalizedPhoneDigits.length < 7 || normalizedPhoneDigits.length > 15) {
        setError("Phone number should be between 7 and 15 digits.");
        return false;
      }
    }
    if (!password) {
      setError("Please enter your password.");
      return false;
    }
    return true;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setError(null);
    try {
      if (isSupabaseConfigured && supabase) {
        const credentials =
          method === "email"
            ? { email: email.trim(), password }
            : { phone: fullPhone, password };
        const { error: authErr } = await supabase.auth.signInWithPassword(credentials);
        if (authErr) throw authErr;
        toast.success(
          method === "email" ? "Signed in with email." : "Signed in with phone number."
        );
        router.push("/dashboard");
        return;
      }

      const resp = await api.login(
        method === "email"
          ? { email: email.trim(), password }
          : { phone: fullPhone, password }
      );
      setServerSession(resp, method, rememberMe);
      toast.success(
        `Welcome back, ${resp.user.display_name || resp.user.email || resp.user.phone}!`
      );
      router.push("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid email/phone or password.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGuestLogin = async () => {
    setGuestLoading(true);
    setError(null);
    try {
      if (isSupabaseConfigured && supabase) {
        const { error: anonErr } = await supabase.auth.signInAnonymously();
        if (!anonErr) {
          toast.success("Welcome! Exploring as Guest.");
          router.push("/dashboard");
          return;
        }
      }

      const resp = await api.guestLogin();
      setServerSession(resp, "guest", true);
      toast.success("Welcome! Continuing as Guest.");
      router.push("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not start guest session.";
      setError(msg);
      toast.error(msg);
    } finally {
      setGuestLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    if (method === "email" && isSupabaseConfigured && supabase) {
      if (!email.trim()) {
        setError("Enter your email address first to receive a reset link.");
        return;
      }
      try {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim());
        if (resetErr) throw resetErr;
        toast.success("Password reset link sent to your email.");
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not send reset link.");
      }
      return;
    }
    toast.info("Password resets are sent via Supabase Auth when email recovery is configured.");
  };

  return (
    <div className="relative mx-auto max-w-5xl py-4 sm:py-8 animate-fade-in-up">
      {/* Ambient card halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-4 -z-10 rounded-[2.5rem] bg-gradient-to-tr from-emerald-400/15 via-transparent to-teal-400/15 blur-3xl"
      />

      <div className="grid overflow-hidden rounded-[2rem] border border-surface-border/90 bg-white/95 shadow-elevated backdrop-blur-xl md:grid-cols-12 dark:border-obsidian-700/80 dark:bg-obsidian-900/95">
        <AuthShowcasePanel
          badge="Fast Sign In"
          title="Welcome back to traceable food clarity"
          subtitle="Sign in instantly with your email or phone number and password—no OTP needed after your one-time signup verification."
          highlights={[
            "One-time OTP only during account creation",
            "Log in anytime with Email or Phone + Password",
            "Salted scrypt hashing & private scan storage",
          ]}
          footerText="Encrypted session tokens with instant sign-out revocation."
        />

        {/* Right Form Panel */}
        <div className="flex flex-col justify-center bg-dot-pattern p-6 sm:p-10 md:col-span-7">
          <div className="mx-auto w-full max-w-md rounded-2xl border border-surface-border/70 bg-white/90 p-6 shadow-card backdrop-blur-md sm:p-7 dark:border-obsidian-700/70 dark:bg-obsidian-950/75">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[1.75rem]">
                  Sign in
                </h1>
                <p className="mt-1 text-sm text-slate-600">
                  Use your email or phone number &amp; password.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                {isSupabaseConfigured ? "Supabase" : "Secured"}
              </span>
            </div>

            {/* Modern Segmented Pill Switcher */}
            <div
              role="tablist"
              aria-label="Sign in method"
              className="mt-6 grid grid-cols-2 gap-1 rounded-2xl border border-surface-border bg-sage-50/90 p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={method === "email"}
                onClick={() => {
                  setMethod("email");
                  setError(null);
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all duration-200 sm:text-sm ${
                  method === "email"
                    ? "bg-white text-forest-950 shadow-sm ring-1 ring-surface-border/80 dark:bg-emerald-600 dark:text-white dark:ring-transparent"
                    : "text-slate-600 hover:text-forest-900"
                }`}
              >
                <Mail className="h-4 w-4" aria-hidden="true" />
                Email
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={method === "phone"}
                onClick={() => {
                  setMethod("phone");
                  setError(null);
                }}
                className={`inline-flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-bold transition-all duration-200 sm:text-sm ${
                  method === "phone"
                    ? "bg-white text-forest-950 shadow-sm ring-1 ring-surface-border/80 dark:bg-emerald-600 dark:text-white dark:ring-transparent"
                    : "text-slate-600 hover:text-forest-900"
                }`}
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                Phone
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900"
              >
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
              {method === "email" ? (
                <div>
                  <label
                    htmlFor="login-email"
                    className="mb-1.5 block text-xs font-bold text-slate-700"
                  >
                    Email address
                  </label>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="login-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="input-field py-3 pl-10"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="login-phone"
                    className="mb-1.5 block text-xs font-bold text-slate-700"
                  >
                    Phone number
                  </label>
                  <div className="flex gap-2">
                    <select
                      aria-label="Country code"
                      value={countryCode}
                      onChange={(e) => setCountryCode(e.target.value)}
                      className="input-field w-[100px] shrink-0 px-2.5 py-3 font-mono text-xs font-bold"
                    >
                      {COUNTRY_CODES.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.label} {c.code}
                        </option>
                      ))}
                    </select>
                    <div className="relative flex-1">
                      <Phone
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="login-phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel-national"
                        value={phoneNumber}
                        onChange={(e) => setPhoneNumber(e.target.value.replace(/[^\d\s-]/g, ""))}
                        placeholder="98765 43210"
                        className="input-field py-3 pl-10 font-mono"
                      />
                    </div>
                  </div>
                  {normalizedPhoneDigits.length > 0 && (
                    <p className="mt-1.5 font-mono text-[11px] text-slate-500">
                      Signing in as{" "}
                      <span className="font-bold text-forest-700">{fullPhone}</span>
                    </p>
                  )}
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="login-password" className="text-xs font-bold text-slate-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={handleForgotPassword}
                    className="text-[11px] font-semibold text-forest-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="login-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="input-field py-3 pl-10 pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 transition hover:bg-sage-100 hover:text-slate-700"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="h-4 w-4 rounded accent-forest-800"
                />
                Keep me signed in on this device
              </label>

              <button
                type="submit"
                disabled={loading || guestLoading}
                className="btn-primary w-full py-3.5 text-sm shadow-glow-forest"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in with {method === "email" ? "Email" : "Phone"}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </form>

            {/* Divider */}
            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center" aria-hidden="true">
                <div className="w-full border-t border-surface-border" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-white px-3 text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400 dark:bg-obsidian-950">
                  or continue instantly
                </span>
              </div>
            </div>

            {/* Elevated Guest Button */}
            <button
              type="button"
              onClick={handleGuestLogin}
              disabled={loading || guestLoading}
              className="group flex w-full items-center justify-between gap-3 rounded-xl border border-dashed border-forest-300 bg-forest-50/50 px-4 py-3 text-left transition-all hover:border-forest-500 hover:bg-forest-50 hover:shadow-sm disabled:opacity-50 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:hover:bg-emerald-500/20"
            >
              <span className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-forest-700 shadow-sm ring-1 ring-surface-border dark:bg-obsidian-900 dark:text-emerald-300">
                  {guestLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <UserRound className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <span>
                  <span className="block text-xs font-extrabold text-forest-950">
                    Continue as Guest
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    No account or password required
                  </span>
                </span>
              </span>
              <ArrowRight
                className="h-4 w-4 text-forest-700 transition-transform group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </button>

            <p className="mt-6 text-center text-xs text-slate-600">
              New here?{" "}
              <Link href="/register" className="font-bold text-forest-700 hover:underline">
                Create account with OTP
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
