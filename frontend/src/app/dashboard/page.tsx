"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  History,
  ScanLine,
  Search,
} from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { HealthResponse, IngredientDetail, ScanListItem } from "@/types";

export default function DashboardPage() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [scans, setScans] = useState<ScanListItem[]>([]);
  const [query, setQuery] = useState("");
  const [ingredients, setIngredients] = useState<IngredientDetail[]>([]);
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

  const handleIngredientSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const results = await api.searchIngredients(query);
      setIngredients(results);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ingredient search failed.");
    }
  };

  const completedCount = scans.filter((s) => s.status === "completed").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <p className="text-sm text-slate-600">
            Start a new label scan, check backend readiness, or browse recent reports.
          </p>
        </div>
        <Link href="/scan" className="btn-primary">
          <ScanLine className="h-4 w-4" aria-hidden="true" />
          Start New Scan
        </Link>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
          {error} Make sure the FastAPI backend is running on{" "}
          <code className="rounded bg-rose-100 px-1 py-0.5">http://localhost:8000</code>.
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium uppercase tracking-wider">Total Scans</span>
            <History className="h-4 w-4" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-bold text-slate-900">{loading ? "—" : scans.length}</p>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium uppercase tracking-wider">Completed Reports</span>
            <CheckCircle2 className="h-4 w-4 text-forest-700" aria-hidden="true" />
          </div>
          <p className="mt-2 text-3xl font-bold text-forest-900">
            {loading ? "—" : completedCount}
          </p>
        </div>
        <div className="card p-5">
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-xs font-medium uppercase tracking-wider">System Status</span>
            <Activity className="h-4 w-4 text-forest-700" aria-hidden="true" />
          </div>
          {health ? (
            <div className="mt-2 space-y-1 text-xs text-slate-700">
              <p className="text-sm font-semibold text-forest-900 capitalize">
                API: {health.status} (DB: {health.database})
              </p>
              <p>
                Tesseract OCR:{" "}
                <strong className={health.tesseract_available ? "text-emerald-700" : "text-amber-700"}>
                  {health.tesseract_available ? "Available" : "Not installed (manual text works)"}
                </strong>
              </p>
              <p>AI Layer: {health.ai_provider}</p>
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-500">Checking...</p>
          )}
        </div>
      </div>

      {/* Recent Scans */}
      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Recent Scans</h2>
          <Link href="/history" className="text-xs font-medium text-forest-700 hover:underline">
            View all
          </Link>
        </div>
        {scans.length === 0 ? (
          <div className="mt-4 rounded-lg border border-dashed border-surface-border bg-forest-50/40 p-6 text-center">
            <p className="text-sm text-slate-600">No scans yet. Upload a label or try a sample.</p>
            <Link href="/scan" className="btn-primary mt-3">
              Scan Your First Label
            </Link>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-surface-border">
            {scans.slice(0, 5).map((scan) => (
              <Link
                key={scan.id}
                href={`/scan/${scan.id}`}
                className="flex flex-wrap items-center justify-between gap-2 py-3 transition hover:bg-forest-50/50 rounded-lg px-2 -mx-2"
              >
                <div>
                  <p className="font-medium text-slate-900">
                    {scan.product_name_hint || "Untitled Food Label"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {scan.brand_hint ? `${scan.brand_hint} • ` : ""}
                    {formatDate(scan.created_at)}
                    {scan.ocr_confidence !== null && scan.ocr_confidence !== undefined
                      ? ` • OCR ${scan.ocr_confidence}%`
                      : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={scan.status} />
                  <ArrowRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Quick Knowledge Base Lookup */}
      <section className="card p-5 sm:p-6">
        <h2 className="text-base font-semibold text-slate-900">
          Ingredient &amp; Additive Knowledge Lookup
        </h2>
        <p className="mt-1 text-xs text-slate-600">
          Search common names, aliases, INS numbers, or E-codes (e.g., <code>E211</code>,{" "}
          <code>INS 322</code>, <code>Maida</code>, <code>Sucralose</code>).
        </p>
        <form onSubmit={handleIngredientSearch} className="mt-3 flex gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search ingredient or code..."
              aria-label="Search ingredient or code"
              className="input-field pl-9"
            />
          </div>
          <button type="submit" className="btn-secondary">
            Search
          </button>
        </form>
        {ingredients.length > 0 && (
          <div className="mt-4 space-y-2.5">
            {ingredients.map((ing) => (
              <div key={ing.id} className="rounded-lg border border-surface-border p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{ing.canonical_name}</span>
                  <span className="rounded bg-forest-100 px-2 py-0.5 text-xs font-medium text-forest-900">
                    {ing.function}
                  </span>
                </div>
                <p className="mt-1 text-sm text-slate-700">{ing.description}</p>
                <p className="mt-1.5 text-[11px] text-slate-500">
                  Aliases: {ing.aliases.map((a) => a.alias).join(", ") || "—"} • Reviewed:{" "}
                  {formatDate(ing.last_reviewed)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
