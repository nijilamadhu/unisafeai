"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, GitCompare, Loader2, ScanLine } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { ComparisonResponse, ScanListItem } from "@/types";

export default function ComparePage() {
  const [completedScans, setCompletedScans] = useState<ScanListItem[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [comparison, setComparison] = useState<ComparisonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);

  useEffect(() => {
    api
      .getHistory()
      .then((list) => setCompletedScans(list.filter((s) => s.status === "completed")))
      .catch((err) => toast.error(err instanceof Error ? err.message : "Could not load scans."))
      .finally(() => setLoading(false));
  }, []);

  const toggleScan = (id: string) => {
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) {
        toast.info("Select up to 4 scans to compare side by side.");
        return prev;
      }
      return [...prev, id];
    });
  };

  const runComparison = async () => {
    if (selectedIds.length < 2) {
      toast.error("Select at least 2 completed scans to compare.");
      return;
    }
    setComparing(true);
    try {
      const res = await api.createComparison("Side-by-Side Comparison", selectedIds);
      setComparison(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Comparison failed.");
    } finally {
      setComparing(false);
    }
  };

  const allNutrients = useMemo(
    () =>
      Array.from(
        new Set(
          (comparison?.items || []).flatMap((item) => item.nutrition_facts.map((n) => n.nutrient))
        )
      ),
    [comparison]
  );

  // Detect basis mismatch across compared items (e.g., per 100g vs per 100ml)
  const basisSet = useMemo(() => {
    const s = new Set<string>();
    (comparison?.items || []).forEach((item) => {
      item.nutrition_facts.forEach((n) => s.add(n.basis.toLowerCase()));
    });
    return Array.from(s);
  }, [comparison]);

  const hasBasisMismatch = basisSet.length > 1;

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div>
        <p className="section-eyebrow">Side-by-Side</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Compare Products
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Select 2 to 4 completed scans to compare declared nutrition values and ingredient counts
          side by side. Always verify bases (e.g. per 100g vs per 100ml).
        </p>
      </div>

      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-slate-900">Select Completed Scans</h2>
          <span className="rounded-full border border-surface-border bg-sage-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-slate-600">
            {selectedIds.length} / 4 selected
          </span>
        </div>

        {loading ? (
          <div className="mt-4">
            <SkeletonCard lines={3} />
          </div>
        ) : completedScans.length < 2 ? (
          <div className="mt-4">
            <EmptyState
              icon={GitCompare}
              title="At least 2 completed reports needed"
              description="Complete analysis on two or more food labels to unlock side-by-side comparison."
              action={
                <Link href="/scan" className="btn-primary text-xs">
                  <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
                  Create Another Scan
                </Link>
              }
            />
          </div>
        ) : (
          <>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {completedScans.map((scan) => {
                const checked = selectedIds.includes(scan.id);
                return (
                  <button
                    key={scan.id}
                    type="button"
                    onClick={() => toggleScan(scan.id)}
                    aria-pressed={checked}
                    className={`flex items-center justify-between gap-3 rounded-2xl border p-4 text-left transition-all ${
                      checked
                        ? "border-forest-700 bg-forest-50/80 shadow-sm ring-1 ring-forest-600/20"
                        : "border-surface-border bg-white hover:border-forest-200 hover:bg-sage-50/60"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold text-slate-900">
                        {scan.product_name_hint || "Untitled Food Label"}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {scan.brand_hint || "Unbranded"} • {formatDate(scan.created_at)}
                      </p>
                    </div>
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${
                        checked
                          ? "border-forest-900 bg-forest-900 text-white"
                          : "border-sage-300 bg-white"
                      }`}
                    >
                      {checked && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-surface-border pt-4">
              {selectedIds.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedIds([]);
                    setComparison(null);
                  }}
                  className="btn-ghost text-xs text-slate-500"
                >
                  Clear selection
                </button>
              ) : (
                <p className="text-xs text-slate-500">Pick 2 to 4 products above.</p>
              )}
              <button
                type="button"
                onClick={runComparison}
                disabled={comparing || selectedIds.length < 2}
                className="btn-primary px-5"
              >
                {comparing ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <GitCompare className="h-4 w-4" aria-hidden="true" />
                )}
                Compare Selected ({selectedIds.length})
              </button>
            </div>
          </>
        )}
      </section>

      {comparison && (
        <section className="card overflow-hidden">
          <div className="border-b border-surface-border bg-sage-50/70 px-5 py-4 sm:px-6">
            <h2 className="text-base font-bold text-slate-900">{comparison.title}</h2>
            <p className="text-xs text-slate-500">
              Declared package values shown directly with unit and basis.
            </p>
            {hasBasisMismatch && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
                <span>
                  Different measurement bases detected ({basisSet.join(", ")}). Values on different
                  bases are not directly comparable—check units carefully.
                </span>
              </div>
            )}
          </div>

          <div className="overflow-x-auto p-5 sm:p-6">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b-2 border-forest-950/15 text-xs uppercase tracking-wider text-slate-500">
                  <th className="pb-3 pr-4 font-bold">Metric</th>
                  {comparison.items.map((item) => (
                    <th key={item.scan_id} className="pb-3 pr-4">
                      <Link
                        href={`/scan/${item.scan_id}`}
                        className="font-extrabold normal-case text-slate-900 hover:text-forest-800 hover:underline"
                      >
                        {item.product_name}
                      </Link>
                      {item.brand && (
                        <span className="block text-[11px] font-medium normal-case text-slate-500">
                          {item.brand}
                        </span>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-border">
                <tr className="bg-sage-50/40">
                  <td className="py-3 pr-4 text-xs font-bold text-slate-700">Parsed Ingredients</td>
                  {comparison.items.map((item) => (
                    <td key={item.scan_id} className="py-3 pr-4 text-xs tabular-nums">
                      <span className="font-bold text-slate-900">{item.ingredient_count}</span> total
                      {item.unknown_count > 0 ? (
                        <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-900">
                          {item.unknown_count} unknown
                        </span>
                      ) : (
                        <span className="ml-1.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800">
                          all matched
                        </span>
                      )}
                    </td>
                  ))}
                </tr>

                {allNutrients.map((nutrient) => {
                  const vals = comparison.items.map(
                    (i) => i.nutrition_facts.find((n) => n.nutrient === nutrient)?.amount ?? null
                  );
                  const numericVals = vals.filter((v): v is number => v !== null);
                  const maxVal = numericVals.length > 0 ? Math.max(...numericVals) : 0;

                  return (
                    <tr key={nutrient} className="hover:bg-forest-50/30">
                      <td className="py-3 pr-4 text-xs font-semibold text-slate-800">{nutrient}</td>
                      {comparison.items.map((item) => {
                        const nf = item.nutrition_facts.find((n) => n.nutrient === nutrient);
                        const pct =
                          nf && maxVal > 0 && !hasBasisMismatch
                            ? Math.max(nf.amount === 0 ? 0 : 6, Math.round((nf.amount / maxVal) * 100))
                            : 0;
                        return (
                          <td key={item.scan_id} className="py-3 pr-4 align-middle">
                            {nf ? (
                              <div className="space-y-1">
                                <div className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                                  {nf.amount} {nf.unit}
                                  <span className="ml-1 font-sans text-[10px] font-normal text-slate-400">
                                    /{nf.basis}
                                  </span>
                                </div>
                                {!hasBasisMismatch && maxVal > 0 && (
                                  <div className="h-1.5 w-28 overflow-hidden rounded-full bg-sage-200/80">
                                    <div
                                      className="h-full rounded-full bg-forest-600 transition-all duration-500"
                                      style={{ width: `${pct}%` }}
                                    />
                                  </div>
                                )}
                              </div>
                            ) : (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
