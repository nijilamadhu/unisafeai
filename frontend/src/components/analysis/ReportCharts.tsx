"use client";

import { useState } from "react";
import type { ReportNutritionItem } from "@/types";

export function RadialGauge({
  value,
  label,
  sublabel,
  size = 86,
  tone = "emerald",
}: {
  value: number;
  label: string;
  sublabel?: string;
  size?: number;
  tone?: "emerald" | "amber" | "forest";
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(value)));
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const strokeCls =
    tone === "amber"
      ? "text-amber-500"
      : tone === "forest"
      ? "text-forest-600 dark:text-emerald-400"
      : clamped >= 80
      ? "text-emerald-500"
      : clamped >= 55
      ? "text-amber-500"
      : "text-rose-500";

  return (
    <div className="flex flex-col items-center gap-1.5 text-center">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg className="-rotate-90" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            className="text-sage-200/80 dark:text-obsidian-700"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="currentColor"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className={`transition-all duration-700 ease-out ${strokeCls}`}
          />
        </svg>
        <div className="absolute flex flex-col items-center leading-none">
          <span className="font-mono text-base font-extrabold tabular-nums text-slate-900">
            {clamped}%
          </span>
        </div>
      </div>
      <div>
        <p className="text-[11px] font-bold text-slate-800">{label}</p>
        {sublabel && <p className="text-[10px] text-slate-500">{sublabel}</p>}
      </div>
    </div>
  );
}

export function CoverageStackedBar({
  matched,
  review,
  unknown,
}: {
  matched: number;
  review: number;
  unknown: number;
}) {
  const total = matched + review + unknown;
  if (total === 0) return null;

  const matchedPct = (matched / total) * 100;
  const reviewPct = (review / total) * 100;
  const unknownPct = (unknown / total) * 100;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-bold text-slate-700">Knowledge Base Coverage</span>
        <span className="font-mono text-slate-500">
          {matched + review} of {total} matched
        </span>
      </div>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-sage-200/70">
        {matched > 0 && (
          <div
            title={`${matched} matched confidently`}
            className="h-full bg-emerald-500 transition-all duration-700"
            style={{ width: `${matchedPct}%` }}
          />
        )}
        {review > 0 && (
          <div
            title={`${review} matched (needs review)`}
            className="h-full bg-amber-400 transition-all duration-700"
            style={{ width: `${reviewPct}%` }}
          />
        )}
        {unknown > 0 && (
          <div
            title={`${unknown} unknown`}
            className="h-full bg-rose-400/90 transition-all duration-700"
            style={{ width: `${unknownPct}%` }}
          />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          Confident ({matched})
        </span>
        {review > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-400" />
            Flagged ({review})
          </span>
        )}
        {unknown > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-rose-400" />
            Unknown ({unknown})
          </span>
        )}
      </div>
    </div>
  );
}

export function CalorieSplitDonut({
  nutritionFacts,
}: {
  nutritionFacts: ReportNutritionItem[];
}) {
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  const findGrams = (needles: string[]) => {
    const row = nutritionFacts.find(
      (n) =>
        n.unit.toLowerCase() === "g" &&
        needles.some((needle) => n.nutrient.toLowerCase().includes(needle))
    );
    return row ? row.amount : 0;
  };

  const proteinG = findGrams(["protein"]);
  const carbG = findGrams(["carbohydrate", "carbs"]);
  const fatG = findGrams(["total fat", "fat"]);

  const segments = [
    {
      key: "protein",
      label: "Protein",
      grams: proteinG,
      kcal: proteinG * 4,
      color: "#10b981",
      dotCls: "bg-emerald-500",
    },
    {
      key: "carbs",
      label: "Carbohydrates",
      grams: carbG,
      kcal: carbG * 4,
      color: "#38bdf8",
      dotCls: "bg-sky-400",
    },
    {
      key: "fat",
      label: "Total Fat",
      grams: fatG,
      kcal: fatG * 9,
      color: "#f59e0b",
      dotCls: "bg-amber-500",
    },
  ].filter((s) => s.kcal > 0);

  const totalKcal = segments.reduce((acc, s) => acc + s.kcal, 0);
  if (totalKcal <= 0 || segments.length === 0) return null;

  const size = 148;
  const stroke = 20;
  const radius = (size - stroke) / 2;
  const circ = 2 * Math.PI * radius;

  let cumulativePct = 0;
  const activeSegment = segments.find((s) => s.key === hoveredKey);

  return (
    <div className="rounded-2xl border border-surface-border bg-sage-50/60 p-4">
      <div className="mb-3">
        <p className="text-xs font-bold text-slate-900">Macro Energy Split</p>
        <p className="text-[11px] text-slate-500">
          Estimated via Atwater factors (4-4-9 kcal/g) from declared grams.
        </p>
      </div>

      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <div className="relative shrink-0" style={{ width: size, height: size }}>
          <svg className="-rotate-90" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="currentColor"
              strokeWidth={stroke}
              className="text-sage-200/70 dark:text-obsidian-700"
            />
            {segments.map((seg) => {
              const pct = seg.kcal / totalKcal;
              const dash = pct * circ;
              const offset = -cumulativePct * circ;
              cumulativePct += pct;
              const isHovered = hoveredKey === seg.key;
              return (
                <circle
                  key={seg.key}
                  cx={size / 2}
                  cy={size / 2}
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isHovered ? stroke + 4 : stroke}
                  strokeDasharray={`${dash} ${circ - dash}`}
                  strokeDashoffset={offset}
                  onMouseEnter={() => setHoveredKey(seg.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                  className="cursor-pointer transition-all duration-300"
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center leading-tight">
            {activeSegment ? (
              <>
                <span className="font-mono text-base font-extrabold text-slate-900">
                  {Math.round((activeSegment.kcal / totalKcal) * 100)}%
                </span>
                <span className="text-[10px] font-semibold text-slate-500">
                  {activeSegment.label}
                </span>
              </>
            ) : (
              <>
                <span className="font-mono text-base font-extrabold text-slate-900">
                  {Math.round(totalKcal)}
                </span>
                <span className="text-[10px] font-semibold text-slate-500">est. kcal</span>
              </>
            )}
          </div>
        </div>

        <div className="w-full flex-1 space-y-2">
          {segments.map((seg) => {
            const pct = Math.round((seg.kcal / totalKcal) * 100);
            const isHovered = hoveredKey === seg.key;
            return (
              <button
                key={seg.key}
                type="button"
                onMouseEnter={() => setHoveredKey(seg.key)}
                onMouseLeave={() => setHoveredKey(null)}
                onClick={() => setHoveredKey(isHovered ? null : seg.key)}
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-xs transition ${
                  isHovered
                    ? "border-forest-300 bg-white shadow-sm"
                    : "border-transparent bg-white/70 hover:bg-white"
                }`}
              >
                <span className="flex items-center gap-2 font-semibold text-slate-800">
                  <span className={`h-2.5 w-2.5 rounded-full ${seg.dotCls}`} />
                  {seg.label}
                </span>
                <span className="font-mono text-[11px] font-bold tabular-nums text-slate-900">
                  {seg.grams}g • {pct}%
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
