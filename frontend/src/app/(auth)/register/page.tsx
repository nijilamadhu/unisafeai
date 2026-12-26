"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { AuthShowcasePanel } from "@/components/auth/AuthShowcasePanel";
import { useAuth } from "@/components/providers/AuthProvider";
import { OtpInput } from "@/components/ui/OtpInput";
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

function getPasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: "", color: "" };
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: 1, label: "Weak", color: "bg-rose-500" };
  if (score === 2) return { score: 2, label: "Fair", color: "bg-amber-500" };
  if (score === 3) return { score: 3, label: "Good", color: "bg-sky-500" };
  return { score: 4, label: "Strong", color: "bg-emerald-500" };
}

export default function RegisterPage() {
  const router = useRouter();
  const { setServerSession } = useAuth();

  const [step, setStep] = useState<1 | 2>(1);
  const [displayName, setDisplayName] = useState("");
  const [method, setMethod] = useState<"email" | "phone" | "both">("email");
  const [email, setEmail] = useState("");
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // One-time OTP verification state (step 2)
  const [otpCode, setOtpCode] = useState("");
  const [maskedDest, setMaskedDest] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<string>("dev_preview");
  const [devPreviewCode, setDevPreviewCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);

  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const digits = phoneNumber.replace(/\D/g, "");
  const fullPhone = `${countryCode}${digits}`;
  const strength = getPasswordStrength(password);

  const showEmailField = method === "email" || method === "both";
  const showPhoneField = method === "phone" || method === "both";
  const verifyPrimaryChannel: "email" | "phone" = method === "phone" ? "phone" : "email";

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const validateDetails = (): boolean => {
    setError(null);
    if (showEmailField) {
      if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        setError("Enter a valid email address.");
        return false;
      }
    }
    if (showPhoneField) {
      if (digits.length < 7 || digits.length > 15) {
        setError("Enter a valid phone number (7–15 digits).");
        return false;
      }
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return false;
    }
    return true;
  };

  const handleSendSignupOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!validateDetails()) return;

    setLoading(true);
    setError(null);
    try {
      // If external Supabase Auth is enabled, use Supabase signup directly
      if (isSupabaseConfigured && supabase) {
        const creds =
          method === "phone"
            ? { phone: fullPhone, password }
            : { email: email.trim(), password };
        const { error: authErr } = await supabase.auth.signUp(creds);
        if (authErr) throw authErr;
        toast.success("Account created! Check your email/SMS for the one-time verification.");
        router.push("/login");
        return;
      }

      const resp = await api.sendOtp(
        verifyPrimaryChannel === "email"
          ? { email: email.trim(), purpose: "register" }
          : { phone: fullPhone, purpose: "register" }
      );
      setStep(2);
      setOtpCode("");
      setMaskedDest(resp.destination_masked);
      setDeliveryMode(resp.delivery_mode);
      setDevPreviewCode(resp.dev_preview_code ?? null);
      setCooldown(resp.resend_after_seconds);
      toast.success(resp.message);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not send verification OTP.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyAndCreate = async (codeOverride?: string) => {
    const code = (codeOverride ?? otpCode).replace(/\D/g, "");
    if (code.length !== 6) {
      setError("Enter the complete 6-digit verification code.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const resp = await api.verifyOtp({
        email: verifyPrimaryChannel === "email" ? email.trim() : undefined,
        phone: verifyPrimaryChannel === "phone" ? fullPhone : undefined,
        secondary_phone: method === "both" ? fullPhone : undefined,
        code,
        purpose: "register",
        display_name: displayName.trim() || undefined,
        password,
      });
      if (resp.access_token) {
        setServerSession(
          {
            access_token: resp.access_token,
            token_type: resp.token_type,
            expires_at: resp.expires_at || new Date().toISOString(),
            user: resp.user,
          },
          verifyPrimaryChannel,
          true
        );
      }
      toast.success("Verified! Your account is ready—no OTP needed next time you sign in.");
      router.push("/dashboard");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "OTP verification failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleGuest = async () => {
    setGuestLoading(true);
    try {
      const resp = await api.guestLogin();
      setServerSession(resp, "guest", true);
      toast.success("Continuing as Guest.");
      router.push("/dashboard");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not start guest session.");
    } finally {
      setGuestLoading(false);
    }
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
          badge="One-Time Verification"
          title="Verify once. Sign in effortlessly forever."
          subtitle="Complete a quick 6-digit OTP verification once while creating your account. Every future login uses just your password."
          highlights={[
            "Register with Email, Phone Number, or Both",
            "Single-use hashed 6-digit OTP (10-min expiry)",
            "After signup, log in anytime with just Password",
          ]}
          footerText="Optional SMTP email & Twilio SMS delivery built in."
        />

        {/* Right Form Panel */}
        <div className="flex flex-col justify-center bg-dot-pattern p-6 sm:p-10 md:col-span-7">
          <div className="mx-auto w-full max-w-md rounded-2xl border border-surface-border/70 bg-white/90 p-6 shadow-card backdrop-blur-md sm:p-7 dark:border-obsidian-700/70 dark:bg-obsidian-950/75">
            {/* Compact 2-Step Progress Stepper */}
            <div className="mb-5 flex items-center gap-2">
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition ${
                    step > 1
                      ? "bg-emerald-600 text-white"
                      : "bg-forest-900 text-white dark:bg-emerald-500"
                  }`}
                >
                  {step > 1 ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : "1"}
                </span>
                <span className="text-xs font-bold text-slate-900">Account Details</span>
              </div>
              <span
                className={`h-0.5 flex-1 rounded-full transition-colors ${
                  step === 2 ? "bg-emerald-500" : "bg-sage-200 dark:bg-obsidian-700"
                }`}
              />
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition ${
                    step === 2
                      ? "bg-forest-900 text-white dark:bg-emerald-500"
                      : "bg-sage-100 text-slate-500 dark:bg-obsidian-800"
                  }`}
                >
                  2
                </span>
                <span
                  className={`text-xs font-bold ${
                    step === 2 ? "text-slate-900" : "text-slate-400"
                  }`}
                >
                  Verify OTP
                </span>
              </div>
            </div>

            {step === 1 ? (
              <>
                <div>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                    Create account
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    Verify your email or phone once to activate your account.
                  </p>
                </div>

                {/* Method Segmented Tabs */}
                <div
                  role="tablist"
                  aria-label="Registration method"
                  className="mt-5 grid grid-cols-3 gap-1 rounded-2xl border border-surface-border bg-sage-50/90 p-1"
                >
                  {(
                    [
                      { key: "email" as const, label: "Email" },
                      { key: "phone" as const, label: "Phone" },
                      { key: "both" as const, label: "Both" },
                    ]
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      role="tab"
                      aria-selected={method === opt.key}
                      onClick={() => {
                        setMethod(opt.key);
                        setError(null);
                      }}
                      className={`inline-flex items-center justify-center rounded-xl py-2 text-xs font-bold transition-all sm:text-sm ${
                        method === opt.key
                          ? "bg-white text-forest-950 shadow-sm ring-1 ring-surface-border/80 dark:bg-emerald-600 dark:text-white dark:ring-transparent"
                          : "text-slate-600 hover:text-forest-900"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {error && (
                  <div
                    role="alert"
                    className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900"
                  >
                    {error}
                  </div>
                )}

                <form onSubmit={handleSendSignupOtp} className="mt-4 space-y-3.5" noValidate>
                  <div>
                    <label
                      htmlFor="reg-name"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      Display name <span className="font-normal text-slate-400">(optional)</span>
                    </label>
                    <input
                      id="reg-name"
                      type="text"
                      autoComplete="name"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="e.g., Ananya"
                      className="input-field py-2.5"
                    />
                  </div>

                  {showEmailField && (
                    <div>
                      <label
                        htmlFor="reg-email"
                        className="mb-1 block text-xs font-bold text-slate-700"
                      >
                        Email address
                        {method === "both" && (
                          <span className="ml-1.5 text-[10px] font-semibold text-forest-700">
                            (OTP sent here)
                          </span>
                        )}
                      </label>
                      <div className="relative">
                        <Mail
                          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                          aria-hidden="true"
                        />
                        <input
                          id="reg-email"
                          type="email"
                          autoComplete="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="you@example.com"
                          className="input-field py-2.5 pl-10"
                        />
                      </div>
                    </div>
                  )}

                  {showPhoneField && (
                    <div>
                      <label
                        htmlFor="reg-phone"
                        className="mb-1 block text-xs font-bold text-slate-700"
                      >
                        Phone number
                        {method === "phone" && (
                          <span className="ml-1.5 text-[10px] font-semibold text-forest-700">
                            (OTP sent here)
                          </span>
                        )}
                      </label>
                      <div className="flex gap-2">
                        <select
                          aria-label="Country code"
                          value={countryCode}
                          onChange={(e) => setCountryCode(e.target.value)}
                          className="input-field w-[96px] shrink-0 px-2.5 py-2.5 font-mono text-xs font-bold"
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
                            id="reg-phone"
                            type="tel"
                            inputMode="tel"
                            value={phoneNumber}
                            onChange={(e) => setPhoneNumber(e.target.value.replace(/[^\d\s-]/g, ""))}
                            placeholder="98765 43210"
                            className="input-field py-2.5 pl-10 font-mono"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="reg-password"
                      className="mb-1 block text-xs font-bold text-slate-700"
                    >
                      Password <span className="font-normal text-slate-400">(min 8 chars)</span>
                    </label>
                    <div className="relative">
                      <Lock
                        className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="reg-password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create a strong password"
                        className="input-field py-2.5 pl-10 pr-10"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:bg-sage-100 hover:text-slate-700"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>
                    </div>
                    {password.length > 0 && (
                      <div className="mt-2 space-y-1">
                        <div className="grid grid-cols-4 gap-1">
                          {[1, 2, 3, 4].map((s) => (
                            <span
                              key={s}
                              className={`h-1.5 rounded-full transition-all ${
                                s <= strength.score ? strength.color : "bg-sage-200/80"
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-[11px] font-semibold text-slate-500">
                          Strength: <span className="text-slate-800">{strength.label}</span>
                        </p>
                      </div>
                    )}
                  </div>

                  <button
                    type="submit"
                    disabled={loading || guestLoading}
                    className="btn-primary w-full py-3.5 text-sm shadow-glow-forest"
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        Sending OTP...
                      </>
                    ) : (
                      <>
                        <KeyRound className="h-4 w-4" aria-hidden="true" />
                        Send OTP &amp; Continue
                      </>
                    )}
                  </button>
                </form>

                <button
                  type="button"
                  onClick={handleGuest}
                  disabled={loading || guestLoading}
                  className="btn-secondary mt-3 w-full border-dashed border-forest-300 bg-forest-50/40 py-2.5 text-xs hover:bg-forest-50"
                >
                  {guestLoading ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-forest-700" aria-hidden="true" />
                  ) : (
                    <UserRound className="h-3.5 w-3.5 text-forest-700" aria-hidden="true" />
                  )}
                  Or explore directly as Guest
                </button>
              </>
            ) : (
              /* STEP 2: ONE-TIME OTP VERIFICATION */
              <div className="space-y-5">
                <div>
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-forest-100 text-forest-900">
                    <KeyRound className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900">
                    Verify your {verifyPrimaryChannel}
                  </h1>
                  <p className="mt-1 text-sm text-slate-600">
                    One-time check—enter the 6-digit code sent to{" "}
                    <strong className="font-mono text-slate-900">{maskedDest}</strong>.
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-900"
                  >
                    {error}
                  </div>
                )}

                {devPreviewCode && deliveryMode === "dev_preview" && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                    <div>
                      <span className="font-bold">Dev OTP: </span>
                      <span className="rounded bg-white px-2 py-0.5 font-mono text-sm font-extrabold tracking-widest text-amber-900 ring-1 ring-amber-200">
                        {devPreviewCode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setOtpCode(devPreviewCode);
                        handleVerifyAndCreate(devPreviewCode);
                      }}
                      className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-amber-700"
                    >
                      Autofill &amp; Create
                    </button>
                  </div>
                )}

                <OtpInput
                  value={otpCode}
                  onChange={setOtpCode}
                  onComplete={(code) => handleVerifyAndCreate(code)}
                  disabled={loading}
                />

                <button
                  type="button"
                  onClick={() => handleVerifyAndCreate()}
                  disabled={loading || otpCode.length !== 6}
                  className="btn-primary w-full py-3.5 text-sm shadow-glow-forest"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      Verify &amp; Create Account
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </>
                  )}
                </button>

                <div className="flex items-center justify-between text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setStep(1);
                      setOtpCode("");
                      setError(null);
                    }}
                    className="inline-flex items-center gap-1 font-semibold text-slate-600 hover:text-forest-900"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Edit details
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSendSignupOtp()}
                    disabled={cooldown > 0 || loading}
                    className="inline-flex items-center gap-1 font-semibold text-forest-700 hover:underline disabled:cursor-not-allowed disabled:text-slate-400"
                  >
                    <RefreshCw className="h-3 w-3" aria-hidden="true" />
                    {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend OTP"}
                  </button>
                </div>
              </div>
            )}

            <p className="mt-6 text-center text-xs text-slate-600">
              Already have an account?{" "}
              <Link href="/login" className="font-bold text-forest-700 hover:underline">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
