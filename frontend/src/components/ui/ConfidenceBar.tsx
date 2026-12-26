export function ConfidenceBar({
  value,
  label,
  size = "sm",
}: {
  value: number;
  label?: string;
  size?: "xs" | "sm";
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const color =
    clamped >= 80
      ? "bg-emerald-500"
      : clamped >= 55
      ? "bg-amber-500"
      : "bg-rose-500";
  const textColor =
    clamped >= 80
      ? "text-emerald-800"
      : clamped >= 55
      ? "text-amber-800"
      : "text-rose-800";

  return (
    <div className="flex items-center gap-2">
      {label && <span className="text-[11px] font-medium text-slate-500">{label}</span>}
      <div
        className={`w-16 overflow-hidden rounded-full bg-sage-200/80 ${
          size === "xs" ? "h-1.5" : "h-2"
        }`}
        role="meter"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={label || "Confidence"}
      >
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
      <span className={`font-mono text-[11px] font-semibold tabular-nums ${textColor}`}>
        {clamped}%
      </span>
    </div>
  );
}
