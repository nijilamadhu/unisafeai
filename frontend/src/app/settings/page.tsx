"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  Database,
  EyeOff,
  Globe,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  Phone,
  Save,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { OtpInput } from "@/components/ui/OtpInput";
import { api } from "@/lib/api";

const PRIVACY_ITEMS = [
  {
    icon: Lock,
    title: "Validated private storage",
    desc: "Uploaded label images are verified by file signature and isolated privately per account.",
  },
  {
    icon: Database,
    title: "Traceable text history",
    desc: "Original raw OCR output and your manual corrections are stored separately for auditability.",
  },
  {
    icon: EyeOff,
    title: "No silent model training",
    desc: "Your uploaded label photos are never used to train models without explicit informed consent.",
  },
  {
    icon: Trash2,
    title: "Full deletion control",
    desc: "Permanently delete any scan and its associated image from its report or History page anytime.",
  },
];

export default function SettingsPage() {
  const { session, updateSessionUser } = useAuth();
  const [language, setLanguage] = useState<"en" | "ml">("en");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [linkEmail, setLinkEmail] = useState("");
  const [linkPhone, setLinkPhone] = useState("");
  const [linking, setLinking] = useState(false);

  // Inline OTP verification state for linked Email or Phone
  const [verifyChannel, setVerifyChannel] = useState<"email" | "phone" | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyPreview, setVerifyPreview] = useState<string | null>(null);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);

  useEffect(() => {
    setLinkEmail(session?.email || "");
    setLinkPhone(session?.phone || "");
  }, [session?.email, session?.phone]);

  useEffect(() => {
    api
      .getPreferences()
      .then((p) => {
        setLanguage(p.language === "ml" ? "ml" : "en");
        setShowAdvanced(Boolean(p.show_advanced_details));
      })
      .catch(() => {
        // Keep defaults if offline
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updatePreferences({
        language,
        units: "metric",
        show_advanced_details: showAdvanced,
      });
      toast.success("Preferences updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save preferences.");
    } finally {
      setSaving(false);
    }
  };

  const handleLinkContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinking(true);
    try {
      const updated = await api.linkContact({
        email: linkEmail.trim() || undefined,
        phone: linkPhone.trim() || undefined,
      });
      updateSessionUser(updated);
      toast.success("Linked contact details saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update linked email/phone.");
    } finally {
      setLinking(false);
    }
  };

  const startVerifyChannel = async (channel: "email" | "phone") => {
    const value = channel === "email" ? linkEmail.trim() : linkPhone.trim();
    if (!value) {
      toast.error(`Enter a ${channel} first.`);
      return;
    }
    setSendingOtp(true);
    try {
      const resp = await api.sendOtp(
        channel === "email"
          ? { email: value, purpose: "verify_contact" }
          : { phone: value, purpose: "verify_contact" }
      );
      setVerifyChannel(channel);
      setVerifyCode("");
      setVerifyPreview(resp.dev_preview_code ?? null);
      toast.success(resp.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send verification OTP.");
    } finally {
      setSendingOtp(false);
    }
  };

  const confirmVerifyChannel = async (codeOverride?: string) => {
    if (!verifyChannel) return;
    const code = (codeOverride ?? verifyCode).replace(/\D/g, "");
    if (code.length !== 6) {
      toast.error("Enter the 6-digit OTP code.");
      return;
    }
    const value = verifyChannel === "email" ? linkEmail.trim() : linkPhone.trim();
    setVerifyingOtp(true);
    try {
      const resp = await api.verifyOtp(
        verifyChannel === "email"
          ? { email: value, code, purpose: "verify_contact" }
          : { phone: value, code, purpose: "verify_contact" }
      );
      updateSessionUser(resp.user);
      setVerifyChannel(null);
      setVerifyCode("");
      setVerifyPreview(null);
      toast.success(resp.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "OTP verification failed.");
    } finally {
      setVerifyingOtp(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-in-up">
      <div>
        <p className="section-eyebrow">Preferences</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Settings
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Verify your email and phone number with OTP, choose language, and review privacy policies.
        </p>
      </div>

      {/* Account & Linked Email/Phone Card */}
      <section className="card p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
            <UserCheck className="h-4 w-4 text-forest-700" aria-hidden="true" />
            Account &amp; OTP Verification
          </h2>
          {session && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                session.mode === "guest"
                  ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                  : "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
              }`}
            >
              {session.mode === "guest" ? "Guest Mode" : "Active Account"}
            </span>
          )}
        </div>

        {!session || session.mode === "guest" ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-surface-border bg-sage-50/60 p-4">
            <p className="text-xs leading-relaxed text-slate-600">
              You&apos;re browsing as a Guest. Sign in with OTP or create an account to verify both
              your <strong>email</strong> and <strong>phone number</strong>.
            </p>
            <div className="flex gap-2">
              <Link href="/login" className="btn-secondary text-xs">
                Sign in
              </Link>
              <Link href="/register" className="btn-primary text-xs">
                Create account
              </Link>
            </div>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            <form onSubmit={handleLinkContact} className="space-y-4">
              <p className="text-xs text-slate-600">
                Link and verify both an email address and a phone number using 6-digit OTP codes.
              </p>
              <div className="grid gap-4 sm:grid-cols-2">
                {/* Email */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="link-email" className="text-xs font-semibold text-slate-700">
                      Email address
                    </label>
                    {session.email && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          session.emailVerified
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                        }`}
                      >
                        {session.emailVerified && <CheckCircle2 className="h-2.5 w-2.5" />}
                        {session.emailVerified ? "Verified" : "Unverified"}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Mail
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="link-email"
                      type="email"
                      value={linkEmail}
                      onChange={(e) => setLinkEmail(e.target.value)}
                      placeholder="Add email address"
                      className="input-field pl-9 text-xs"
                    />
                  </div>
                  {linkEmail.trim() && !session.emailVerified && (
                    <button
                      type="button"
                      onClick={() => startVerifyChannel("email")}
                      disabled={sendingOtp}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-forest-700 hover:underline"
                    >
                      <KeyRound className="h-3 w-3" />
                      Verify email with OTP
                    </button>
                  )}
                </div>

                {/* Phone */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="link-phone" className="text-xs font-semibold text-slate-700">
                      Phone number
                    </label>
                    {session.phone && (
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          session.phoneVerified
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                        }`}
                      >
                        {session.phoneVerified && <CheckCircle2 className="h-2.5 w-2.5" />}
                        {session.phoneVerified ? "Verified" : "Unverified"}
                      </span>
                    )}
                  </div>
                  <div className="relative">
                    <Phone
                      className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      id="link-phone"
                      type="tel"
                      value={linkPhone}
                      onChange={(e) => setLinkPhone(e.target.value)}
                      placeholder="+919876543210"
                      className="input-field pl-9 font-mono text-xs"
                    />
                  </div>
                  {linkPhone.trim() && !session.phoneVerified && (
                    <button
                      type="button"
                      onClick={() => startVerifyChannel("phone")}
                      disabled={sendingOtp}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-forest-700 hover:underline"
                    >
                      <KeyRound className="h-3 w-3" />
                      Verify phone with OTP
                    </button>
                  )}
                </div>
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={linking} className="btn-secondary text-xs">
                  {linking ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  Save Contact Methods
                </button>
              </div>
            </form>

            {/* Inline OTP Verification Panel */}
            {verifyChannel && (
              <div className="space-y-3 rounded-2xl border border-forest-200 bg-forest-50/70 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-forest-950">
                    Enter 6-digit OTP to verify your {verifyChannel}
                  </p>
                  <button
                    type="button"
                    onClick={() => setVerifyChannel(null)}
                    className="text-xs font-semibold text-slate-500 hover:text-slate-800"
                  >
                    Cancel
                  </button>
                </div>

                {verifyPreview && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                    <span>
                      Dev Preview OTP:{" "}
                      <strong className="font-mono tracking-widest">{verifyPreview}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setVerifyCode(verifyPreview);
                        confirmVerifyChannel(verifyPreview);
                      }}
                      className="rounded-lg bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-amber-700"
                    >
                      Autofill &amp; Verify
                    </button>
                  </div>
                )}

                <OtpInput
                  value={verifyCode}
                  onChange={setVerifyCode}
                  onComplete={(code) => confirmVerifyChannel(code)}
                  disabled={verifyingOtp}
                />

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => confirmVerifyChannel()}
                    disabled={verifyingOtp || verifyCode.length !== 6}
                    className="btn-primary text-xs"
                  >
                    {verifyingOtp && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Confirm &amp; Verify
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      <form onSubmit={handleSave} className="card space-y-6 p-6">
        {loading ? (
          <div className="flex items-center py-4 text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Loading preferences...
          </div>
        ) : (
          <>
            <div>
              <div className="mb-2.5 flex items-center gap-2">
                <Globe className="h-4 w-4 text-forest-700" aria-hidden="true" />
                <span className="text-sm font-bold text-slate-900">Explanation language</span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {(
                  [
                    {
                      code: "en" as const,
                      title: "English",
                      desc: "Default plain-language summaries and rule explanations.",
                    },
                    {
                      code: "ml" as const,
                      title: "Malayalam (മലയാളം)",
                      desc: "Requires a configured external AI provider key.",
                    },
                  ]
                ).map((opt) => {
                  const selected = language === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => setLanguage(opt.code)}
                      aria-pressed={selected}
                      className={`rounded-2xl border p-4 text-left transition-all ${
                        selected
                          ? "border-forest-700 bg-forest-50/70 ring-1 ring-forest-600/20"
                          : "border-surface-border bg-white hover:border-forest-200 hover:bg-sage-50/50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-slate-900">{opt.title}</span>
                        <span
                          className={`h-4 w-4 rounded-full border-2 transition ${
                            selected
                              ? "border-forest-800 bg-forest-800 shadow-[inset_0_0_0_2px_#fff]"
                              : "border-sage-300"
                          }`}
                        />
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-2xl border border-surface-border bg-sage-50/50 p-4">
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Show advanced rule &amp; matching details
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Display confidence scores and rule registry identifiers alongside summaries.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showAdvanced}
                onClick={() => setShowAdvanced((v) => !v)}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                  showAdvanced ? "bg-forest-800" : "bg-sage-300"
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                    showAdvanced ? "translate-x-6" : "translate-x-1"
                  }`}
                />
              </button>
            </div>

            <div className="flex justify-end border-t border-surface-border pt-4">
              <button type="submit" disabled={saving} className="btn-primary px-5">
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="h-4 w-4" aria-hidden="true" />
                )}
                Save Preferences
              </button>
            </div>
          </>
        )}
      </form>

      <section className="card p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-forest-700" aria-hidden="true" />
          Privacy &amp; Data Handling
        </h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {PRIVACY_ITEMS.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="rounded-xl border border-surface-border bg-sage-50/50 p-4">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-forest-100 text-forest-900">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <h3 className="mt-2.5 text-sm font-bold text-slate-900">{title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
