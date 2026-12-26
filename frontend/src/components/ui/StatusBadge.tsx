import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileEdit,
  HelpCircle,
  Loader2,
  XCircle,
} from "lucide-react";
import type { ClaimStatus } from "@/types";

export function StatusBadge({
  status,
  size = "sm",
}: {
  status: ClaimStatus | string;
  size?: "xs" | "sm";
}) {
  const configs: Record<
    string,
    { cls: string; dot: string; icon: React.ComponentType<{ className?: string }> }
  > = {
    Supported: {
      cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
      dot: "bg-emerald-500",
      icon: CheckCircle2,
    },
    "Not supported": {
      cls: "bg-orange-50 text-orange-800 border-orange-200",
      dot: "bg-orange-500",
      icon: AlertTriangle,
    },
    Contradicted: {
      cls: "bg-rose-50 text-rose-800 border-rose-200",
      dot: "bg-rose-500",
      icon: XCircle,
    },
    "Insufficient information": {
      cls: "bg-slate-100 text-slate-700 border-slate-200",
      dot: "bg-slate-400",
      icon: HelpCircle,
    },
    "Needs review": {
      cls: "bg-amber-50 text-amber-800 border-amber-200",
      dot: "bg-amber-500",
      icon: AlertCircle,
    },
    completed: {
      cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
      dot: "bg-emerald-500",
      icon: CheckCircle2,
    },
    extracted: {
      cls: "bg-sky-50 text-sky-800 border-sky-200",
      dot: "bg-sky-500",
      icon: FileEdit,
    },
    extracting: {
      cls: "bg-sky-50 text-sky-800 border-sky-200",
      dot: "bg-sky-500",
      icon: Loader2,
    },
    text_corrected: {
      cls: "bg-indigo-50 text-indigo-800 border-indigo-200",
      dot: "bg-indigo-500",
      icon: FileEdit,
    },
    uploaded: {
      cls: "bg-slate-100 text-slate-700 border-slate-200",
      dot: "bg-slate-400",
      icon: Clock,
    },
    ocr_failed: {
      cls: "bg-rose-50 text-rose-800 border-rose-200",
      dot: "bg-rose-500",
      icon: XCircle,
    },
    analysis_failed: {
      cls: "bg-rose-50 text-rose-800 border-rose-200",
      dot: "bg-rose-500",
      icon: XCircle,
    },
  };

  const config = configs[status] || {
    cls: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
    icon: HelpCircle,
  };
  const Icon = config.icon;
  const label = status.replace(/_/g, " ");
  const isSpinning = status === "extracting";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold capitalize whitespace-nowrap ${
        size === "xs" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-0.5 text-xs"
      } ${config.cls}`}
    >
      <Icon className={`h-3 w-3 shrink-0 ${isSpinning ? "animate-spin" : ""}`} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
