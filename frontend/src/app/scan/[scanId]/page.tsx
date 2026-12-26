"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  Copy,
  Download,
  FileCheck2,
  FileEdit,
  Loader2,
  Play,
  Printer,
  Save,
  Trash2,
} from "lucide-react";
import { AnalysisReportView } from "@/components/analysis/AnalysisReportView";
import { ConfidenceBar } from "@/components/ui/ConfidenceBar";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { SkeletonCard } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { WorkflowStepper } from "@/components/ui/WorkflowStepper";
import { api } from "@/lib/api";
import type { BarcodeLookupResult, Scan, ScanReport } from "@/types";

export default function ScanDetailPage() {
  const params = useParams<{ scanId: string }>();
  const router = useRouter();
  const scanId = params.scanId;

  const [scan, setScan] = useState<Scan | null>(null);
  const [report, setReport] = useState<ScanReport | null>(null);
  const [activeTab, setActiveTab] = useState<"report" | "editor">("editor");
  const [editedText, setEditedText] = useState("");
  const [productName, setProductName] = useState("");
  const [brand, setBrand] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [analysing, setAnalysing] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [barcodeRef, setBarcodeRef] = useState<BarcodeLookupResult | null>(null);
  const [lookingUpBarcode, setLookingUpBarcode] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadScan = useCallback(async () => {
    try {
      const data = await api.getScan(scanId);
      setScan(data);
      setEditedText(data.corrected_text ?? data.original_ocr_text ?? "");
      setProductName(data.product_name_hint ?? "");
      setBrand(data.brand_hint ?? "");
      if (data.status === "completed") {
        const rep = await api.getReport(scanId);
        setReport(rep);
        setActiveTab("report");
      } else {
        setActiveTab("editor");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load scan.");
    } finally {
      setLoading(false);
    }
  }, [scanId]);

  useEffect(() => {
    loadScan();
  }, [loadScan]);

  // Poll while OCR extraction is running asynchronously
  useEffect(() => {
    if (!scan || scan.status !== "extracting") return;
    const timer = setInterval(async () => {
      try {
        const updated = await api.getScan(scanId);
        setScan(updated);
        if (updated.status !== "extracting") {
          setEditedText(updated.corrected_text ?? updated.original_ocr_text ?? "");
          clearInterval(timer);
        }
      } catch {
        clearInterval(timer);
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [scan, scanId]);

  const handleSaveText = async () => {
    if (!editedText.trim()) {
      toast.error("Extracted text cannot be empty.");
      return;
    }
    setSaving(true);
    try {
      const updated = await api.saveText(scanId, {
        corrected_text: editedText,
        product_name_hint: productName.trim() || undefined,
        brand_hint: brand.trim() || undefined,
      });
      setScan(updated);
      toast.success("Corrected text saved.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to save text.");
    } finally {
      setSaving(false);
    }
  };

  const handleAnalyse = async () => {
    if (!editedText.trim()) {
      toast.error("Add or extract label text before running analysis.");
      return;
    }
    setAnalysing(true);
    setError(null);
    try {
      await api.saveText(scanId, {
        corrected_text: editedText,
        product_name_hint: productName.trim() || undefined,
        brand_hint: brand.trim() || undefined,
      });
      const rep = await api.analyseScan(scanId);
      setReport(rep);
      const updated = await api.getScan(scanId);
      setScan(updated);
      setActiveTab("report");
      toast.success("Analysis report ready.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Analysis failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      setAnalysing(false);
    }
  };

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      await api.deleteScan(scanId);
      toast.success("Scan deleted.");
      router.push("/history");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete scan.");
      setDeleting(false);
      setConfirmDeleteOpen(false);
    }
  };

  const handleLookupBarcode = async () => {
    if (!report?.extracted_barcode) return;
    setLookingUpBarcode(true);
    try {
      const res = await api.lookupBarcode(report.extracted_barcode);
      setBarcodeRef(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Barcode lookup failed.");
    } finally {
      setLookingUpBarcode(false);
    }
  };

  const handleCopySummary = async () => {
    if (!report) return;
    const summaryText = [
      `${report.product_name}${report.brand ? ` (${report.brand})` : ""}`,
      report.ai_explanation?.summary || "",
      report.allergen_text ? `Allergens: ${report.allergen_text}` : "",
      `Matched ingredients: ${report.matched_ingredients.length} | Unknown: ${report.unknown_ingredients.length}`,
    ]
      .filter(Boolean)
      .join("\n\n");
    try {
      await navigator.clipboard.writeText(summaryText);
      toast.success("Summary copied to clipboard.");
    } catch {
      toast.error("Could not copy summary.");
    }
  };

  const handleExportJson = () => {
    if (!report) return;
    try {
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const slug = (report.product_name || "label-report")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      a.download = `${slug || "label-report"}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Report exported as JSON.");
    } catch {
      toast.error("Could not export JSON.");
    }
  };

  const modifiedLineCount = (() => {
    if (!scan?.original_ocr_text) return 0;
    const orig = scan.original_ocr_text.split(/\r?\n/);
    const curr = editedText.split(/\r?\n/);
    const maxLen = Math.max(orig.length, curr.length);
    let diff = 0;
    for (let i = 0; i < maxLen; i += 1) {
      if ((orig[i] ?? "").trim() !== (curr[i] ?? "").trim()) diff += 1;
    }
    return diff;
  })();

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="skeleton h-10 w-64" />
        <div className="skeleton h-16 w-full rounded-2xl" />
        <SkeletonCard lines={5} />
        <SkeletonCard lines={4} />
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm font-medium text-rose-800">{error || "Scan not found."}</p>
        <Link href="/dashboard" className="btn-secondary mt-4">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  const currentStep: 2 | 3 = report ? 3 : 2;
  const lineCount = editedText ? editedText.split(/\r?\n/).length : 0;

  return (
    <div className="space-y-6 animate-fade-in-up">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/history"
            className="btn-secondary h-10 w-10 shrink-0 p-0"
            aria-label="Back to history"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div className="min-w-0">
            <h1 className="truncate text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              {productName || "Label Text Review & Report"}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2.5 text-xs text-slate-500">
              <StatusBadge status={scan.status} size="xs" />
              {scan.ocr_confidence !== null && scan.ocr_confidence !== undefined && (
                <ConfidenceBar value={scan.ocr_confidence} label="OCR" size="xs" />
              )}
              {scan.product_id && (
                <Link
                  href={`/products/${scan.product_id}`}
                  className="font-semibold text-forest-700 hover:underline"
                >
                  View product record
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {report && (
            <>
              <button type="button" onClick={handleCopySummary} className="btn-secondary px-3 py-2 text-xs">
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Copy</span>
              </button>
              <button type="button" onClick={handleExportJson} className="btn-secondary px-3 py-2 text-xs">
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">JSON</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn-secondary px-3 py-2 text-xs"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Print / PDF</span>
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setConfirmDeleteOpen(true)}
            className="btn-secondary px-3 py-2 text-xs text-rose-700 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-800"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Delete</span>
          </button>
        </div>
      </div>

      <WorkflowStepper currentStep={currentStep} />

      {scan.status === "extracting" && (
        <div className="card flex items-center gap-3 border-sky-200 bg-sky-50 p-4 text-sm font-medium text-sky-900">
          <Loader2 className="h-4 w-4 animate-spin shrink-0" aria-hidden="true" />
          Running image preprocessing and OCR extraction. This page updates automatically...
        </div>
      )}

      {scan.error_message && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p>{scan.error_message}</p>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900"
        >
          {error}
        </div>
      )}

      {/* Smart View Switcher when a Report exists */}
      {report && (
        <div className="inline-flex rounded-2xl border border-surface-border bg-white p-1 shadow-sm no-print">
          <button
            type="button"
            onClick={() => setActiveTab("report")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === "report"
                ? "bg-forest-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-forest-50 hover:text-forest-900"
            }`}
          >
            <FileCheck2 className="h-4 w-4" aria-hidden="true" />
            Analysis Report
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("editor")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm ${
              activeTab === "editor"
                ? "bg-forest-900 text-white shadow-sm"
                : "text-slate-600 hover:bg-forest-50 hover:text-forest-900"
            }`}
          >
            <FileEdit className="h-4 w-4" aria-hidden="true" />
            Review &amp; Edit Text
          </button>
        </div>
      )}

      {/* Editor View */}
      {(!report || activeTab === "editor") && (
        <section className="card p-5 sm:p-6 no-print">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Review &amp; Correct Extracted Text
              </h2>
              <p className="mt-0.5 text-xs text-slate-600">
                Raw OCR output is preserved separately. Correct typos, decimal points, or
                INS/E-codes before running analysis.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {scan.original_ocr_text && modifiedLineCount > 0 && (
                <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-800 dark:border-indigo-500/30 dark:bg-indigo-500/15 dark:text-indigo-200">
                  {modifiedLineCount} {modifiedLineCount === 1 ? "line" : "lines"} edited vs raw OCR
                </span>
              )}
              <span className="font-mono text-[11px] text-slate-400">
                {lineCount} lines • {editedText.length} chars
              </span>
            </div>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="review-product-name"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Product name
              </label>
              <input
                id="review-product-name"
                type="text"
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                className="input-field"
              />
            </div>
            <div>
              <label
                htmlFor="review-brand"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Brand
              </label>
              <input
                id="review-brand"
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className={`mt-4 grid gap-4 ${scan.original_ocr_text ? "lg:grid-cols-2" : ""}`}>
            <div>
              <label
                htmlFor="corrected-text"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Editable label text
              </label>
              <textarea
                id="corrected-text"
                rows={12}
                value={editedText}
                onChange={(e) => setEditedText(e.target.value)}
                placeholder="Extracted OCR text will appear here. You can also paste or type label text directly."
                className="input-field font-mono text-xs leading-relaxed"
              />
            </div>

            {scan.original_ocr_text && (
              <div>
                <p className="mb-1.5 text-xs font-semibold text-slate-500">
                  Original raw OCR text <span className="font-normal">(read-only)</span>
                </p>
                <pre className="h-[268px] overflow-auto whitespace-pre-wrap rounded-xl border border-surface-border bg-sage-50 p-3.5 font-mono text-xs leading-relaxed text-slate-600">
                  {scan.original_ocr_text}
                </pre>
              </div>
            )}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={handleSaveText}
              disabled={saving || analysing}
              className="btn-secondary"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="h-4 w-4" aria-hidden="true" />
              )}
              Save Corrections
            </button>
            <button type="button" onClick={handleAnalyse} disabled={analysing} className="btn-primary px-5">
              {analysing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Analysing...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  {report ? "Re-run Analysis" : "Run Analysis & Generate Report"}
                </>
              )}
            </button>
          </div>
        </section>
      )}

      {/* Report View */}
      {report && activeTab === "report" && (
        <AnalysisReportView
          report={report}
          barcodeRef={barcodeRef}
          onLookupBarcode={handleLookupBarcode}
          lookingUpBarcode={lookingUpBarcode}
        />
      )}

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Delete this scan?"
        description="This permanently removes the scan record, extracted text, analysis report, and any uploaded label photo."
        confirmLabel="Delete Permanently"
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
}
