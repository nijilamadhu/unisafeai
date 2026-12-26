"use client";

import {
  CheckCircle2,
  Lock,
  ScanLine,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

interface AuthShowcasePanelProps {
  badge: string;
  title: string;
  subtitle: string;
  highlights: string[];
  footerText: string;
}

export function AuthShowcasePanel({
  badge,
  title,
  subtitle,
  highlights,
  footerText,
}: AuthShowcasePanelProps) {
  return (
    <div className="relative flex flex-col justify-between overflow-hidden bg-gradient-to-br from-[#06150f] via-forest-950 to-[#164231] p-7 text-white sm:p-10 md:col-span-5">
      {/* Subtle architectural grid & ambient aurora orbs */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-35"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-16 -top-16 h-60 w-60 rounded-full bg-emerald-400/25 blur-3xl animate-aurora"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 -left-14 h-56 w-56 rounded-full bg-teal-300/20 blur-3xl animate-float"
      />

      {/* Top brand & copy */}
      <div className="relative z-10">
        <div className="flex items-center gap-3">
          <span className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-white/20 bg-gradient-to-br from-emerald-400/25 to-white/10 shadow-glow-emerald backdrop-blur-md">
            <ShieldCheck className="h-5 w-5 text-emerald-300" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-extrabold tracking-tight text-white">
              Label Reader
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-300/90">
              Verified Food AI
            </span>
          </div>
        </div>

        <span className="mt-7 inline-flex items-center gap-1.5 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-emerald-200 backdrop-blur-md">
          <Sparkles className="h-3 w-3" aria-hidden="true" />
          {badge}
        </span>

        <h2 className="mt-4 text-2xl font-extrabold leading-[1.16] tracking-tight sm:text-[1.75rem]">
          {title}
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-forest-50/80">{subtitle}</p>

        {/* Mini floating live telemetry card */}
        <div className="mt-6 rounded-2xl border border-white/15 bg-white/[0.06] p-3.5 shadow-lg backdrop-blur-md">
          <div className="flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-200">
              <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
              Latest Scan Verified
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-400/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
              98% KB
            </span>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-1.5 font-mono text-[10px] text-white/85">
            <span className="rounded-md border border-white/15 bg-white/10 px-2 py-0.5">
              INS 500(ii)
            </span>
            <span className="rounded-md border border-white/15 bg-white/10 px-2 py-0.5">
              E322
            </span>
            <span className="rounded-md border border-emerald-300/30 bg-emerald-400/15 px-2 py-0.5 text-emerald-200">
              Rule v1.0 ✓
            </span>
          </div>
        </div>

        <ul className="mt-6 space-y-2.5 text-xs text-forest-50/90">
          {highlights.map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <CheckCircle2
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-300"
                aria-hidden="true"
              />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* Bottom security strip */}
      <div className="relative z-10 mt-8 flex items-center gap-2 border-t border-white/15 pt-5 text-[11px] font-medium text-forest-100/80">
        <Lock className="h-3.5 w-3.5 shrink-0 text-emerald-300" aria-hidden="true" />
        <span>{footerText}</span>
      </div>
    </div>
  );
}
