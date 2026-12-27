"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import imageCompression from "browser-image-compression";
import { toast } from "sonner";
import {
  Camera,
  CheckCircle2,
  ClipboardPaste,
  FileText,
  FlaskConical,
  ImagePlus,
  Lightbulb,
  Loader2,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { WorkflowStepper } from "@/components/ui/WorkflowStepper";
import { api } from "@/lib/api";
import { SAMPLE_LABELS, formatBytes } from "@/lib/utils";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

function ScanPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<"upload" | "manual">("upload");
  const [productName, setProductName] = useState("");
  const [brand, setBrand] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [manualText, setManualText] = useState("");
  const [activeSampleId, setActiveSampleId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [progressMsg, setProgressMsg] = useState<string | null>(null);
  const [progressStep, setProgressStep] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const sampleIdx = searchParams.get("sample");
    if (sampleIdx !== null) {
      const idx = Number.parseInt(sampleIdx, 10);
      if (!Number.isNaN(idx) && SAMPLE_LABELS[idx]) {
        const s = SAMPLE_LABELS[idx];
        setMode("manual");
        setProductName(s.name);
        setBrand(s.brand);
        setManualText(s.text);
        setActiveSampleId(s.id);
      }
    }
  }, [searchParams]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileSelected = (file: File | undefined) => {
    setError(null);
    if (!file) return;
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Please select a JPEG, PNG, or WebP image.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("File exceeds the 10 MB upload limit.");
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    handleFileSelected(file);
  };

  const clearFile = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError("Choose or capture a food-label photo first.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      setProgressStep(1);
      setProgressMsg("Creating scan record...");
      const scan = await api.createScan({
        product_name_hint: productName.trim() || undefined,
        brand_hint: brand.trim() || undefined,
      });

      setProgressStep(2);
      setProgressMsg("Optimising image for OCR...");
      let uploadFile: File = selectedFile;
      if (selectedFile.size > 2 * 1024 * 1024) {
        const compressed = await imageCompression(selectedFile, {
          maxSizeMB: 2,
          maxWidthOrHeight: 2400,
          useWebWorker: true,
        });
        uploadFile = new File([compressed], selectedFile.name, {
          type: compressed.type || selectedFile.type,
        });
      }

      setProgressStep(3);
      setProgressMsg("Uploading image securely...");
      await api.uploadImage(scan.id, uploadFile);

      setProgressStep(4);
      setProgressMsg("Starting OCR text extraction...");
      const job = await api.startExtract(scan.id);
      if (job.status === "ocr_failed") {
        toast.warning(job.message);
      } else {
        toast.success("Image uploaded. Redirecting to text review...");
      }
      router.push(`/scan/${scan.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upload failed.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
      setProgressMsg(null);
      setProgressStep(0);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualText.trim()) {
      setError("Enter or paste food-label text before continuing.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      setProgressStep(1);
      setProgressMsg("Creating scan record...");
      const scan = await api.createScan({
        product_name_hint: productName.trim() || undefined,
        brand_hint: brand.trim() || undefined,
      });
      setProgressStep(2);
      setProgressMsg("Saving label text...");
      await api.saveText(scan.id, {
        corrected_text: manualText.trim(),
        product_name_hint: productName.trim() || undefined,
        brand_hint: brand.trim() || undefined,
      });
      toast.success("Label text saved. Review and run analysis.");
      router.push(`/scan/${scan.id}`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not save label text.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
      setProgressMsg(null);
      setProgressStep(0);
    }
  };

  const loadSample = (sample: (typeof SAMPLE_LABELS)[number]) => {
    setMode("manual");
    setProductName(sample.name);
    setBrand(sample.brand);
    setManualText(sample.text);
    setActiveSampleId(sample.id);
    setError(null);
    toast.success(`Loaded "${sample.name}" sample.`);
  };

  const handlePasteClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim()) {
        toast.info("Clipboard is empty.");
        return;
      }
      setManualText(text);
      setActiveSampleId(null);
      setError(null);
      toast.success("Pasted text from clipboard.");
    } catch {
      toast.error("Clipboard access denied—use Ctrl+V inside the box.");
    }
  };

  const lineCount = manualText ? manualText.split(/\r?\n/).length : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6 animate-fade-in-up">
      <div>
        <p className="section-eyebrow">New Label Scan</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Scan a Food Label
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload a clear photo of the ingredients and nutrition table—or paste text directly to
          verify parsing and ingredient matching.
        </p>
      </div>

      <WorkflowStepper currentStep={1} />

      {/* Segmented Mode Switcher */}
      <div className="inline-flex w-full rounded-2xl border border-surface-border bg-white p-1.5 shadow-sm sm:w-auto">
        <button
          type="button"
          onClick={() => {
            setMode("upload");
            setError(null);
          }}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all sm:flex-none sm:text-sm ${
            mode === "upload"
              ? "bg-forest-900 text-white shadow-sm"
              : "text-slate-600 hover:bg-forest-50 hover:text-forest-900"
          }`}
        >
          <Camera className="h-4 w-4" aria-hidden="true" />
          Photo Upload / Camera
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("manual");
            setError(null);
          }}
          className={`flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all sm:flex-none sm:text-sm ${
            mode === "manual"
              ? "bg-forest-900 text-white shadow-sm"
              : "text-slate-600 hover:bg-forest-50 hover:text-forest-900"
          }`}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          Paste Text / Demo
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900"
        >
          <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {/* Main Form Card */}
      <div className="card p-5 sm:p-7">
        {/* Product Metadata Inputs */}
        <div className="mb-6 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="product-name" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Product name <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="product-name"
              type="text"
              value={productName}
              onChange={(e) => setProductName(e.target.value)}
              placeholder="e.g., Digestive Biscuits"
              className="input-field"
            />
          </div>
          <div>
            <label htmlFor="brand-name" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Brand <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="brand-name"
              type="text"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              placeholder="e.g., Bakery Co."
              className="input-field"
            />
          </div>
        </div>

        {mode === "upload" ? (
          <form onSubmit={handleUploadSubmit} className="space-y-5">
            <input
              ref={fileInputRef}
              id="label-file"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              capture="environment"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
              className="sr-only"
            />

            {!previewUrl ? (
              <label
                htmlFor="label-file"
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                className={`group flex min-h-[240px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all ${
                  dragging
                    ? "border-forest-600 bg-forest-100/70 scale-[1.01]"
                    : "border-sage-300 bg-sage-50/60 hover:border-forest-500 hover:bg-forest-50/60"
                }`}
              >
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white text-forest-800 shadow-sm ring-1 ring-surface-border transition-transform duration-200 group-hover:scale-105">
                  <ImagePlus className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="mt-4 text-sm font-bold text-forest-950">
                  {dragging ? "Drop your label photo here" : "Drop a label photo, tap to browse, or use camera"}
                </span>
                <span className="mt-1 text-xs text-slate-600">
                  JPEG, PNG, or WebP • Max 10 MB • Auto-compressed &amp; stored privately
                </span>
                <span className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-white px-3 py-1 text-[11px] font-semibold text-forest-800 shadow-sm">
                  <Upload className="h-3 w-3" aria-hidden="true" />
                  Select Image
                </span>
              </label>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-surface-border bg-sage-100/60">
                <div className="relative flex items-center justify-center overflow-hidden bg-slate-900/5 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={previewUrl}
                    alt="Selected food label preview"
                    className={`max-h-[380px] w-auto rounded-xl object-contain shadow-sm transition-all duration-300 ${
                      submitting ? "brightness-95" : ""
                    }`}
                  />
                  {submitting && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 z-10 bg-emerald-500/10"
                    >
                      <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_24px_5px_rgba(255,61,127,0.85)] animate-scan-beam" />
                    </div>
                  )}
                  {!submitting && (
                    <button
                      type="button"
                      onClick={clearFile}
                      aria-label="Remove selected image"
                      className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/95 text-slate-700 shadow-md transition hover:bg-rose-50 hover:text-rose-700"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
                {selectedFile && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-border bg-white px-4 py-2.5 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
                      <span className="truncate font-semibold text-slate-800">{selectedFile.name}</span>
                      <span className="text-slate-500">({formatBytes(selectedFile.size)})</span>
                    </div>
                    <label
                      htmlFor="label-file"
                      className="cursor-pointer font-semibold text-forest-700 hover:underline"
                    >
                      Replace photo
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* Photography tips */}
            <div className="grid gap-2 rounded-xl border border-surface-border/80 bg-sage-50/70 p-3.5 text-xs text-slate-600 sm:grid-cols-3">
              <div className="flex items-start gap-2">
                <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-700" aria-hidden="true" />
                <span>Use bright, even light without glare over small numbers.</span>
              </div>
              <div className="flex items-start gap-2">
                <Camera className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-700" aria-hidden="true" />
                <span>Keep the lens parallel and flatten curved pouches.</span>
              </div>
              <div className="flex items-start gap-2">
                <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-forest-700" aria-hidden="true" />
                <span>You&apos;ll inspect and fix OCR text before analysis runs.</span>
              </div>
            </div>

            {submitting && (
              <div className="space-y-2 rounded-xl border border-forest-200 bg-forest-50 p-3.5">
                <div className="flex items-center justify-between text-xs font-semibold text-forest-900">
                  <span className="inline-flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    {progressMsg || "Processing..."}
                  </span>
                  <span className="font-mono">{Math.min(progressStep * 25, 100)}%</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-forest-200/70">
                  <div
                    className="h-full rounded-full bg-forest-700 transition-all duration-300"
                    style={{ width: `${Math.min(progressStep * 25, 100)}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button type="submit" disabled={submitting || !selectedFile} className="btn-primary w-full sm:w-auto px-6">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Uploading...
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    Upload &amp; Extract Text
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="manual-label-text" className="text-xs font-semibold text-slate-700">
                  Label text (ingredients, allergens, nutrition table, claims)
                </label>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handlePasteClipboard}
                    className="inline-flex items-center gap-1 rounded-lg border border-surface-border bg-white px-2.5 py-1 text-[11px] font-semibold text-forest-800 transition hover:bg-forest-50"
                  >
                    <ClipboardPaste className="h-3 w-3" aria-hidden="true" />
                    Paste from clipboard
                  </button>
                  <span className="font-mono text-[11px] text-slate-400">
                    {lineCount} lines • {manualText.length} chars
                  </span>
                </div>
              </div>
              <textarea
                id="manual-label-text"
                rows={11}
                value={manualText}
                onChange={(e) => {
                  setManualText(e.target.value);
                  setActiveSampleId(null);
                }}
                placeholder="Paste ingredients list, nutrition table, allergen line..."
                className="input-field font-mono text-xs leading-relaxed"
              />
            </div>

            {submitting && (
              <div className="flex items-center gap-2 rounded-xl border border-forest-200 bg-forest-50 p-3 text-xs font-semibold text-forest-900">
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                {progressMsg || "Saving label text..."}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              {manualText ? (
                <button
                  type="button"
                  onClick={() => {
                    setManualText("");
                    setProductName("");
                    setBrand("");
                    setActiveSampleId(null);
                  }}
                  className="btn-ghost text-xs text-slate-500"
                >
                  Clear form
                </button>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={submitting || !manualText.trim()}
                className="btn-primary w-full sm:w-auto px-6"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    Saving...
                  </>
                ) : (
                  "Continue to Review & Analyse"
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Demo Samples Selector */}
      <section className="card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
            <FlaskConical className="h-4 w-4 text-forest-700" aria-hidden="true" />
            Load a Demo Sample Label
          </h2>
          <span className="text-[11px] font-medium text-slate-500">One-click test data</span>
        </div>
        <div className="mt-3.5 grid gap-3 sm:grid-cols-3">
          {SAMPLE_LABELS.map((sample) => {
            const isSelected = activeSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => loadSample(sample)}
                className={`rounded-2xl border bg-gradient-to-br p-3.5 text-left transition-all hover:-translate-y-0.5 hover:shadow-card-hover ${
                  sample.accent
                } ${isSelected ? "ring-2 ring-forest-700 ring-offset-1" : ""}`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                    {sample.category}
                  </span>
                  {isSelected && <CheckCircle2 className="h-3.5 w-3.5 text-forest-800" aria-hidden="true" />}
                </div>
                <p className="mt-1 text-xs font-extrabold text-slate-900">{sample.name}</p>
                <p className="mt-0.5 text-[11px] text-slate-600">{sample.brand}</p>
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {sample.highlights.map((h) => (
                    <span
                      key={h}
                      className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700"
                    >
                      {h}
                    </span>
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function ScanPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl space-y-6">
          <div className="skeleton h-8 w-48" />
          <div className="skeleton h-16 w-full rounded-2xl" />
          <div className="skeleton h-80 w-full rounded-2xl" />
        </div>
      }
    >
      <ScanPageContent />
    </Suspense>
  );
}
