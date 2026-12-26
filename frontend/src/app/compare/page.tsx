"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { GitCompare, Loader2 } from "lucide-react";
import { api } from "@/lib/api";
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

  const allNutrients = Array.from(
    new Set(
      (comparison?.items || []).flatMap((item) => item.nutrition_facts.map((n) => n.nutrient))
    )
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Compare Products</h1>
        <p className="text-sm text-slate-600">
          Select 2 to 4 completed scans to compare declared nutrition values and ingredient counts
          side by side (always check bases like per 100g vs per 100ml).
        </p>
      </div>

      <section className="card p-5">
        <h2 className="text-sm font-semibold text-slate-900">Select Completed Scans</h2>
        {loading ? (
          <div className="py-6 text-sm text-slate-500 flex items-center">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Loading...
          </div>
        ) : completedScans.length < 2 ? (
          <p className="mt-2 text-sm text-slate-600">
            You need at least 2 completed scan reports to compare.{" "}
            <Link href="/scan" className="text-forest-700 font-medium hover:underline">
              Create another scan
            </Link>
            .
          </p>
        ) : (
          <>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {completedScans.map((scan) => {
                const checked = selectedIds.includes(scan.id);
                return (
                  <label
                    key={scan.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 transition ${
                      checked
                        ? "border-forest-700 bg-forest-50"
                        : "border-surface-border hover:bg-slate-50"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleScan(scan.id)}
                      className="h-4 w-4 accent-forest-800"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">
                        {scan.product_name_hint || "Untitled Food Label"}
                      </p>
                      <p className="text-xs text-slate-500">{scan.brand_hint || "—"}</p>
                    </div>
                  </label>
                );
              })}
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={runComparison}
                disabled={comparing || selectedIds.length < 2}
                className="btn-primary"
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
        <section className="card overflow-x-auto p-5">
          <h2 className="mb-4 text-base font-semibold text-slate-900">{comparison.title}</h2>
          <table className="w-full min-w-[560px] text-left text-sm">
            <thead>
              <tr className="border-b border-surface-border text-xs uppercase tracking-wider text-slate-500">
                <th className="pb-3 pr-4">Metric</th>
                {comparison.items.map((item) => (
                  <th key={item.scan_id} className="pb-3 pr-4 font-semibold text-slate-900">
                    {item.product_name}
                    {item.brand && (
                      <span className="block text-[11px] font-normal normal-case text-slate-500">
                        {item.brand}
                      </span>
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-border">
              <tr>
                <td className="py-2.5 pr-4 font-medium text-slate-700">Parsed Ingredients</td>
                {comparison.items.map((item) => (
                  <td key={item.scan_id} className="py-2.5 pr-4 tabular-nums">
                    {item.ingredient_count} ({item.unknown_count} unknown)
                  </td>
                ))}
              </tr>
              {allNutrients.map((nutrient) => (
                <tr key={nutrient}>
                  <td className="py-2.5 pr-4 font-medium text-slate-700">{nutrient}</td>
                  {comparison.items.map((item) => {
                    const nf = item.nutrition_facts.find((n) => n.nutrient === nutrient);
                    return (
                      <td key={item.scan_id} className="py-2.5 pr-4 tabular-nums text-slate-800">
                        {nf ? `${nf.amount} ${nf.unit} / ${nf.basis}` : "—"}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  );
}
