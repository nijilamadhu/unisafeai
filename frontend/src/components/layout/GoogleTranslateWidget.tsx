"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Globe, Search } from "lucide-react";

interface LanguageOption {
  code: string;
  label: string;
  native: string;
  short: string;
}

const LANGUAGES: LanguageOption[] = [
  { code: "en", label: "English", native: "English", short: "EN" },
  { code: "ml", label: "Malayalam", native: "മലയാളം", short: "ML" },
  { code: "hi", label: "Hindi", native: "हिन्दी", short: "HI" },
  { code: "ta", label: "Tamil", native: "தமிழ்", short: "TA" },
  { code: "te", label: "Telugu", native: "తెలుగు", short: "TE" },
  { code: "kn", label: "Kannada", native: "ಕನ್ನಡ", short: "KN" },
  { code: "bn", label: "Bengali", native: "বাংলা", short: "BN" },
  { code: "mr", label: "Marathi", native: "मराठी", short: "MR" },
  { code: "gu", label: "Gujarati", native: "ગુજરાતી", short: "GU" },
  { code: "pa", label: "Punjabi", native: "ਪੰਜਾਬੀ", short: "PA" },
  { code: "ur", label: "Urdu", native: "اردو", short: "UR" },
  { code: "ar", label: "Arabic", native: "العربية", short: "AR" },
  { code: "es", label: "Spanish", native: "Español", short: "ES" },
  { code: "fr", label: "French", native: "Français", short: "FR" },
  { code: "de", label: "German", native: "Deutsch", short: "DE" },
  { code: "pt", label: "Portuguese", native: "Português", short: "PT" },
  { code: "it", label: "Italian", native: "Italiano", short: "IT" },
  { code: "ru", label: "Russian", native: "Русский", short: "RU" },
  { code: "zh-CN", label: "Chinese", native: "中文", short: "ZH" },
  { code: "ja", label: "Japanese", native: "日本語", short: "JA" },
  { code: "ko", label: "Korean", native: "한국어", short: "KO" },
];

const SCRIPT_ID = "google-translate-script";
const STORAGE_KEY = "label-reader-site-lang";

declare global {
  interface Window {
    google?: {
      translate?: {
        TranslateElement?: new (
          options: {
            pageLanguage: string;
            includedLanguages?: string;
            autoDisplay?: boolean;
          },
          elementId: string
        ) => unknown;
      };
    };
    googleTranslateElementInit?: () => void;
  }
}

function getCookieLang(): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(/(?:^|;\s*)googtrans=([^;]+)/);
  if (!match) return null;
  const parts = decodeURIComponent(match[1]).split("/");
  return parts[2] || null;
}

function setGoogTransCookie(langCode: string) {
  const value = langCode === "en" ? "" : `/en/${langCode}`;
  const hostname = window.location.hostname;
  if (langCode === "en") {
    document.cookie = "googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;";
    document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; domain=.${hostname};`;
  } else {
    document.cookie = `googtrans=${value}; path=/;`;
    if (hostname !== "localhost" && hostname !== "127.0.0.1") {
      document.cookie = `googtrans=${value}; path=/; domain=.${hostname};`;
    }
  }
}

export function GoogleTranslateWidget() {
  const [open, setOpen] = useState(false);
  const [currentLang, setCurrentLang] = useState("en");
  const [search, setSearch] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);

  // Initialize saved language + load Google Translate script
  useEffect(() => {
    const cookieLang = getCookieLang();
    let storedLang: string | null = null;
    try {
      storedLang = localStorage.getItem(STORAGE_KEY);
    } catch {
      // ignore storage errors
    }
    const initial = cookieLang || storedLang || "en";
    if (LANGUAGES.some((l) => l.code === initial)) {
      setCurrentLang(initial);
    }

    const initElement = () => {
      const mount = document.getElementById("google_translate_element");
      if (!mount || mount.childNodes.length > 0) return;
      if (window.google?.translate?.TranslateElement) {
        new window.google.translate.TranslateElement(
          {
            pageLanguage: "en",
            includedLanguages: LANGUAGES.map((l) => l.code).join(","),
            autoDisplay: false,
          },
          "google_translate_element"
        );
      }
    };

    window.googleTranslateElementInit = initElement;

    if (document.getElementById(SCRIPT_ID)) {
      initElement();
      return;
    }

    const script = document.createElement("script");
    script.id = SCRIPT_ID;
    script.src = "https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit";
    script.async = true;
    document.body.appendChild(script);
  }, []);

  // Close dropdown on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const onMouseDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const applyLanguage = (code: string) => {
    setCurrentLang(code);
    setOpen(false);
    setSearch("");

    try {
      localStorage.setItem(STORAGE_KEY, code);
    } catch {
      // ignore storage errors
    }
    setGoogTransCookie(code);

    const select = document.querySelector<HTMLSelectElement>(".goog-te-combo");
    if (select) {
      if (code === "en") {
        // Restore original English cleanly
        select.value = "en";
        select.dispatchEvent(new Event("change"));
        // If Google's frame keeps old text cached, reload once cleanly
        const restoreBtn = document.querySelector<HTMLIFrameElement>(
          "iframe.goog-te-banner-frame"
        )?.contentDocument?.querySelector<HTMLButtonElement>(".goog-te-button button");
        if (restoreBtn) {
          restoreBtn.click();
        } else {
          window.location.reload();
        }
        return;
      }
      select.value = code;
      select.dispatchEvent(new Event("change"));
      return;
    }

    // Fallback if script hasn't finished initializing yet
    window.location.reload();
  };

  const active = LANGUAGES.find((l) => l.code === currentLang) || LANGUAGES[0];
  const filtered = LANGUAGES.filter((l) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      l.label.toLowerCase().includes(q) ||
      l.native.toLowerCase().includes(q) ||
      l.code.toLowerCase().includes(q)
    );
  });

  return (
    <div ref={containerRef} className="relative notranslate" translate="no">
      {/* Hidden native Google Translate mount */}
      <div id="google_translate_element" className="hidden" aria-hidden="true" />

      {/* Custom Header Language Switcher Button (Clean Ghost Style) */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label="Change website language"
        className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-2 text-xs font-medium transition-colors hover:bg-sage-100 hover:text-forest-950 dark:hover:bg-obsidian-800 dark:hover:text-emerald-200 ${
          currentLang !== "en"
            ? "bg-forest-50 text-forest-800 dark:bg-emerald-500/15 dark:text-emerald-300"
            : "text-slate-600 dark:text-slate-300"
        }`}
      >
        <Globe className="h-[15px] w-[15px] shrink-0 text-slate-500 dark:text-slate-400" aria-hidden="true" />
        <span className="font-mono text-[11px] font-semibold tracking-wide">{active.short}</span>
        <ChevronDown
          className={`h-3 w-3 text-slate-400 transition-transform duration-150 ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {/* Dropdown Language Menu */}
      {open && (
        <div
          role="listbox"
          aria-label="Select language"
          className="absolute right-0 mt-2 w-60 overflow-hidden rounded-2xl border border-surface-border bg-white shadow-elevated animate-fade-in-up z-50 dark:border-obsidian-700 dark:bg-obsidian-900"
        >
          <div className="border-b border-surface-border p-2">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search language..."
                aria-label="Search language"
                className="w-full rounded-lg border border-surface-border bg-sage-50/70 py-1.5 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-forest-500 focus:bg-white focus:outline-none dark:border-obsidian-700 dark:bg-obsidian-950 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <p className="py-4 text-center text-xs text-slate-500">No matching language</p>
            ) : (
              filtered.map((lang) => {
                const isSelected = lang.code === currentLang;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => applyLanguage(lang.code)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs transition ${
                      isSelected
                        ? "bg-forest-100/90 text-forest-950 font-bold dark:bg-emerald-500/20 dark:text-emerald-200"
                        : "text-slate-700 hover:bg-sage-50 dark:text-slate-200 dark:hover:bg-obsidian-800"
                    }`}
                  >
                    <div className="min-w-0">
                      <span className="block truncate font-semibold">{lang.native}</span>
                      {lang.native !== lang.label && (
                        <span className="block text-[10px] text-slate-500">{lang.label}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-mono text-[10px] font-semibold text-slate-400">
                        {lang.short}
                      </span>
                      {isSelected && (
                        <Check className="h-3.5 w-3.5 text-forest-700 dark:text-emerald-400" aria-hidden="true" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          <div className="border-t border-surface-border bg-sage-50/70 px-3 py-1.5 text-center text-[10px] text-slate-500">
            Powered by Google Translate
          </div>
        </div>
      )}
    </div>
  );
}
