"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  Loader2,
  Play,
  Save,
  Trash2,
} from "lucide-react";
import { AnalysisReportView } from "@/components/analysis/AnalysisReportView";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { api } from "@/lib/api";
import type { BarcodeLookupResult, Scan, ScanReport } from "@/types";

export default function ScanDetailPage() {
  const params = useParams<{ scanId: string }>();
  const router = useRouter();
  const scanId = params.scanId;

  const [scan, setScan] = useState<Scan | null>(null);
  const [report, setReport] = useState<ScanReport | null>(null);
  const [editedText, setEditedText] = useState("");
  const [productName, setProductName] = useState("");
  const [brand, setBrand] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [analysing, setAnalysing] = useState(false);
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
      toast.success("Analysis report ready.");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Analysis failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      setAnalysing(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm("Delete this scan and its uploaded image permanently?")) return;
    try {
      await api.deleteScan(scanId);
      toast.success("Scan deleted.");
      router.push("/history");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not delete scan.");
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 text-sm text-slate-600">
        <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
        Loading scan...
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="card p-6 text-center">
        <p className="text-sm text-rose-800">{error || "Scan not found."}</p>
        <Link href="/dashboard" className="btn-secondary mt-4">
          Back to Dashboard
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/history" className="btn-secondary px-2.5 py-2" aria-label="Back to history">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </Link>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {productName || "Label Text Review & Report"}
            </h1>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <StatusBadge status={scan.status} />
              {scan.ocr_confidence !== null && scan.ocr_confidence !== undefined && (
                <span>OCR confidence: {scan.ocr_confidence}%</span>
              )}
              {scan.product_id && (
                <Link href={`/products/${scan.product_id}`} className="text-forest-700 hover:underline">
                  View product record
                </Link>
              )}
            </div>
          </div>
        </div>
        <button type="button" onClick={handleDelete} className="btn-secondary text-rose-700 hover:bg-rose-50">
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Delete Scan
        </button>
      </div>

      {scan.status === "extracting" && (
        <div className="card flex items-center gap-3 border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          Running image preprocessing and OCR extraction. This page updates automatically...
        </div>
      )}

      {scan.error_message && (
        <div role="alert" className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p>{scan.error_message}</p>
        </div>
      )}

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900">
          {error}
        </div>
      )}

      {/* Text Review & Manual Correction Card */}
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Review &amp; Correct Extracted Text
            </h2>
            <p className="text-xs text-slate-600">
              Raw OCR output is preserved separately. Correct typos, decimal points, or INS/E-codes
              before running analysis.
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="review-product-name" className="mb-1 block text-xs font-medium text-slate-700">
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
            <label htmlFor="review-brand" className="mb-1 block text-xs font-medium text-slate-700">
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

        <div className="mt-4">
          <label htmlFor="corrected-text" className="mb-1.5 block text-xs font-medium text-slate-700">
            Editable label text
          </label>
          <textarea
            id="corrected-text"
            rows={10}
            value={editedText}
            onChange={(e) => setEditedText(e.target.value)}
            placeholder="Extracted OCR text will appear here. You can also paste or type label text directly."
            className="input-field font-mono text-xs leading-relaxed"
          />
        </div>

        {scan.original_ocr_text && scan.corrected_text && scan.original_ocr_text !== scan.corrected_text && (
          <details className="mt-3 rounded-lg border border-surface-border bg-slate-50 p-3 text-xs">
            <summary className="cursor-pointer font-medium text-slate-700">
              View original raw OCR text
            </summary>
            <pre className="mt-2 whitespace-pre-wrap font-mono text-[11px] text-slate-600">
              {scan.original_ocr_text}
            </pre>
          </details>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={handleSaveText} disabled={saving || analysing} className="btn-secondary">
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
            Save Corrections
          </button>
          <button type="button" onClick={handleAnalyse} disabled={analysing} className="btn-primary">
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

      {/* Structured Analysis Report */}
      {report && (
        <AnalysisReportView
          report={report}
          barcodeRef={barcodeRef}
          onLookupBarcode={handleLookupBarcode}
          lookingUpBarcode={lookingUpBarcode}
        />
      )}
    </div>
  );
}
