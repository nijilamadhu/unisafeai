"use client";

import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  Info,
  Scale,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatDate } from "@/lib/utils";
import type { BarcodeLookupResult, ScanReport } from "@/types";

interface Props {
  report: ScanReport;
  barcodeRef?: BarcodeLookupResult | null;
  onLookupBarcode?: () => void;
  lookingUpBarcode?: boolean;
}

export function AnalysisReportView({
  report,
  barcodeRef,
  onLookupBarcode,
  lookingUpBarcode,
}: Props) {
  return (
    <div className="space-y-6">
      {/* 1. Product identity & scan date */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-forest-700">
              Analysis Report
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">{report.product_name}</h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
              {report.brand && <span>Brand: {report.brand}</span>}
              <span>Scanned: {formatDate(report.scan_date)}</span>
              {report.extracted_barcode && <span>Barcode: {report.extracted_barcode}</span>}
              <span>Rules v{report.rule_registry_version}</span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={report.status} />
            {report.ocr_confidence !== null && report.ocr_confidence !== undefined && (
              <span className="rounded-full border border-surface-border bg-forest-50 px-3 py-0.5 text-xs font-medium text-forest-900">
                OCR confidence: {report.ocr_confidence}%
              </span>
            )}
          </div>
        </div>

        {/* 2. OCR quality warning */}
        {report.ocr_warning && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <p>{report.ocr_warning}</p>
          </div>
        )}

        {/* Quick stats */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-surface-border bg-forest-50/50 p-3">
            <p className="text-xs text-slate-600">Matched Ingredients</p>
            <p className="mt-0.5 text-xl font-bold text-forest-900">
              {report.matched_ingredients.length}
            </p>
          </div>
          <div className="rounded-lg border border-surface-border bg-amber-50/50 p-3">
            <p className="text-xs text-slate-600">Needs Review / Unknown</p>
            <p className="mt-0.5 text-xl font-bold text-amber-900">
              {report.unknown_ingredients.length +
                report.matched_ingredients.filter((m) => m.needs_review).length}
            </p>
          </div>
          <div className="rounded-lg border border-surface-border bg-slate-50 p-3">
            <p className="text-xs text-slate-600">Nutrition Facts</p>
            <p className="mt-0.5 text-xl font-bold text-slate-900">
              {report.nutrition_facts.length}
            </p>
          </div>
          <div className="rounded-lg border border-surface-border bg-slate-50 p-3">
            <p className="text-xs text-slate-600">Marketing Claims</p>
            <p className="mt-0.5 text-xl font-bold text-slate-900">{report.claims.length}</p>
          </div>
        </div>
      </section>

      {/* Plain-language AI explanation (explicitly separated from package facts) */}
      {report.ai_explanation && (
        <section className="card border-forest-700/20 bg-forest-50/40 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-semibold text-forest-950">
              <Sparkles className="h-4 w-4 text-forest-700" aria-hidden="true" />
              Plain-Language Summary
            </h3>
            <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 border border-surface-border">
              Explanation layer ({report.ai_explanation.provider})
            </span>
          </div>
          <p className="mt-2.5 text-sm leading-relaxed text-slate-800">
            {report.ai_explanation.summary}
          </p>
          <p className="mt-2 text-xs text-slate-600">{report.ai_explanation.nutrition_note}</p>
          {report.ai_explanation.uncertainty_notes.length > 0 && (
            <ul className="mt-3 space-y-1.5 rounded-lg border border-amber-200/80 bg-white/80 p-3 text-xs text-amber-900">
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

      {/* 3. Matched ingredients */}
      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <CheckCircle2 className="h-4 w-4 text-forest-700" aria-hidden="true" />
            Matched Ingredients ({report.matched_ingredients.length})
          </h3>
          <span className="text-xs text-slate-500">Curated knowledge base</span>
        </div>

        {report.matched_ingredients.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">
            No ingredients matched the curated knowledge base. Review the extracted text above.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-surface-border">
            {report.matched_ingredients.map((item) => (
              <div key={`${item.display_order}-${item.raw_text}`} className="py-3.5 first:pt-0 last:pb-0">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{item.canonical_name}</span>
                      {item.function && (
                        <span className="rounded bg-forest-100 px-2 py-0.5 text-xs font-medium text-forest-900">
                          {item.function}
                        </span>
                      )}
                      {item.needs_review && <StatusBadge status="Needs review" />}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Read from package: <span className="font-medium text-slate-700">{item.raw_text}</span>{" "}
                      • Match: {item.match_type.replace(/_/g, " ")} ({Math.round(item.confidence * 100)}%)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {item.source_codes.map((code) => (
                      <span
                        key={code}
                        className="rounded border border-surface-border bg-slate-50 px-2 py-0.5 text-[11px] font-mono text-slate-600"
                      >
                        {code}
                      </span>
                    ))}
                  </div>
                </div>
                {item.description && (
                  <p className="mt-1.5 text-sm text-slate-700">{item.description}</p>
                )}
                {item.last_reviewed && (
                  <p className="mt-1 text-[11px] text-slate-400">
                    Knowledge entry last reviewed: {formatDate(item.last_reviewed)}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 4. Unknown / unmatched ingredients */}
      <section className="card p-5 sm:p-6">
        <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <HelpCircle className="h-4 w-4 text-amber-700" aria-hidden="true" />
          Unknown or Unmatched Ingredients ({report.unknown_ingredients.length})
        </h3>
        {report.unknown_ingredients.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">
            All parsed ingredient items matched an entry in the current knowledge base.
          </p>
        ) : (
          <>
            <p className="mt-1.5 text-xs text-slate-600">
              These items could not be matched confidently. A missing match does{" "}
              <strong>not</strong> mean an ingredient is unsafe or harmful—it simply needs review
              or has not yet been added to the curated database.
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {report.unknown_ingredients.map((item) => (
                <li
                  key={`${item.display_order}-${item.raw_text}`}
                  className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-sm text-amber-950"
                >
                  {item.raw_text}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      {/* 5. Nutrition table */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Scale className="h-4 w-4 text-forest-700" aria-hidden="true" />
            Nutrition Facts
          </h3>
          {report.serving_size_value && report.serving_size_unit && (
            <span className="rounded-full bg-forest-50 px-3 py-0.5 text-xs font-medium text-forest-900 border border-surface-border">
              Serving size: {report.serving_size_value} {report.serving_size_unit}
            </span>
          )}
        </div>

        {report.nutrition_facts.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">
            No structured nutrition values were parsed from the label text.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[440px] text-left text-sm">
              <thead>
                <tr className="border-b border-surface-border text-xs uppercase tracking-wider text-slate-500">
                  <th className="pb-2.5 pr-4 font-semibold">Nutrient</th>
                  <th className="pb-2.5 pr-4 font-semibold">Declared Value</th>
                  <th className="pb-2.5 pr-4 font-semibold">Basis</th>
                  <th className="pb-2.5 font-semibold">
                    Per Serving
                    {report.serving_size_value && report.serving_size_unit
                      ? ` (${report.serving_size_value} ${report.serving_size_unit})`
                      : ""}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                {report.nutrition_facts.map((n) => (
                  <tr key={n.nutrient}>
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{n.nutrient}</td>
                    <td className="py-2.5 pr-4 tabular-nums text-slate-800">
                      {n.amount} {n.unit}
                    </td>
                    <td className="py-2.5 pr-4 text-slate-600">per {n.basis}</td>
                    <td className="py-2.5 tabular-nums text-slate-800">
                      {n.per_serving_amount !== null && n.per_serving_amount !== undefined
                        ? `${n.per_serving_amount} ${n.per_serving_unit}`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 6. Allergen text */}
      <section className="card p-5 sm:p-6">
        <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <ShieldAlert className="h-4 w-4 text-rose-700" aria-hidden="true" />
          Allergen Information (as printed)
        </h3>
        {report.allergen_text ? (
          <p className="mt-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-950">
            {report.allergen_text}
          </p>
        ) : (
          <p className="mt-2 text-sm text-slate-600">No allergen statement detected in text.</p>
        )}
        {report.allergen_warning && (
          <p className="mt-2 text-xs text-slate-600">{report.allergen_warning}</p>
        )}
      </section>

      {/* 7. Marketing claims */}
      <section className="card p-5 sm:p-6">
        <h3 className="text-base font-semibold text-slate-900">Marketing Claim Assessments</h3>
        {report.claims.length === 0 ? (
          <p className="mt-2 text-sm text-slate-600">
            No common marketing claims were detected in the extracted text.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {report.claims.map((claim, idx) => (
              <div key={`${claim.rule_id}-${idx}`} className="rounded-lg border border-surface-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">&ldquo;{claim.claim_text}&rdquo;</span>
                  <StatusBadge status={claim.status} />
                </div>
                <p className="mt-2 text-sm text-slate-700">{claim.explanation}</p>
                <p className="mt-2 text-[11px] text-slate-500">
                  Rule: <code className="rounded bg-slate-100 px-1 py-0.5">{claim.rule_id}</code> v
                  {claim.rule_version} • Jurisdiction: {claim.jurisdiction} • Assessed:{" "}
                  {formatDate(claim.assessed_at)}
                </p>
                {claim.source_reference && (
                  <p className="mt-0.5 text-[11px] text-slate-500">
                    Reference: {claim.source_reference}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Optional Open Food Facts barcode reference */}
      {report.extracted_barcode && (
        <section className="card p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Optional Barcode Reference ({report.extracted_barcode})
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
                className="btn-secondary text-xs"
              >
                {lookingUpBarcode ? "Looking up..." : "Lookup Open Food Facts"}
              </button>
            )}
          </div>
          {barcodeRef && (
            <div className="mt-3 rounded-lg border border-surface-border bg-slate-50 p-3.5 text-sm">
              <p className="text-xs font-medium text-slate-600">{barcodeRef.notice}</p>
              {barcodeRef.found && (
                <div className="mt-2 space-y-1 text-slate-800">
                  <p>
                    <strong>Product:</strong> {barcodeRef.product_name || "—"}{" "}
                    {barcodeRef.brands ? `(${barcodeRef.brands})` : ""}
                  </p>
                  {barcodeRef.ingredients_text && (
                    <p className="text-xs text-slate-700">
                      <strong>Reference ingredients:</strong> {barcodeRef.ingredients_text}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 8. Data sources & disclaimer */}
      <section className="card p-5 sm:p-6">
        <h3 className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <BookOpen className="h-4 w-4 text-forest-700" aria-hidden="true" />
          Data Sources &amp; Disclaimer
        </h3>
        {report.sources.length > 0 && (
          <ul className="mt-3 space-y-2 text-sm">
            {report.sources.map((src) => (
              <li
                key={src.id}
                className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-surface-border p-3"
              >
                <div>
                  <span className="mr-2 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-700">
                    {src.source_code}
                  </span>
                  <span className="font-medium text-slate-900">{src.title}</span>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {src.publisher} • Last reviewed: {formatDate(src.reviewed_at)}
                  </p>
                </div>
                {src.url && (
                  <a
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-forest-700 hover:underline"
                  >
                    Source
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
          {report.disclaimer}
        </p>
      </section>
    </div>
  );
}
