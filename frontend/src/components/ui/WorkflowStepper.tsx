import { Check, Camera, FileEdit, FileCheck2 } from "lucide-react";

interface WorkflowStepperProps {
  currentStep: 1 | 2 | 3;
}

const STEPS = [
  { num: 1, title: "Capture Label", subtitle: "Upload or paste text", icon: Camera },
  { num: 2, title: "Review Text", subtitle: "Inspect & fix OCR", icon: FileEdit },
  { num: 3, title: "Verified Report", subtitle: "Rules & citations", icon: FileCheck2 },
] as const;

export function WorkflowStepper({ currentStep }: WorkflowStepperProps) {
  return (
    <nav aria-label="Scan workflow progress" className="no-print">
      <ol className="grid grid-cols-3 gap-2 sm:gap-4">
        {STEPS.map((step, index) => {
          const isCompleted = step.num < currentStep;
          const isCurrent = step.num === currentStep;
          const Icon = step.icon;

          return (
            <li key={step.num} className="relative">
              <div
                className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 transition-all sm:px-4 sm:py-3 ${
                  isCurrent
                    ? "border-forest-600/40 bg-white shadow-card ring-1 ring-forest-600/15"
                    : isCompleted
                    ? "border-emerald-200/80 bg-emerald-50/50"
                    : "border-surface-border/70 bg-white/60"
                }`}
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold transition-colors ${
                    isCompleted
                      ? "bg-emerald-600 text-white"
                      : isCurrent
                      ? "bg-forest-900 text-white shadow-sm"
                      : "bg-sage-100 text-slate-500"
                  }`}
                >
                  {isCompleted ? (
                    <Check className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0">
                  <p
                    className={`truncate text-xs font-bold sm:text-[13px] ${
                      isCurrent
                        ? "text-forest-950"
                        : isCompleted
                        ? "text-emerald-900"
                        : "text-slate-500"
                    }`}
                  >
                    <span className="sr-only">Step {step.num}: </span>
                    {step.title}
                  </p>
                  <p className="hidden truncate text-[11px] text-slate-500 sm:block">
                    {step.subtitle}
                  </p>
                </div>
              </div>
              {index < STEPS.length - 1 && (
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute right-[-6px] top-1/2 hidden h-0.5 w-3 -translate-y-1/2 rounded-full sm:block ${
                    isCompleted ? "bg-emerald-400" : "bg-surface-border"
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
