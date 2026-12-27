"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Info,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  Tag,
} from "lucide-react";
import {
  CalorieSplitDonut,
  CoverageStackedBar,
  RadialGauge,
} from "@/components/analysis/ReportCharts";
import { findAllergens, loadAllergies } from "@/lib/allergy";
import { ConfidenceBar } from "@/components/ui/ConfidenceBar";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/utils";
import type { BarcodeLookupResult, ScanReport } from "@/types";

interface Props {
  report: ScanReport;
  barcodeRef?: BarcodeLookupResult | null;
  onLookupBarcode?: () => void;
  lookingUpBarcode?: boolean;
}

const REFERENCE_MAX: Record<string, number> = {
  energy: 600,
  protein: 30,
  carbohydrate: 90,
  "total sugars": 50,
  "added sugars": 50,
  "total fat": 40,
  "saturated fat": 20,
  "trans fat": 5,
  "dietary fibre": 15,
  "dietary fiber": 15,
  fibre: 15,
  fiber: 15,
  sodium: 1500,
};

function getBarColor(nutrient: string): string {
  const key = nutrient.toLowerCase();
  if (key.includes("protein") || key.includes("fibr") || key.includes("fiber")) {
    return "bg-emerald-500";
  }
  if (
    key.includes("sugar") ||
    key.includes("saturated") ||
    key.includes("trans") ||
    key.includes("sodium")
  ) {
    return "bg-amber-500";
  }
  if (key.includes("fat")) {
    return "bg-orange-400";
  }
  return "bg-forest-600";
}

function getClaimAccent(status: string): string {
  switch (status) {
    case "Supported":
      return "border-l-emerald-500 bg-emerald-50/25";
    case "Contradicted":
      return "border-l-rose-500 bg-rose-50/25";
    case "Not supported":
      return "border-l-orange-500 bg-orange-50/25";
    case "Needs review":
      return "border-l-amber-500 bg-amber-50/25";
    default:
      return "border-l-slate-400 bg-slate-50/40";
  }
}

export function AnalysisReportView({
  report,
  barcodeRef,
  onLookupBarcode,
  lookingUpBarcode,
}: Props) {
  const [ingredientFilter, setIngredientFilter] = useState<"all" | "matched" | "review" | "unknown">("all");
  const [ingredientSearch, setIngredientSearch] = useState("");
  const [nutritionView, setNutritionView] = useState<"both" | "declared" | "serving">("both");

  const hasPerServing = report.nutrition_facts.some(
    (n) => n.per_serving_amount !== null && n.per_serving_amount !== undefined
  );

  const confidentMatched = report.matched_ingredients.filter((m) => !m.needs_review).length;
  const flaggedMatched = report.matched_ingredients.filter((m) => m.needs_review).length;
  const unknownCount = report.unknown_ingredients.length;
  const totalIngredients = report.matched_ingredients.length + unknownCount;
  const matchCoveragePct =
    totalIngredients > 0 ? Math.round((report.matched_ingredients.length / totalIngredients) * 100) : 0;
  const reviewCount = unknownCount + flaggedMatched;

  const combinedIngredients = useMemo(() => {
    const q = ingredientSearch.trim().toLowerCase();
    const matched = report.matched_ingredients.map((item) => ({ ...item, _bucket: "matched" as const }));
    const unknown = report.unknown_ingredients.map((item) => ({ ...item, _bucket: "unknown" as const }));
    let items = [...matched, ...unknown].sort((a, b) => a.display_order - b.display_order);

    if (ingredientFilter === "matched") {
      items = items.filter((i) => i._bucket === "matched");
    } else if (ingredientFilter === "review") {
      items = items.filter((i) => i.needs_review || i._bucket === "unknown");
    } else if (ingredientFilter === "unknown") {
      items = items.filter((i) => i._bucket === "unknown");
    }

    if (q) {
      items = items.filter(
        (i) =>
          i.raw_text.toLowerCase().includes(q) ||
          (i.canonical_name || "").toLowerCase().includes(q) ||
          (i.function || "").toLowerCase().includes(q) ||
          i.source_codes.some((c) => c.toLowerCase().includes(q))
      );
    }
    return items;
  }, [report.matched_ingredients, report.unknown_ingredients, ingredientFilter, ingredientSearch]);

  const jumpLinks = [
    { href: "#summary", label: "Summary" },
    { href: "#ingredients", label: `Ingredients (${totalIngredients})` },
    { href: "#nutrition", label: "Nutrition" },
    { href: "#allergens", label: "Allergens" },
    { href: "#claims", label: `Claims (${report.claims.length})` },
    { href: "#sources", label: `Sources (${report.sources.length})` },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Executive Report Header with Radial Gauges */}
      <section className="card overflow-hidden">
        <div className="border-b border-surface-border bg-gradient-to-br from-forest-50/90 via-white to-sage-50/70 p-5 sm:p-6">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
            {/* Left identity */}
            <div className="lg:col-span-7">
              <div className="flex flex-wrap items-center gap-2">
                <span className="section-eyebrow">Verified Analysis Report</span>
                <StatusBadge status={report.status} size="xs" />
              </div>
              <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {report.product_name}
              </h2>
              <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                {report.brand && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-surface-border bg-white px-2.5 py-0.5 font-medium text-slate-700">
                    <Tag className="h-3 w-3 text-forest-700" aria-hidden="true" />
                    {report.brand}
                  </span>
                )}
                <span className="rounded-full border border-surface-border bg-white px-2.5 py-0.5">
                  Scanned {formatDate(report.scan_date)}
                </span>
                {report.extracted_barcode && (
                  <span className="rounded-full border border-surface-border bg-white px-2.5 py-0.5 font-mono">
                    {report.extracted_barcode}
                  </span>
                )}
                <span className="rounded-full border border-surface-border bg-white px-2.5 py-0.5 font-mono text-slate-500">
                  Rules v{report.rule_registry_version}
                </span>
              </div>

              <div className="mt-5">
                <CoverageStackedBar
                  matched={confidentMatched}
                  review={flaggedMatched}
                  unknown={unknownCount}
                />
              </div>
            </div>

            {/* Right Radial Gauges */}
            <div className="flex flex-wrap items-center justify-around gap-4 rounded-2xl border border-surface-border bg-white/80 p-4 shadow-sm lg:col-span-5">
              <RadialGauge
                value={matchCoveragePct}
                label="KB Coverage"
                sublabel={`${report.matched_ingredients.length}/${totalIngredients} matched`}
                tone="forest"
              />
              {report.ocr_confidence !== null && report.ocr_confidence !== undefined ? (
                <RadialGauge
                  value={report.ocr_confidence}
                  label="OCR Confidence"
                  sublabel="Raw scan quality"
                />
              ) : (
                <RadialGauge
                  value={100}
                  label="Manual Input"
                  sublabel="User verified"
                  tone="emerald"
                />
              )}
            </div>
          </div>

          {report.ocr_warning && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <p>{report.ocr_warning}</p>
            </div>
          )}

          {/* KPI Strip */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-emerald-200/70 bg-emerald-50/60 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                Matched
              </p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-950">
                {report.matched_ingredients.length}
              </p>
              <p className="text-[11px] text-emerald-800/80">ingredients cited</p>
            </div>
            <div className="rounded-2xl border border-amber-200/70 bg-amber-50/60 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                Review
              </p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-950">
                {reviewCount}
              </p>
              <p className="text-[11px] text-amber-800/80">unknown or flagged</p>
            </div>
            <div className="rounded-2xl border border-surface-border bg-white p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Nutrients
              </p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                {report.nutrition_facts.length}
              </p>
              <p className="text-[11px] text-slate-500">parsed values</p>
            </div>
            <div className="rounded-2xl border border-surface-border bg-white p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Claims
              </p>
              <p className="mt-1 text-2xl font-extrabold tabular-nums text-slate-900">
                {report.claims.length}
              </p>
              <p className="text-[11px] text-slate-500">rule-checked</p>
            </div>
          </div>
        </div>

        {/* Quick Jump Anchor Bar */}
        <nav
          aria-label="Report sections"
          className="flex items-center gap-1.5 overflow-x-auto bg-white px-4 py-2.5 sm:px-6 no-print"
        >
          {jumpLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap rounded-lg border border-transparent px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:border-surface-border hover:bg-sage-50 hover:text-forest-900"
            >
              {link.label}
            </a>
          ))}
        </nav>
      </section>

      {/* 2. Plain-Language AI Explanation Layer */}
      {report.ai_explanation && (
        <section
          id="summary"
          className="scroll-mt-24 card border-forest-600/25 bg-gradient-to-br from-forest-50/80 via-white to-emerald-50/40 p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-bold text-forest-950">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-forest-900 to-emerald-600 text-white shadow-sm">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
              Plain-Language Summary
            </h3>
            <span className="rounded-full border border-forest-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-forest-800">
              AI Explanation Layer • {report.ai_explanation.provider}
            </span>
          </div>

          <p className="mt-3.5 text-sm leading-relaxed text-slate-800 sm:text-[15px]">
            {report.ai_explanation.summary}
          </p>

          {report.ai_explanation.nutrition_note && (
            <div className="mt-3 rounded-xl border border-surface-border bg-white/90 px-3.5 py-2.5 text-xs leading-relaxed text-slate-700">
              <span className="font-bold text-slate-900">Nutrition note: </span>
              {report.ai_explanation.nutrition_note}
            </div>
          )}

          {report.ai_explanation.ingredient_highlights &&
            report.ai_explanation.ingredient_highlights.length > 0 && (
              <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                {report.ai_explanation.ingredient_highlights.slice(0, 6).map((hl, idx) => (
                  <div
                    key={`${hl.title}-${idx}`}
                    className="rounded-xl border border-surface-border bg-white p-3 transition hover:border-forest-200"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900">{hl.title}</span>
                      <div className="flex flex-wrap gap-1">
                        {hl.source_codes.map((c) => (
                          <span
                            key={c}
                            className="rounded bg-sage-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600"
                          >
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">{hl.detail}</p>
                  </div>
                ))}
              </div>
            )}

          {report.ai_explanation.uncertainty_notes.length > 0 && (
            <ul className="mt-4 space-y-1.5 rounded-xl border border-amber-200/90 bg-amber-50/70 p-3.5 text-xs text-amber-950">
              {report.ai_explanation.uncertainty_notes.map((note, idx) => (
                <li key={idx} className="flex items-start gap-2">
                  <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                  <span>{note}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {/* 3. Allergen High-Visibility Banner */}
      <section id="allergens" className="scroll-mt-24 card p-5 sm:p-6">
        <div className="flex items-start gap-3.5">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
              report.allergen_text
                ? "bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300"
                : "bg-sage-100 text-slate-600"
            }`}
          >
            <ShieldAlert className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-base font-bold text-slate-900">
              Allergen Information <span className="font-normal text-slate-500">(as printed)</span>
            </h3>
            {report.allergen_text ? (
              <p className="mt-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-950">
                {report.allergen_text}
              </p>
            ) : (
              <p className="mt-1.5 text-sm text-slate-600">
                No allergen statement was detected in the extracted text. Always check the physical
                label if you have food allergies.
              </p>
            )}
            {(() => {
              const hits = findAllergens(`${report.corrected_text || report.original_ocr_text} ${report.allergen_text}`, loadAllergies());
              return hits.length > 0 && <p role="alert" className="mt-2 rounded-lg bg-rose-600 p-2 text-sm font-bold text-white">Matches your allergies: {hits.join(", ")}</p>;
            })()}
            {report.allergen_warning && (
              <p className="mt-2 text-xs text-slate-600">{report.allergen_warning}</p>
            )}
          </div>
        </div>
      </section>

      {/* 4. Interactive Ingredients Explorer */}
      <section id="ingredients" className="scroll-mt-24 card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <CheckCircle2 className="h-4 w-4 text-forest-700" aria-hidden="true" />
              Ingredients Breakdown
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Matched against curated knowledge base with source citations and review dates.
            </p>
          </div>
          <div className="relative w-full sm:w-56 no-print">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={ingredientSearch}
              onChange={(e) => setIngredientSearch(e.target.value)}
              placeholder="Filter ingredients or codes..."
              aria-label="Filter ingredients"
              className="input-field py-1.5 pl-8 text-xs"
            />
          </div>
        </div>

        {/* Filter Pills */}
        <div className="mt-4 flex flex-wrap gap-1.5 no-print">
          {(
            [
              { key: "all", label: `All (${totalIngredients})` },
              { key: "matched", label: `Matched (${report.matched_ingredients.length})` },
              { key: "review", label: `Needs Review (${reviewCount})` },
              { key: "unknown", label: `Unknown (${unknownCount})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setIngredientFilter(tab.key)}
              className={`pill-tab border ${
                ingredientFilter === tab.key
                  ? "border-forest-900 bg-forest-900 text-white dark:border-emerald-500 dark:bg-emerald-600"
                  : "border-surface-border bg-white text-slate-600 hover:bg-forest-50"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {combinedIngredients.length === 0 ? (
          <p className="mt-5 rounded-xl border border-dashed border-surface-border bg-sage-50/50 p-6 text-center text-sm text-slate-600">
            No ingredients match the current filter.
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {combinedIngredients.map((item) => {
              const isUnknown = item._bucket === "unknown";
              return (
                <div
                  key={`${item._bucket}-${item.display_order}-${item.raw_text}`}
                  className={`rounded-xl border p-4 transition-all ${
                    isUnknown
                      ? "border-amber-200 bg-amber-50/50"
                      : item.needs_review
                      ? "border-amber-200/80 bg-white"
                      : "border-surface-border bg-white hover:border-forest-200 hover:shadow-sm"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        {isUnknown ? (
                          <HelpCircle className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                        ) : (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" aria-hidden="true" />
                        )}
                        <span className="font-bold text-slate-900">
                          {isUnknown ? item.raw_text : item.canonical_name}
                        </span>
                        {item.function && (
                          <span className="rounded-md bg-forest-100 px-2 py-0.5 text-[11px] font-semibold text-forest-900">
                            {item.function}
                          </span>
                        )}
                        {(isUnknown || item.needs_review) && (
                          <StatusBadge status="Needs review" size="xs" />
                        )}
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        Printed on label:{" "}
                        <span className="font-medium text-slate-700">{item.raw_text}</span>
                        {!isUnknown && <> • {item.match_type.replace(/_/g, " ")}</>}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isUnknown && (
                        <ConfidenceBar value={Math.round(item.confidence * 100)} size="xs" />
                      )}
                      {item.source_codes.map((code) => (
                        <span
                          key={code}
                          className="rounded-md border border-surface-border bg-sage-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-slate-600"
                        >
                          {code}
                        </span>
                      ))}
                    </div>
                  </div>

                  {isUnknown ? (
                    <p className="mt-2 text-xs leading-relaxed text-amber-900/90">
                      Not matched in the current curated database. Missing data does{" "}
                      <strong>not</strong> mean an ingredient is unsafe—it simply needs review.
                    </p>
                  ) : (
                    <>
                      {item.description && (
                        <p className="mt-2 text-sm leading-relaxed text-slate-700">
                          {item.description}
                        </p>
                      )}
                      {item.last_reviewed && (
                        <p className="mt-1.5 text-[11px] text-slate-400">
                          Entry last reviewed {formatDate(item.last_reviewed)}
                        </p>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 5. Nutrition Facts (Table + Donut + Visual Bars) */}
      <section id="nutrition" className="scroll-mt-24 card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Scale className="h-4 w-4 text-forest-700" aria-hidden="true" />
              Nutrition Facts
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Deterministic unit-safe math from declared package values.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {report.serving_size_value && report.serving_size_unit && (
              <span className="rounded-full border border-forest-200 bg-forest-50 px-3 py-1 text-xs font-semibold text-forest-900">
                Serving: {report.serving_size_value} {report.serving_size_unit}
              </span>
            )}
            {hasPerServing && (
              <div className="inline-flex rounded-lg border border-surface-border bg-sage-50 p-0.5 no-print">
                {(
                  [
                    { key: "both", label: "Both" },
                    { key: "declared", label: "Declared" },
                    { key: "serving", label: "Per Serving" },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setNutritionView(opt.key)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition ${
                      nutritionView === opt.key
                        ? "bg-white text-forest-950 shadow-sm dark:bg-emerald-600 dark:text-white"
                        : "text-slate-600 hover:text-forest-900"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {report.nutrition_facts.length === 0 ? (
          <p className="mt-4 rounded-xl border border-dashed border-surface-border bg-sage-50/50 p-6 text-center text-sm text-slate-600">
            No structured nutrition values were parsed from the label text.
          </p>
        ) : (
          <div className="mt-5 grid gap-6 lg:grid-cols-12">
            {/* Nutrition Table */}
            <div className="overflow-x-auto lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border-2 border-forest-950/90 bg-white dark:border-emerald-500/40">
                <div className="border-b-4 border-forest-950/90 bg-sage-50 px-4 py-2.5 dark:border-emerald-500/40">
                  <p className="text-base font-extrabold tracking-tight text-forest-950">
                    Nutrition Information
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Declared values parsed from package label
                  </p>
                </div>
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b-2 border-forest-950/15 text-[11px] uppercase tracking-wider text-slate-500">
                      <th className="px-4 py-2.5 font-bold">Nutrient</th>
                      {nutritionView !== "serving" && (
                        <th className="px-4 py-2.5 text-right font-bold">Declared</th>
                      )}
                      {nutritionView !== "declared" && hasPerServing && (
                        <th className="px-4 py-2.5 text-right font-bold">Per Serving</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-border">
                    {report.nutrition_facts.map((n) => (
                      <tr key={n.nutrient} className="hover:bg-forest-50/40">
                        <td className="px-4 py-2.5 font-semibold text-slate-900">
                          {n.nutrient}
                          <span className="ml-1.5 text-[11px] font-normal text-slate-400">
                            /{n.basis}
                          </span>
                        </td>
                        {nutritionView !== "serving" && (
                          <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                            {n.amount} {n.unit}
                          </td>
                        )}
                        {nutritionView !== "declared" && hasPerServing && (
                          <td className="px-4 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-forest-900">
                            {n.per_serving_amount !== null && n.per_serving_amount !== undefined
                              ? `${n.per_serving_amount} ${n.per_serving_unit}`
                              : "—"}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Interactive Charts Column */}
            <div className="space-y-4 lg:col-span-5">
              <CalorieSplitDonut nutritionFacts={report.nutrition_facts} />

              <div className="space-y-3 rounded-2xl border border-surface-border bg-sage-50/60 p-4">
                <div>
                  <p className="text-xs font-bold text-slate-900">Visual Relative Scale</p>
                  <p className="text-[11px] text-slate-500">
                    Visual guide only—not an official daily value or safety rating.
                  </p>
                </div>
                <div className="space-y-2.5 pt-1">
                  {report.nutrition_facts.slice(0, 7).map((n) => {
                    const key = n.nutrient.toLowerCase();
                    const maxRef =
                      Object.entries(REFERENCE_MAX).find(([k]) => key.includes(k))?.[1] ?? 100;
                    const val =
                      nutritionView === "serving" &&
                      n.per_serving_amount !== null &&
                      n.per_serving_amount !== undefined
                        ? n.per_serving_amount
                        : n.amount;
                    const unit =
                      nutritionView === "serving" && n.per_serving_unit
                        ? n.per_serving_unit
                        : n.unit;
                    const pct = Math.min(
                      100,
                      Math.max(val === 0 ? 0 : 4, Math.round((val / maxRef) * 100))
                    );

                    return (
                      <div key={n.nutrient} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-700">{n.nutrient}</span>
                          <span className="font-mono font-semibold tabular-nums text-slate-900">
                            {val} {unit}
                          </span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-sage-200/80">
                          <div
                            className={`h-full rounded-full transition-all duration-700 ${getBarColor(n.nutrient)}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 6. Marketing Claim Verdicts */}
      <section id="claims" className="scroll-mt-24 card p-5 sm:p-6">
        <div className="mb-4">
          <h3 className="text-base font-bold text-slate-900">Marketing Claim Assessments</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Evaluated by the versioned deterministic rule registry—never guesses missing thresholds.
          </p>
        </div>

        {report.claims.length === 0 ? (
          <p className="rounded-xl border border-dashed border-surface-border bg-sage-50/50 p-6 text-center text-sm text-slate-600">
            No common marketing claims were detected in the extracted text.
          </p>
        ) : (
          <div className="space-y-3">
            {report.claims.map((claim, idx) => (
              <div
                key={`${claim.rule_id}-${idx}`}
                className={`rounded-xl border border-surface-border border-l-4 p-4 ${getClaimAccent(claim.status)}`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-extrabold text-slate-900">
                    &ldquo;{claim.claim_text}&rdquo;
                  </span>
                  <StatusBadge status={claim.status} />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-700">{claim.explanation}</p>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                  <span>
                    Rule:{" "}
                    <code className="rounded border border-surface-border bg-white px-1.5 py-0.5 font-mono text-slate-700">
                      {claim.rule_id}
                    </code>{" "}
                    v{claim.rule_version}
                  </span>
                  <span>Jurisdiction: {claim.jurisdiction}</span>
                  <span>Assessed: {formatDate(claim.assessed_at)}</span>
                </div>
                {claim.source_reference && (
                  <p className="mt-1 text-[11px] text-slate-500">
                    Reference: {claim.source_reference}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Optional Open Food Facts Barcode Reference */}
      {report.extracted_barcode && (
        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Optional Barcode Reference{" "}
                <span className="font-mono text-sm font-semibold text-forest-700">
                  {report.extracted_barcode}
                </span>
              </h3>
              <p className="text-xs text-slate-500">
                Cross-check against Open Food Facts. Always prefer the photographed package if
                records differ.
              </p>
            </div>
            {onLookupBarcode && (
              <button
                type="button"
                onClick={onLookupBarcode}
                disabled={lookingUpBarcode}
                className="btn-secondary text-xs no-print"
              >
                {lookingUpBarcode ? "Looking up..." : "Lookup Open Food Facts"}
              </button>
            )}
          </div>
          {barcodeRef && (
            <div className="mt-4 rounded-xl border border-surface-border bg-sage-50/70 p-4 text-sm">
              <p className="text-xs font-semibold text-slate-600">{barcodeRef.notice}</p>
              {barcodeRef.found && (
                <div className="mt-2.5 space-y-1.5 text-slate-800">
                  <p>
                    <strong>Product:</strong> {barcodeRef.product_name || "—"}{" "}
                    {barcodeRef.brands ? (
                      <span className="text-slate-500">({barcodeRef.brands})</span>
                    ) : (
                      ""
                    )}
                  </p>
                  {barcodeRef.ingredients_text && (
                    <p className="text-xs leading-relaxed text-slate-700">
                      <strong>Reference ingredients:</strong> {barcodeRef.ingredients_text}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 7. Data Sources & Disclaimer */}
      <section id="sources" className="scroll-mt-24 card p-5 sm:p-6">
        <h3 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <BookOpen className="h-4 w-4 text-forest-700" aria-hidden="true" />
          Data Sources &amp; Disclaimer
        </h3>
        {report.sources.length > 0 && (
          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {report.sources.map((src) => (
              <li
                key={src.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-surface-border bg-sage-50/40 p-3.5 text-sm"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md border border-surface-border bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                      {src.source_code}
                    </span>
                    {src.url && (
                      <a
                        href={src.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-forest-700 hover:underline"
                      >
                        Open
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  <p className="mt-2 font-semibold text-slate-900">{src.title}</p>
                </div>
                <p className="text-[11px] text-slate-500">
                  {src.publisher} • Reviewed {formatDate(src.reviewed_at)}
                </p>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 rounded-xl border border-surface-border bg-sage-50/80 p-3.5 text-xs leading-relaxed text-slate-600">
          {report.disclaimer}
        </p>
      </section>
    </div>
  );
}
