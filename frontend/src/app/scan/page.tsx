"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import imageCompression from "browser-image-compression";
import { toast } from "sonner";
import {
  Camera,
  FileText,
  FlaskConical,
  Loader2,
  Upload,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { SAMPLE_LABELS, formatBytes } from "@/lib/utils";

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

export default function ScanPage() {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<"upload" | "manual">("upload");
  const [productName, setProductName] = useState("");
  const [brand, setBrand] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [manualText, setManualText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [progressMsg, setProgressMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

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
      setProgressMsg("Creating scan record...");
      const scan = await api.createScan({
        product_name_hint: productName.trim() || undefined,
        brand_hint: brand.trim() || undefined,
      });

      setProgressMsg("Preparing & compressing image...");
      let uploadFile: File = selectedFile;
      if (selectedFile.size > 2 * 1024 * 1024) {
        const compressed = await imageCompression(selectedFile, {
          maxSizeMB: 2,
          maxWidthOrHeight: 2400,
          useWebWorker: true,
        });
        uploadFile = new File([compressed], selectedFile.name, { type: compressed.type || selectedFile.type });
      }

      setProgressMsg("Uploading image securely...");
      await api.uploadImage(scan.id, uploadFile);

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
      setProgressMsg("Creating scan record...");
      const scan = await api.createScan({
        product_name_hint: productName.trim() || undefined,
        brand_hint: brand.trim() || undefined,
      });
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
    }
  };

  const loadSample = (sample: (typeof SAMPLE_LABELS)[number]) => {
    setMode("manual");
    setProductName(sample.name);
    setBrand(sample.brand);
    setManualText(sample.text);
    setError(null);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Scan a Food Label</h1>
        <p className="mt-1 text-sm text-slate-600">
          Upload a clear, well-lit photo of the ingredients and nutrition table—or paste text
          directly to test parsing and ingredient matching.
        </p>
      </div>

      {/* Mode Switcher */}
      <div className="inline-flex rounded-lg border border-surface-border bg-white p-1">
        <button
          type="button"
          onClick={() => {
            setMode("upload");
            setError(null);
          }}
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition ${
            mode === "upload" ? "bg-forest-900 text-white" : "text-slate-600 hover:bg-forest-50"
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
          className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-sm font-medium transition ${
            mode === "manual" ? "bg-forest-900 text-white" : "text-slate-600 hover:bg-forest-50"
          }`}
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          Paste Text / Demo
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-900">
          {error}
        </div>
      )}

      <div className="card p-5 sm:p-6">
        <div className="mb-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="product-name" className="mb-1.5 block text-xs font-medium text-slate-700">
              Product name (optional)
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
            <label htmlFor="brand-name" className="mb-1.5 block text-xs font-medium text-slate-700">
              Brand (optional)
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
          <form onSubmit={handleUploadSubmit} className="space-y-4">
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
                className="flex min-h-[220px] cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-forest-600/40 bg-forest-50/60 p-8 text-center transition hover:border-forest-700 hover:bg-forest-50"
              >
                <span className="flex h-12 w-12 items-center justify-center rounded-full bg-forest-100 text-forest-900">
                  <Upload className="h-6 w-6" aria-hidden="true" />
                </span>
                <span className="mt-3 text-sm font-semibold text-forest-950">
                  Tap to upload or capture a label photo
                </span>
                <span className="mt-1 text-xs text-slate-600">
                  JPEG, PNG, or WebP • Max 10 MB • Stored privately
                </span>
              </label>
            ) : (
              <div className="relative overflow-hidden rounded-xl border border-surface-border bg-slate-900/5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="Selected food label preview"
                  className="mx-auto max-h-[380px] w-auto object-contain"
                />
                <button
                  type="button"
                  onClick={clearFile}
                  aria-label="Remove selected image"
                  className="absolute right-3 top-3 rounded-full bg-white/90 p-1.5 text-slate-700 shadow hover:bg-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
                {selectedFile && (
                  <div className="border-t border-surface-border bg-white px-4 py-2 text-xs text-slate-600">
                    {selectedFile.name} • {formatBytes(selectedFile.size)}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <p className="text-xs text-slate-500">
                Tip: Flatten curved pouches and avoid glare across small nutrition numbers.
              </p>
              <button type="submit" disabled={submitting || !selectedFile} className="btn-primary">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    {progressMsg || "Processing..."}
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
              <label htmlFor="manual-label-text" className="mb-1.5 block text-xs font-medium text-slate-700">
                Label text (ingredients, allergens, nutrition table, claims)
              </label>
              <textarea
                id="manual-label-text"
                rows={10}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder="Paste ingredients list, nutrition table, allergen line..."
                className="input-field font-mono text-xs leading-relaxed"
              />
            </div>
            <div className="flex justify-end">
              <button type="submit" disabled={submitting || !manualText.trim()} className="btn-primary">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    {progressMsg || "Saving..."}
                  </>
                ) : (
                  "Continue to Review & Analyse"
                )}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Sample labels */}
      <section className="card p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <FlaskConical className="h-4 w-4 text-forest-700" aria-hidden="true" />
          Load a Demo Sample Label
        </h2>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
          {SAMPLE_LABELS.map((sample) => (
            <button
              key={sample.name}
              type="button"
              onClick={() => loadSample(sample)}
              className="rounded-lg border border-surface-border bg-forest-50/40 p-3 text-left transition hover:border-forest-600 hover:bg-forest-50"
            >
              <p className="text-xs font-semibold text-forest-950">{sample.name}</p>
              <p className="mt-0.5 text-[11px] text-slate-600">{sample.brand}</p>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
