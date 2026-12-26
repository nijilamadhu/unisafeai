import type { ClaimStatus } from "@/types";

export function StatusBadge({ status }: { status: ClaimStatus | string }) {
  const styles: Record<string, string> = {
    Supported: "bg-emerald-50 text-emerald-800 border-emerald-200",
    "Not supported": "bg-orange-50 text-orange-800 border-orange-200",
    Contradicted: "bg-rose-50 text-rose-800 border-rose-200",
    "Insufficient information": "bg-slate-100 text-slate-700 border-slate-200",
    "Needs review": "bg-amber-50 text-amber-800 border-amber-200",
    completed: "bg-emerald-50 text-emerald-800 border-emerald-200",
    extracted: "bg-sky-50 text-sky-800 border-sky-200",
    extracting: "bg-sky-50 text-sky-800 border-sky-200",
    text_corrected: "bg-indigo-50 text-indigo-800 border-indigo-200",
    uploaded: "bg-slate-100 text-slate-700 border-slate-200",
    ocr_failed: "bg-rose-50 text-rose-800 border-rose-200",
    analysis_failed: "bg-rose-50 text-rose-800 border-rose-200",
  };
  const cls = styles[status] || "bg-slate-100 text-slate-700 border-slate-200";
  const label = status.replace(/_/g, " ");
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${cls}`}>
      {label}
    </span>
  );
}
