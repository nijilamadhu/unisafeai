import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  FileSearch,
  ScanLine,
  ShieldCheck,
} from "lucide-react";

const FEATURES = [
  {
    icon: ScanLine,
    title: "OCR With Human Review",
    description:
      "Upload or photograph a food label. Extracted text is shown with confidence warnings so you can correct mistakes before analysis.",
  },
  {
    icon: BookOpenCheck,
    title: "Curated Knowledge Base",
    description:
      "Matches common names, aliases, INS codes, and E-codes against cited sources with last-reviewed dates. Unknown items are clearly flagged.",
  },
  {
    icon: FileSearch,
    title: "Deterministic Nutrition & Claims",
    description:
      "Per-serving math only runs with compatible units. Marketing claims use a versioned rule registry and never invent regulatory thresholds.",
  },
  {
    icon: ShieldCheck,
    title: "Grounded AI Explanations",
    description:
      "The explanation layer simplifies only verified findings and treats package text as untrusted data—no hallucinated safety advice.",
  },
];

export default function LandingPage() {
  return (
    <div className="space-y-12 py-4 sm:py-8">
      <section className="card overflow-hidden bg-gradient-to-br from-forest-900 via-forest-800 to-forest-700 p-7 text-white sm:p-12">
        <div className="max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-forest-50">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Packaged Food &amp; Beverage MVP
          </span>
          <h1 className="mt-4 text-3xl font-bold tracking-tight sm:text-5xl">
            Understand what&apos;s on your food label—with traceable facts.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-forest-50/90 sm:text-lg">
            Upload a label photo, inspect and correct OCR output, match ingredients against a
            curated knowledge base with official citations, and view plain-language explanations
            grounded in deterministic rules.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/scan"
              className="inline-flex items-center gap-2 rounded-lg bg-white px-5 py-3 text-sm font-semibold text-forest-900 shadow-sm transition hover:bg-forest-50"
            >
              <ScanLine className="h-4 w-4" aria-hidden="true" />
              Scan a Food Label
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-lg border border-white/30 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
            >
              Open Dashboard
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center rounded-lg px-4 py-3 text-sm font-medium text-forest-50 hover:underline"
            >
              Sign in
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="how-it-works">
        <div className="mb-5">
          <h2 id="how-it-works" className="text-xl font-bold text-slate-900">
            Designed for trust over guesswork
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Knowledge base entries and deterministic rules remain the source of truth at every step.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {FEATURES.map(({ icon: Icon, title, description }) => (
            <div key={title} className="card p-5">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-forest-100 text-forest-900">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 text-base font-semibold text-slate-900">{title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{description}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Try a realistic sample label</h2>
          <p className="mt-1 text-sm text-slate-600">
            Test ingredient parsing, INS/E-code matching, per-serving nutrition math, and claim
            checks right away—even without Tesseract OCR installed.
          </p>
        </div>
        <Link href="/scan" className="btn-primary">
          Launch Scanner
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </section>
    </div>
  );
}
