"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  FlaskConical,
  GitCompare,
  History,
  Loader2,
  ScanLine,
  Search,
  Sparkles,
} from "lucide-react";
import { ConfidenceBar } from "@/components/ui/ConfidenceBar";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonList } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api } from "@/lib/api";
import { SAMPLE_LABELS, formatDate, formatRelativeDate } from "@/lib/utils";
import type { HealthResponse, IngredientDetail, ScanListItem } from "@/types";

const QUICK_TERMS = ["E211", "INS 322", "Maida", "Sucralose", "Palm oil", "E330"];

export default function DashboardPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [scans, setScans] = useState<ScanListItem[]>([]);
  const [query, setQuery] = useState("");
  const [ingredients, setIngredients] = useState<IngredientDetail[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([api.health(), api.getHistory()])
      .then(([h, history]) => {
        setHealth(h);
        setScans(history);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Could not reach backend API."))
      .finally(() => setLoading(false));
  }, []);

  const runSearch = async (term: string) => {
    if (!term.trim()) return;
    setSearching(true);
    setHasSearched(true);
    setError(null);
    try {
      const results = await api.searchIngredients(term.trim());
      setIngredients(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ingredient search failed.");
    } finally {
      setSearching(false);
    }
  };

  const handleIngredientSearch = (e: React.FormEvent) => {
    e.preventDefault();
    runSearch(query);
  };

  const completedCount = scans.filter((s) => s.status === "completed").length;
  const inReviewCount = scans.filter((s) =>
    ["uploaded", "extracting", "extracted", "text_corrected"].includes(s.status)
  ).length;
  const failedCount = scans.filter((s) =>
    ["ocr_failed", "analysis_failed"].includes(s.status)
  ).length;
  const totalForBar = scans.length || 1;

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Header Banner */}
      <div className="card flex flex-wrap items-center justify-between gap-4 bg-gradient-to-br from-forest-50/90 via-white to-sage-50/70 p-5 sm:p-6">
        <div>
          <p className="section-eyebrow">Workspace</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Launch a new scan, look up additives and INS codes, or revisit saved reports.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {completedCount >= 2 && (
            <Link href="/compare" className="btn-secondary">
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              Compare
            </Link>
          )}
          <Link href="/scan" className="btn-primary px-5">
            <ScanLine className="h-4 w-4" aria-hidden="true" />
            Start New Scan
          </Link>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
        >
          {error} Make sure the FastAPI backend is running on{" "}
          <code className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-xs">
            http://localhost:8000
          </code>
          .
        </div>
      )}

      {/* KPI & System Status Row */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Total Scans
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sage-100 text-slate-700">
              <History className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-slate-900">
            {loading ? "—" : scans.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Stored privately in your workspace</p>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Completed Reports
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-extrabold tabular-nums text-forest-900">
            {loading ? "—" : completedCount}
          </p>
          {scans.length > 0 ? (
            <div className="mt-2.5 space-y-1">
              <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-sage-200/80">
                {completedCount > 0 && (
                  <div
                    className="h-full bg-emerald-500 transition-all duration-700"
                    style={{ width: `${(completedCount / totalForBar) * 100}%` }}
                  />
                )}
                {inReviewCount > 0 && (
                  <div
                    className="h-full bg-sky-400 transition-all duration-700"
                    style={{ width: `${(inReviewCount / totalForBar) * 100}%` }}
                  />
                )}
                {failedCount > 0 && (
                  <div
                    className="h-full bg-rose-400 transition-all duration-700"
                    style={{ width: `${(failedCount / totalForBar) * 100}%` }}
                  />
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                {inReviewCount} in review • {failedCount} failed
              </p>
            </div>
          ) : (
            <p className="mt-1 text-xs text-slate-500">Ready to view, print, or compare</p>
          )}
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              System Readiness
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-forest-100 text-forest-800">
              <Activity className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          {health ? (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                API {health.status}
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-sage-50 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                DB: {health.database}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                  health.tesseract_available
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-amber-200 bg-amber-50 text-amber-800"
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    health.tesseract_available ? "bg-emerald-500" : "bg-amber-500"
                  }`}
                />
                OCR: {health.tesseract_available ? "Ready" : "Manual only"}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-surface-border bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                <Sparkles className="h-3 w-3 text-forest-700" aria-hidden="true" />
                {health.ai_provider}
              </span>
            </div>
          ) : (
            <p className="mt-3 text-xs text-slate-500">Checking backend health...</p>
          )}
        </div>
      </div>

      {/* Main 2-Column Workspace Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Recent Scans */}
        <section className="card overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-surface-border px-5 py-4">
            <h2 className="text-base font-bold text-slate-900">Recent Scans</h2>
            <Link
              href="/history"
              className="inline-flex items-center gap-1 text-xs font-semibold text-forest-700 hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>

          {loading ? (
            <SkeletonList rows={4} />
          ) : scans.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={ScanLine}
                title="No scans yet"
                description="Upload a packaged food photo or load a realistic sample label to generate your first verified report."
                action={
                  <Link href="/scan?sample=0" className="btn-primary text-xs">
                    <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                    Try a Demo Sample
                  </Link>
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-surface-border">
              {scans.slice(0, 6).map((scan) => (
                <li key={scan.id}>
                  <Link
                    href={`/scan/${scan.id}`}
                    className="group flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-forest-50/50"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-slate-900 group-hover:text-forest-900">
                        {scan.product_name_hint || "Untitled Food Label"}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                        {scan.brand_hint && <span>{scan.brand_hint}</span>}
                        <span>{formatRelativeDate(scan.created_at)}</span>
                        {scan.ocr_confidence !== null && scan.ocr_confidence !== undefined && (
                          <ConfidenceBar value={scan.ocr_confidence} size="xs" />
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <StatusBadge status={scan.status} size="xs" />
                      <ArrowRight
                        className="h-4 w-4 text-slate-300 transition-all group-hover:translate-x-0.5 group-hover:text-forest-700"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Knowledge Base Lookup */}
        <section className="card flex flex-col p-5 lg:col-span-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">Knowledge Base Lookup</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Search common names, regional aliases, INS numbers, or E-codes.
            </p>
          </div>

          <form onSubmit={handleIngredientSearch} className="mt-3.5 flex gap-2">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. E211, Maida, Sucralose..."
                aria-label="Search ingredient or code"
                className="input-field py-2 pl-9 text-xs"
              />
            </div>
            <button type="submit" disabled={searching} className="btn-primary px-3.5 py-2 text-xs">
              {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : "Search"}
            </button>
          </form>

          {/* Suggestion Chips */}
          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {QUICK_TERMS.map((term) => (
              <button
                key={term}
                type="button"
                onClick={() => {
                  setQuery(term);
                  runSearch(term);
                }}
                className="rounded-lg border border-surface-border bg-sage-50 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-700 transition hover:border-forest-300 hover:bg-forest-50 hover:text-forest-900"
              >
                {term}
              </button>
            ))}
          </div>

          <div className="mt-4 flex-1 space-y-2.5">
            {searching ? (
              <div className="flex items-center justify-center py-8 text-xs text-slate-500">
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
                Searching curated database...
              </div>
            ) : ingredients.length > 0 ? (
              ingredients.map((ing) => (
                <div
                  key={ing.id}
                  className="rounded-xl border border-surface-border bg-sage-50/40 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{ing.canonical_name}</span>
                    <span className="rounded-md bg-forest-100 px-2 py-0.5 text-[10px] font-bold text-forest-900">
                      {ing.function}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700">{ing.description}</p>
                  <p className="mt-2 text-[11px] text-slate-500">
                    Aliases: {ing.aliases.map((a) => a.alias).join(", ") || "—"} • Reviewed{" "}
                    {formatDate(ing.last_reviewed)}
                  </p>
                </div>
              ))
            ) : hasSearched ? (
              <div className="rounded-xl border border-dashed border-surface-border bg-sage-50/50 p-6 text-center text-xs text-slate-600">
                No entry found for <strong>&ldquo;{query}&rdquo;</strong>. Try an INS/E-code or
                common name.
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-surface-border bg-sage-50/40 p-6 text-center text-xs text-slate-500">
                Pick a suggestion chip above or type any ingredient name to inspect its curated
                entry and official source date.
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Quick Demo Samples Strip */}
      <section className="card p-5">
        <div className="flex items-center justify-between gap-2 mb-3">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <FlaskConical className="h-4 w-4 text-forest-700" aria-hidden="true" />
            Quick-Launch Demo Labels
          </h2>
          <Link href="/scan" className="text-xs font-semibold text-forest-700 hover:underline">
            Open scanner
          </Link>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-3">
          {SAMPLE_LABELS.map((sample, idx) => (
            <Link
              key={sample.id}
              href={`/scan?sample=${idx}`}
              className={`rounded-xl border bg-gradient-to-br p-3 transition hover:-translate-y-0.5 hover:shadow-card-hover ${sample.accent}`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                {sample.category}
              </span>
              <p className="mt-0.5 text-xs font-bold text-slate-900">{sample.name}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
