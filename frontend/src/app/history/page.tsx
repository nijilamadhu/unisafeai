"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, GitCompare, History, ScanLine, Search, Trash2 } from "lucide-react";
import { ConfidenceBar } from "@/components/ui/ConfidenceBar";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonList } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/utils";
import type { ScanListItem } from "@/types";

type FilterStatus = "all" | "completed" | "draft" | "failed";

export default function HistoryPage() {
  const [scans, setScans] = useState<ScanListItem[]>([]);
  const [filter, setFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState<FilterStatus>("all");
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<ScanListItem | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteScan(deleteTarget.id);
      setScans((prev) => prev.filter((s) => s.id !== deleteTarget.id));
      toast.success("Scan deleted.");
      setDeleteTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed.");
    } finally {
      setDeleting(false);
    }
  };

  const counts = useMemo(() => {
    return {
      all: scans.length,
      completed: scans.filter((s) => s.status === "completed").length,
      draft: scans.filter((s) =>
        ["uploaded", "extracting", "extracted", "text_corrected"].includes(s.status)
      ).length,
      failed: scans.filter((s) => ["ocr_failed", "analysis_failed"].includes(s.status)).length,
    };
  }, [scans]);

  const filtered = useMemo(() => {
    return scans.filter((s) => {
      if (statusFilter === "completed" && s.status !== "completed") return false;
      if (
        statusFilter === "draft" &&
        !["uploaded", "extracting", "extracted", "text_corrected"].includes(s.status)
      ) {
        return false;
      }
      if (statusFilter === "failed" && !["ocr_failed", "analysis_failed"].includes(s.status)) {
        return false;
      }
      const q = filter.trim().toLowerCase();
      if (!q) return true;
      return (
        (s.product_name_hint || "").toLowerCase().includes(q) ||
        (s.brand_hint || "").toLowerCase().includes(q) ||
        (s.extracted_barcode || "").includes(q)
      );
    });
  }, [scans, filter, statusFilter]);

  return (
    <div className="space-y-6 animate-fade-in-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="section-eyebrow">Archive</p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Scan History
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            All saved label scans owned by your account. Delete any scan and its image anytime.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {counts.completed >= 2 && (
            <Link href="/compare" className="btn-secondary">
              <GitCompare className="h-4 w-4" aria-hidden="true" />
              Compare
            </Link>
          )}
          <Link href="/scan" className="btn-primary">
            <ScanLine className="h-4 w-4" aria-hidden="true" />
            New Scan
          </Link>
        </div>
      </div>

      {/* Search + Status Filters */}
      <div className="card space-y-3 p-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter by product name, brand, or barcode..."
            aria-label="Filter scans"
            className="input-field pl-10"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { key: "all", label: `All (${counts.all})` },
              { key: "completed", label: `Completed (${counts.completed})` },
              { key: "draft", label: `In Review (${counts.draft})` },
              { key: "failed", label: `Failed (${counts.failed})` },
            ] as const
          ).map((pill) => (
            <button
              key={pill.key}
              type="button"
              onClick={() => setStatusFilter(pill.key)}
              className={`pill-tab border ${
                statusFilter === pill.key
                  ? "border-forest-900 bg-forest-900 text-white"
                  : "border-surface-border bg-white text-slate-600 hover:bg-forest-50"
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* List Card */}
      <div className="card overflow-hidden">
        {loading ? (
          <SkeletonList rows={5} />
        ) : scans.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={History}
              title="Your scan archive is empty"
              description="Once you scan or paste a food label, every report will be saved here for easy lookup and comparison."
              action={
                <Link href="/scan" className="btn-primary text-xs">
                  <ScanLine className="h-3.5 w-3.5" aria-hidden="true" />
                  Scan Your First Label
                </Link>
              }
            />
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Search}
              title="No matching scans"
              description="Try clearing your search query or switching status filters."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setFilter("");
                    setStatusFilter("all");
                  }}
                  className="btn-secondary text-xs"
                >
                  Reset Filters
                </button>
              }
            />
          </div>
        ) : (
          <ul className="divide-y divide-surface-border">
            {filtered.map((scan) => (
              <li
                key={scan.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-forest-50/40"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/scan/${scan.id}`}
                    className="block truncate text-sm font-bold text-slate-900 hover:text-forest-800 hover:underline"
                  >
                    {scan.product_name_hint || "Untitled Food Label"}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                    {scan.brand_hint && <span>{scan.brand_hint}</span>}
                    <span>{formatDate(scan.created_at)}</span>
                    {scan.extracted_barcode && (
                      <span className="rounded bg-sage-100 px-1.5 py-0.5 font-mono text-[11px] text-slate-600">
                        {scan.extracted_barcode}
                      </span>
                    )}
                    {scan.ocr_confidence !== null && scan.ocr_confidence !== undefined && (
                      <ConfidenceBar value={scan.ocr_confidence} size="xs" />
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={scan.status} size="xs" />
                  <Link href={`/scan/${scan.id}`} className="btn-secondary px-3 py-1.5 text-xs">
                    Open
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(scan)}
                    aria-label={`Delete ${scan.product_name_hint || "scan"}`}
                    className="rounded-xl border border-surface-border p-2 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete this scan?"
        description={`Permanently delete "${deleteTarget?.product_name_hint || "Untitled Food Label"}" and any uploaded image? This action cannot be undone.`}
        confirmLabel="Delete Permanently"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
