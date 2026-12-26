"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, Loader2, ScanLine, Trash2 } from "lucide-react";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { ScanListItem } from "@/types";

export default function HistoryPage() {
  const [scans, setScans] = useState<ScanListItem[]>([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);

  const loadHistory = async () => {
    try {
      const data = await api.getHistory();
      setScans(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load scan history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const handleDelete = async (id: string) => {
    if (!confirm("Permanently delete this scan and any uploaded image?")) return;
    try {
      await api.deleteScan(id);
      setScans((prev) => prev.filter((s) => s.id !== id));
      toast.success("Scan deleted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  const filtered = scans.filter((s) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      (s.product_name_hint || "").toLowerCase().includes(q) ||
      (s.brand_hint || "").toLowerCase().includes(q) ||
      (s.extracted_barcode || "").includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Scan History</h1>
          <p className="text-sm text-slate-600">
            All saved label scans owned by your account. You can delete any scan at any time.
          </p>
        </div>
        <Link href="/scan" className="btn-primary">
          <ScanLine className="h-4 w-4" aria-hidden="true" />
          New Scan
        </Link>
      </div>

      <div className="card p-4">
        <input
          type="search"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter by product name, brand, or barcode..."
          aria-label="Filter scans"
          className="input-field"
        />
      </div>

      <div className="card overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
            Loading history...
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-600">No matching scans found.</p>
          </div>
        ) : (
          <ul className="divide-y divide-surface-border">
            {filtered.map((scan) => (
              <li
                key={scan.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 hover:bg-forest-50/40"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/scan/${scan.id}`}
                    className="font-semibold text-slate-900 hover:text-forest-800 hover:underline"
                  >
                    {scan.product_name_hint || "Untitled Food Label"}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {scan.brand_hint ? `${scan.brand_hint} • ` : ""}
                    {formatDate(scan.created_at)}
                    {scan.extracted_barcode ? ` • Barcode ${scan.extracted_barcode}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={scan.status} />
                  <Link href={`/scan/${scan.id}`} className="btn-secondary px-3 py-1.5 text-xs">
                    Open
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleDelete(scan.id)}
                    aria-label="Delete scan"
                    className="rounded-lg border border-surface-border p-2 text-slate-500 transition hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
