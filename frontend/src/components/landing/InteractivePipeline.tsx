"use client";

import { useState } from "react";
import {
  BookOpenCheck,
  CheckCircle2,
  Cpu,
  FileSearch,
  ScanLine,
  Sparkles,
} from "lucide-react";

const STAGES = [
  {
    id: "ocr",
    step: "01",
    label: "OCR & Review",
    icon: ScanLine,
    title: "Raw package text captured with human verification",
    summary:
      "Images are validated by magic bytes, compressed cleanly, and run through Tesseract OCR. Low-confidence lines are highlighted so you can fix typos before any rule runs.",
    visual: (
      <div className="space-y-2.5 font-mono text-xs">
        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
          <span>raw_ocr_output.txt</span>
          <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-600 dark:text-emerald-300">
            96% confidence
          </span>
        </div>
        <div className="rounded-xl border border-surface-border bg-sage-50/80 p-3.5 leading-relaxed text-slate-700 space-y-1">
          <p>Ingredients: Whole wheat flour (42%), Sugar,</p>
          <p>
            Palm oil, Raising agents (
            <span className="rounded bg-emerald-100 px-1 text-emerald-900 dark:bg-emerald-500/25 dark:text-emerald-200">
              INS 500(ii)
            </span>
            ),
          </p>
          <p>
            Emulsifier (
            <span className="rounded bg-amber-100 px-1 text-amber-900 dark:bg-amber-500/25 dark:text-amber-200">
              E322
            </span>
            ), Total Sugars: 21.0 g
          </p>
        </div>
      </div>
    ),
  },
  {
    id: "parse",
    step: "02",
    label: "Parser",
    icon: Cpu,
    title: "Deterministic tokenization & unit-safe parsing",
    summary:
      "Our parser splits ingredient lists cleanly (preserving nested brackets like INS 500(ii)), extracts allergen lines verbatim, and normalizes declared nutrition bases.",
    visual: (
      <div className="space-y-3">
        <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-slate-400">
          Extracted Tokens
        </p>
        <div className="flex flex-wrap gap-2">
          {[
            { t: "Whole wheat flour (42%)", c: "Ingredient" },
            { t: "INS 500(ii)", c: "Additive Code" },
            { t: "E322", c: "E-Code" },
            { t: "Total Sugars: 21.0 g / 100g", c: "Nutrient" },
            { t: "Serving: 30 g → 6.3 g", c: "Per Serving" },
          ].map((tok) => (
            <div
              key={tok.t}
              className="flex flex-col rounded-xl border border-surface-border bg-white px-3 py-1.5 shadow-sm"
            >
              <span className="text-[9px] font-bold uppercase tracking-wider text-forest-700">
                {tok.c}
              </span>
              <span className="font-mono text-xs font-semibold text-slate-800">{tok.t}</span>
            </div>
          ))}
        </div>
      </div>
    ),
  },
  {
    id: "kb",
    step: "03",
    label: "KB Matching",
    icon: BookOpenCheck,
    title: "Matched against cited knowledge entries",
    summary:
      "Canonical names, regional aliases (like Maida), INS codes, and E-codes resolve directly against curated evidence sources. Anything missing is marked Unknown—never guessed.",
    visual: (
      <div className="space-y-2">
        {[
          { raw: "E322", match: "Lecithin", role: "Emulsifier", src: "CODEX-322", pct: 100 },
          { raw: "INS 500(ii)", match: "Sodium bicarbonate", role: "Raising agent", src: "CODEX-500", pct: 100 },
          { raw: "Mystery Botanica", match: "Unknown / needs review", role: "Unmatched", src: "—", pct: 0 },
        ].map((row) => (
          <div
            key={row.raw}
            className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-xs ${
              row.pct === 100
                ? "border-surface-border bg-sage-50/70"
                : "border-amber-200 bg-amber-50/60"
            }`}
          >
            <div className="min-w-0">
              <p className="font-bold text-slate-900">{row.match}</p>
              <p className="font-mono text-[10px] text-slate-500">
                {row.raw} • {row.role}
              </p>
            </div>
            <span
              className={`rounded-md px-2 py-0.5 font-mono text-[10px] font-bold shrink-0 ${
                row.pct === 100
                  ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200"
                  : "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200"
              }`}
            >
              {row.src}
            </span>
          </div>
        ))}
      </div>
    ),
  },
  {
    id: "explain",
    step: "04",
    label: "Rules & AI",
    icon: Sparkles,
    title: "Grounded plain-language report with rule verdicts",
    summary:
      "The versioned rule registry checks marketing claims strictly from verified facts. The AI layer only simplifies and translates those exact findings into everyday language.",
    visual: (
      <div className="space-y-2.5">
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-emerald-900">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Rule Check: &ldquo;Zero Added Sugar&rdquo; → Supported
          </div>
          <p className="mt-1 text-[11px] text-emerald-800/90">
            Declared Added Sugars = 0 g per 100ml and no sucrose/glucose syrup detected.
          </p>
        </div>
        <div className="rounded-xl border border-forest-200 bg-forest-50/60 p-3 text-xs">
          <div className="flex items-center gap-1.5 font-bold text-forest-900">
            <FileSearch className="h-3.5 w-3.5" aria-hidden="true" />
            AI Explanation Layer
          </div>
          <p className="mt-1 text-[11px] leading-relaxed text-slate-700">
            &ldquo;Cites only verified KB entries and prints honest uncertainty notes for unmatched
            ingredients—never inventing health claims.&rdquo;
          </p>
        </div>
      </div>
    ),
  },
];

export function InteractivePipeline() {
  const [selected, setSelected] = useState(0);
  const current = STAGES[selected];

  return (
    <div className="card overflow-hidden p-5 sm:p-8">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="section-eyebrow">Under the Hood</p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            Interactive Verification Pipeline
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Click any stage to inspect how raw photos become trustworthy, source-cited reports.
          </p>
        </div>
      </div>

      {/* Stage Selector Pills */}
      <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {STAGES.map((stage, idx) => {
          const Icon = stage.icon;
          const active = idx === selected;
          return (
            <button
              key={stage.id}
              type="button"
              onClick={() => setSelected(idx)}
              className={`group flex items-center gap-2.5 rounded-2xl border p-3 text-left transition-all ${
                active
                  ? "border-forest-700 bg-forest-900 text-white shadow-md dark:border-emerald-500 dark:bg-emerald-600"
                  : "border-surface-border bg-sage-50/60 text-slate-700 hover:border-forest-200 hover:bg-forest-50"
              }`}
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition ${
                  active ? "bg-white/15 text-white" : "bg-white text-forest-800 shadow-sm"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <span
                  className={`block font-mono text-[10px] font-bold ${
                    active ? "text-emerald-200" : "text-slate-400"
                  }`}
                >
                  STAGE {stage.step}
                </span>
                <span className="block truncate text-xs font-extrabold">{stage.label}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Stage Detail Panel */}
      <div className="mt-6 grid items-center gap-6 rounded-2xl border border-surface-border bg-dot-pattern p-5 sm:p-6 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-forest-200 bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-forest-800 shadow-sm">
            Stage {current.step} of 04
          </span>
          <h3 className="text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
            {current.title}
          </h3>
          <p className="text-sm leading-relaxed text-slate-600">{current.summary}</p>
        </div>
        <div className="rounded-2xl border border-surface-border bg-white p-4 shadow-card lg:col-span-7 sm:p-5">
          {current.visual}
        </div>
      </div>
    </div>
  );
}
