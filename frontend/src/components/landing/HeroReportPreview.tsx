"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ScanLine,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const PREVIEWS = [
  {
    id: "biscuits",
    tab: "Biscuits",
    name: "Choco Crunch Digestive",
    brand: "Demo Bakery • per 100g",
    confidence: 96,
    matchedRatio: 88,
    ingredients: [
      { name: "Whole wheat flour", role: "Base flour", code: "KB-014", ok: true },
      { name: "Lecithin (E322)", role: "Emulsifier", code: "CODEX-322", ok: true },
      { name: "Mystery Botanica", role: "Needs review", code: "UNMATCHED", ok: false },
    ],
    nutrition: [
      { label: "Total Sugars", val: "21.0 g", pct: 42, color: "bg-amber-400" },
      { label: "Total Fat", val: "21.5 g", pct: 54, color: "bg-orange-400" },
      { label: "Dietary Fibre", val: "4.5 g", pct: 30, color: "bg-emerald-500" },
    ],
    claim: {
      text: "No Artificial Preservatives",
      status: "Needs review",
      cls: "bg-amber-50 text-amber-900 border-amber-200 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-500/30",
    },
    allergen: "Contains wheat (gluten) and soy.",
  },
  {
    id: "citrus",
    tab: "Beverage",
    name: "Sparkling Citrus Refresher",
    brand: "Demo Drinks • per 100ml",
    confidence: 98,
    matchedRatio: 100,
    ingredients: [
      { name: "Sucralose (INS 955)", role: "Sweetener", code: "CODEX-955", ok: true },
      { name: "Sodium Benzoate (E211)", role: "Preservative", code: "EFSA-211", ok: true },
      { name: "Beta-carotene (E160a)", role: "Colour", code: "CODEX-160A", ok: true },
    ],
    nutrition: [
      { label: "Energy", val: "2 kcal", pct: 4, color: "bg-emerald-500" },
      { label: "Total Sugars", val: "0 g", pct: 0, color: "bg-emerald-500" },
      { label: "Sodium", val: "28 mg", pct: 8, color: "bg-sky-500" },
    ],
    claim: {
      text: "Zero Added Sugar",
      status: "Supported",
      cls: "bg-emerald-50 text-emerald-900 border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-200 dark:border-emerald-500/30",
    },
    allergen: "None declared on package.",
  },
];

function MiniRing({ value }: { value: number }) {
  const radius = 16;
  const circ = 2 * Math.PI * radius;
  const offset = circ - (value / 100) * circ;
  return (
    <div className="relative flex h-10 w-10 items-center justify-center shrink-0">
      <svg className="h-10 w-10 -rotate-90" viewBox="0 0 40 40" aria-hidden="true">
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          className="text-sage-200/80 dark:text-obsidian-700"
        />
        <circle
          cx="20"
          cy="20"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          className="text-emerald-500 transition-all duration-700 ease-out"
        />
      </svg>
      <span className="absolute font-mono text-[10px] font-bold text-slate-900 dark:text-emerald-200">
        {value}%
      </span>
    </div>
  );
}

export function HeroReportPreview() {
  const [active, setActive] = useState(0);
  const [scanning, setScanning] = useState(false);
  const item = PREVIEWS[active];

  const handleToggle = (idx: number) => {
    if (idx === active) return;
    setScanning(true);
    setTimeout(() => {
      setActive(idx);
      setTimeout(() => setScanning(false), 650);
    }, 320);
  };

  return (
    <div className="relative">
      {/* Ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[2rem] bg-gradient-to-tr from-emerald-400/25 via-teal-300/10 to-amber-200/15 blur-3xl animate-aurora"
      />

      {/* Floating top-right chip */}
      <div
        aria-hidden="true"
        className="absolute -right-3 -top-5 z-20 hidden items-center gap-1.5 rounded-full border border-white/25 bg-forest-950/85 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 shadow-elevated backdrop-blur-md sm:flex animate-float"
      >
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
        Rule Registry v1.0
      </div>

      {/* Floating bottom-left chip */}
      <div
        aria-hidden="true"
        className="absolute -bottom-4 -left-4 z-20 hidden items-center gap-1.5 rounded-full border border-white/25 bg-forest-950/85 px-3 py-1.5 text-[11px] font-semibold text-white shadow-elevated backdrop-blur-md sm:flex animate-float-delayed"
      >
        <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
        OCR {item.confidence}% confidence
      </div>

      {/* Main Preview Card */}
      <div className="relative overflow-hidden rounded-3xl border border-white/20 bg-white/95 p-4 text-slate-900 shadow-elevated backdrop-blur-xl sm:p-5 dark:border-emerald-400/20 dark:bg-obsidian-900/95 dark:text-slate-100">
        {/* Live Laser Scan Beam Overlay */}
        {scanning && (
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-30 bg-emerald-500/5">
            <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_20px_4px_rgba(255,61,127,0.75)] animate-scan-beam" />
          </div>
        )}

        {/* Top header */}
        <div className="flex items-start justify-between gap-2 border-b border-surface-border pb-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <MiniRing value={item.matchedRatio} />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-forest-700">
                Live Report Preview
              </p>
              <h3 className="truncate text-sm font-extrabold text-slate-900 sm:text-base">
                {item.name}
              </h3>
              <p className="text-[11px] text-slate-500">{item.brand}</p>
            </div>
          </div>
          <div className="flex rounded-xl bg-sage-100 p-0.5 shrink-0 dark:bg-obsidian-800">
            {PREVIEWS.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleToggle(idx)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all ${
                  active === idx
                    ? "bg-white text-forest-950 shadow-sm dark:bg-emerald-600 dark:text-white"
                    : "text-slate-600 hover:text-forest-900 dark:text-slate-400"
                }`}
              >
                {p.tab}
              </button>
            ))}
          </div>
        </div>

        {/* Ingredients mini-list */}
        <div className="mt-3.5 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500">
            <span className="inline-flex items-center gap-1">
              <ScanLine className="h-3 w-3 text-forest-700" aria-hidden="true" />
              Matched Ingredients
            </span>
            <button
              type="button"
              onClick={() => {
                setScanning(true);
                setTimeout(() => setScanning(false), 1800);
              }}
              className="font-mono text-[10px] font-bold text-forest-700 hover:underline"
            >
              Simulate scan
            </button>
          </div>
          {item.ingredients.map((ing) => (
            <div
              key={ing.name}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                ing.ok
                  ? "border-surface-border bg-sage-50/70"
                  : "border-amber-200 bg-amber-50/70"
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                {ing.ok ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-500" aria-hidden="true" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                )}
                <span className="truncate font-semibold text-slate-900">{ing.name}</span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="hidden text-[11px] text-slate-500 sm:inline">{ing.role}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold ${
                    ing.ok
                      ? "border border-surface-border bg-white text-slate-600"
                      : "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200"
                  }`}
                >
                  {ing.code}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Nutrition bars */}
        <div className="mt-4 rounded-xl border border-surface-border bg-sage-50/60 p-3">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
            <Scale className="h-3.5 w-3.5 text-forest-700" aria-hidden="true" />
            Declared Nutrition Snapshot
          </div>
          <div className="space-y-2">
            {item.nutrition.map((n) => (
              <div key={n.label} className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-600">{n.label}</span>
                  <span className="font-mono font-semibold tabular-nums text-slate-900">{n.val}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-sage-200/80">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ease-out ${n.color}`}
                    style={{ width: `${Math.max(n.pct, n.pct === 0 ? 0 : 4)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Claim & Allergen row */}
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div className={`rounded-xl border px-3 py-2 text-[11px] ${item.claim.cls}`}>
            <span className="flex items-center gap-1 font-bold">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {item.claim.status}
            </span>
            <p className="mt-0.5 truncate opacity-90">&ldquo;{item.claim.text}&rdquo;</p>
          </div>
          <div className="rounded-xl border border-rose-200/80 bg-rose-50/70 px-3 py-2 text-[11px] text-rose-900">
            <span className="flex items-center gap-1 font-bold">
              <ShieldAlert className="h-3 w-3" aria-hidden="true" />
              Allergen line
            </span>
            <p className="mt-0.5 truncate opacity-90">{item.allergen}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
