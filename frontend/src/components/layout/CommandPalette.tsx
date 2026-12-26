"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  FlaskConical,
  GitCompare,
  History,
  Home,
  LayoutDashboard,
  Loader2,
  LogIn,
  Moon,
  ScanLine,
  Search,
  Settings,
  Sparkles,
  Sun,
  X,
} from "lucide-react";
import { useTheme } from "@/components/providers/ThemeProvider";
import { api } from "@/lib/api";
import { SAMPLE_LABELS } from "@/lib/utils";
import type { IngredientDetail } from "@/types";

interface CommandItem {
  id: string;
  label: string;
  subtitle?: string;
  group: string;
  icon: React.ComponentType<{ className?: string }>;
  action: () => void;
  badge?: string;
}

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [ingResults, setIngResults] = useState<IngredientDetail[]>([]);
  const [searchingIng, setSearchingIng] = useState(false);

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
      setIngResults([]);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  // Debounced live Knowledge Base search inside Command Palette
  useEffect(() => {
    if (!open || query.trim().length < 2) {
      setIngResults([]);
      setSearchingIng(false);
      return;
    }
    const timer = setTimeout(async () => {
      setSearchingIng(true);
      try {
        const res = await api.searchIngredients(query.trim());
        setIngResults(res.slice(0, 4));
      } catch {
        setIngResults([]);
      } finally {
        setSearchingIng(false);
      }
    }, 220);
    return () => clearTimeout(timer);
  }, [open, query]);

  const baseItems: CommandItem[] = useMemo(
    () => [
      {
        id: "nav-scan",
        label: "Scan a Food Label",
        subtitle: "Upload a photo or paste label text",
        group: "Actions",
        icon: ScanLine,
        badge: "Quick",
        action: () => router.push("/scan"),
      },
      {
        id: "nav-dashboard",
        label: "Open Dashboard",
        subtitle: "Recent scans & system readiness",
        group: "Navigation",
        icon: LayoutDashboard,
        action: () => router.push("/dashboard"),
      },
      {
        id: "nav-history",
        label: "Scan History",
        subtitle: "Browse, filter, or delete saved scans",
        group: "Navigation",
        icon: History,
        action: () => router.push("/history"),
      },
      {
        id: "nav-compare",
        label: "Compare Products",
        subtitle: "Side-by-side nutrition comparison",
        group: "Navigation",
        icon: GitCompare,
        action: () => router.push("/compare"),
      },
      {
        id: "nav-settings",
        label: "Settings & Privacy",
        subtitle: "Language and display preferences",
        group: "Navigation",
        icon: Settings,
        action: () => router.push("/settings"),
      },
      {
        id: "nav-home",
        label: "Home / Landing",
        subtitle: "Overview & live pipeline demo",
        group: "Navigation",
        icon: Home,
        action: () => router.push("/"),
      },
      {
        id: "nav-login",
        label: "Sign in",
        subtitle: "Access your account",
        group: "Navigation",
        icon: LogIn,
        action: () => router.push("/login"),
      },
      ...SAMPLE_LABELS.map((sample, idx) => ({
        id: `sample-${sample.id}`,
        label: sample.name,
        subtitle: `${sample.category} • ${sample.highlights.join(", ")}`,
        group: "Demo Samples",
        icon: FlaskConical,
        badge: "Try",
        action: () => router.push(`/scan?sample=${idx}`),
      })),
      {
        id: "toggle-theme",
        label: theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Botanical Mode",
        subtitle: "Toggle app color theme",
        group: "Appearance",
        icon: theme === "dark" ? Sun : Moon,
        action: () => toggleTheme(),
      },
    ],
    [router, theme, toggleTheme]
  );

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return baseItems;
    return baseItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        (item.subtitle || "").toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [baseItems, query]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length === 0 ? 0 : (prev + 1) % filteredItems.length
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          filteredItems.length === 0
            ? 0
            : (prev - 1 + filteredItems.length) % filteredItems.length
        );
      } else if (e.key === "Enter" && filteredItems[activeIndex]) {
        e.preventDefault();
        filteredItems[activeIndex].action();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose, filteredItems, activeIndex]);

  if (!open) return null;

  const grouped = filteredItems.reduce<Record<string, CommandItem[]>>((acc, item) => {
    acc[item.group] = acc[item.group] || [];
    acc[item.group].push(item);
    return acc;
  }, {});

  let flatIdx = -1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-forest-950/45 px-4 pt-[10vh] backdrop-blur-sm animate-fade-in-up"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      onClick={onClose}
    >
      <div
        className="glass-panel w-full max-w-xl overflow-hidden border border-surface-border/90 bg-white dark:border-obsidian-700 dark:bg-obsidian-900"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input */}
        <div className="flex items-center gap-3 border-b border-surface-border px-4 py-3.5">
          <Search className="h-4 w-4 shrink-0 text-forest-700" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump to page, load sample, or search E211 / INS 322..."
            className="flex-1 bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          {searchingIng && (
            <Loader2 className="h-4 w-4 animate-spin text-forest-600" aria-hidden="true" />
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-sage-100 hover:text-slate-700 dark:hover:bg-obsidian-800"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Results */}
        <div className="max-h-[58vh] overflow-y-auto p-2">
          {/* Live Knowledge Base Matches */}
          {ingResults.length > 0 && (
            <div className="mb-2 border-b border-surface-border pb-2">
              <p className="flex items-center gap-1.5 px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-forest-700">
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Knowledge Base Matches
              </p>
              <div className="space-y-1">
                {ingResults.map((ing) => (
                  <div
                    key={ing.id}
                    className="rounded-xl border border-forest-200/70 bg-forest-50/60 px-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900">{ing.canonical_name}</span>
                      <span className="rounded bg-forest-100 px-1.5 py-0.5 text-[10px] font-bold text-forest-900">
                        {ing.function}
                      </span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] text-slate-600">
                      {ing.description}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {filteredItems.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No commands match &ldquo;{query}&rdquo;.
            </div>
          ) : (
            Object.entries(grouped).map(([groupName, items]) => (
              <div key={groupName} className="mb-2 last:mb-0">
                <p className="px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {groupName}
                </p>
                {items.map((item) => {
                  flatIdx += 1;
                  const idx = flatIdx;
                  const isActive = idx === activeIndex;
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        item.action();
                        onClose();
                      }}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                        isActive
                          ? "bg-forest-100/90 text-forest-950 dark:bg-forest-900/60 dark:text-emerald-200"
                          : "text-slate-700 hover:bg-sage-50 dark:text-slate-300 dark:hover:bg-obsidian-800"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                            isActive
                              ? "bg-forest-900 text-white dark:bg-emerald-600"
                              : "bg-sage-100 text-slate-600 dark:bg-obsidian-800 dark:text-slate-300"
                          }`}
                        >
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold">{item.label}</p>
                          {item.subtitle && (
                            <p className="truncate text-[11px] text-slate-500">{item.subtitle}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {item.badge && (
                          <span className="rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold text-forest-800 ring-1 ring-surface-border dark:bg-obsidian-800 dark:text-emerald-300">
                            {item.badge}
                          </span>
                        )}
                        <ArrowRight className="h-3.5 w-3.5 opacity-50" aria-hidden="true" />
                      </div>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer Hints */}
        <div className="flex items-center justify-between border-t border-surface-border bg-sage-50/70 px-4 py-2 text-[11px] text-slate-500">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="rounded border border-surface-border bg-white px-1.5 py-0.5 font-mono text-[10px]">
                ↑↓
              </kbd>{" "}
              navigate
            </span>
            <span>
              <kbd className="rounded border border-surface-border bg-white px-1.5 py-0.5 font-mono text-[10px]">
                ↵
              </kbd>{" "}
              open
            </span>
          </div>
          <span>
            <kbd className="rounded border border-surface-border bg-white px-1.5 py-0.5 font-mono text-[10px]">
              esc
            </kbd>{" "}
            close
          </span>
        </div>
      </div>
    </div>
  );
}
