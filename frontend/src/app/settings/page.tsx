"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Save, ShieldCheck } from "lucide-react";
import { api } from "@/lib/api";

export default function SettingsPage() {
  const [language, setLanguage] = useState<"en" | "ml">("en");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .getPreferences()
      .then((p) => {
        setLanguage(p.language === "ml" ? "ml" : "en");
        setShowAdvanced(Boolean(p.show_advanced_details));
      })
      .catch(() => {
        // Keep defaults if offline
      })
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.updatePreferences({
        language,
        units: "metric",
        show_advanced_details: showAdvanced,
      });
      toast.success("Preferences updated.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save preferences.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Settings</h1>
        <p className="text-sm text-slate-600">
          Manage explanation language, display options, and review data-privacy policies.
        </p>
      </div>

      <form onSubmit={handleSave} className="card space-y-5 p-6">
        {loading ? (
          <div className="flex items-center text-sm text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Loading preferences...
          </div>
        ) : (
          <>
            <div>
              <label htmlFor="pref-language" className="mb-1.5 block text-sm font-medium text-slate-800">
                Explanation language
              </label>
              <select
                id="pref-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value as "en" | "ml")}
                className="input-field"
              >
                <option value="en">English (default)</option>
                <option value="ml">Malayalam (requires configured AI provider key)</option>
              </select>
            </div>

            <label className="flex items-start gap-3 rounded-lg border border-surface-border p-3.5">
              <input
                type="checkbox"
                checked={showAdvanced}
                onChange={(e) => setShowAdvanced(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-forest-800"
              />
              <div>
                <span className="block text-sm font-medium text-slate-900">
                  Show advanced rule &amp; matching details
                </span>
                <span className="block text-xs text-slate-600">
                  Surface confidence scores and rule registry identifiers alongside summaries.
                </span>
              </div>
            </label>

            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Save className="h-4 w-4" aria-hidden="true" />}
                Save Preferences
              </button>
            </div>
          </>
        )}
      </form>

      <section className="card p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
          <ShieldCheck className="h-4 w-4 text-forest-700" aria-hidden="true" />
          Privacy &amp; Data Handling
        </h2>
        <ul className="mt-3 space-y-2 text-sm text-slate-600 list-disc pl-5">
          <li>Uploaded label images are validated by file signature and stored privately per user.</li>
          <li>Raw OCR text and user-corrected text are kept separate for traceability.</li>
          <li>User-uploaded images are never used to train models without explicit informed consent.</li>
          <li>You can permanently delete any scan and its associated image from its report or History page.</li>
        </ul>
      </section>
    </div>
  );
}
