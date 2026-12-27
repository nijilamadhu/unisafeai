import Link from "next/link";
import {
  ArrowRight,
  BookOpenCheck,
  CheckCircle2,
  FileSearch,
  FlaskConical,
  Lock,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { HeroReportPreview } from "@/components/landing/HeroReportPreview";
import { InteractivePipeline } from "@/components/landing/InteractivePipeline";
import { SAMPLE_LABELS } from "@/lib/utils";

export default function LandingPage() {
  return (
    <div className="space-y-14 py-2 sm:space-y-20 sm:py-4 animate-fade-in-up">
      {/* Hero Section */}
      <section className="relative overflow-hidden rounded-[2rem] border border-forest-900/20 bg-gradient-to-br from-forest-950 via-forest-900 to-forest-800 px-6 py-10 text-white shadow-glow-forest sm:px-10 sm:py-14 lg:px-12">
        {/* Background pattern & animated aurora orbs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-grid-pattern opacity-40"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-24 h-80 w-80 rounded-full bg-emerald-400/20 blur-3xl animate-aurora"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-teal-300/15 blur-3xl animate-float"
        />

        <div className="relative grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-xs font-semibold text-emerald-100 backdrop-blur-md">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-300 opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
              </span>
              Verified Packaged Food Intelligence
            </span>

            <img src="/logo.png" alt="UniSafe: check the label before you choose" width={224} height={224} className="mb-4 h-56 w-56 rounded-3xl bg-white p-2" />
            <h1 className="mt-5 text-3xl font-extrabold leading-[1.09] tracking-tight sm:text-5xl lg:text-[3.4rem]">
              Decode food labels with{" "}
              <span className="bg-gradient-to-r from-emerald-200 via-teal-100 to-emerald-300 bg-clip-text text-transparent">
                traceable facts
              </span>
              , not guesswork.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-forest-50/85 sm:text-lg">
              Photograph any packaged label, review OCR text in seconds, match ingredients and
              INS/E-codes against cited sources, and explore plain-language nutrition breakdowns
              grounded in deterministic rules.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href="/scan"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-forest-950 shadow-lg transition-all hover:bg-emerald-50 hover:shadow-xl active:scale-[0.985]"
              >
                <ScanLine className="h-4 w-4" aria-hidden="true" />
                Scan a Food Label
              </Link>
              <Link
                href="/scan?sample=0"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-5 py-3 text-sm font-semibold text-white backdrop-blur-md transition-all hover:bg-white/20"
              >
                <FlaskConical className="h-4 w-4 text-emerald-200" aria-hidden="true" />
                Try Demo Sample
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 px-3 py-3 text-sm font-semibold text-emerald-100 transition hover:text-white"
              >
                Open Dashboard
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-white/15 pt-6 text-xs text-forest-100/85">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                Source-cited knowledge base
              </span>
              <span className="inline-flex items-center gap-1.5">
                <FileSearch className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                Versioned claim rules
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                Private image storage
              </span>
              <span className="hidden items-center gap-1.5 sm:inline-flex">
                <Search className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                Press <kbd className="rounded bg-white/15 px-1.5 py-0.5 font-mono text-[10px]">⌘K</kbd> anytime
              </span>
            </div>
          </div>

          <div className="lg:col-span-5">
            <HeroReportPreview />
          </div>
        </div>
      </section>

      {/* Interactive 4-Stage Verification Pipeline */}
      <section aria-label="Interactive verification pipeline">
        <InteractivePipeline />
      </section>

      {/* Bento Grid Capabilities with Embedded Micro-Visuals */}
      <section aria-labelledby="trust-heading">
        <div className="mb-6">
          <p className="section-eyebrow">Core Architecture</p>
          <h2
            id="trust-heading"
            className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
          >
            Engineered for trust over guesswork
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-600">
            Every design choice separates printed facts, curated evidence, and plain-language
            explanations.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {/* Card 1 */}
          <div className="card-interactive flex flex-col justify-between bg-gradient-to-br from-forest-50/90 via-white to-white p-6 md:col-span-2">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-forest-900 text-white shadow-sm">
                  <ScanLine className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-surface-border bg-white px-2.5 py-0.5 text-[11px] font-bold text-forest-800">
                  Human-in-the-loop OCR
                </span>
              </div>
              <h3 className="mt-4 text-lg font-extrabold text-slate-900">
                Inspect &amp; correct raw OCR side by side
              </h3>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
                Raw package OCR is always preserved separately from your corrections. Spot decimal
                typos, glare artifacts, or additive codes with confidence meters before analysis
                runs.
              </p>
            </div>
            <div className="mt-5 grid gap-2 rounded-xl border border-surface-border bg-white p-3 font-mono text-[11px] sm:grid-cols-2">
              <div className="rounded-lg bg-sage-50 p-2.5 text-slate-500">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  Original OCR
                </span>
                Sugar: 2l.0 g • INS 5OO(ii)
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-emerald-900">
                <span className="block text-[9px] font-bold uppercase tracking-wider text-emerald-700">
                  Verified Edit
                </span>
                Sugar: 21.0 g • INS 500(ii)
              </div>
            </div>
          </div>

          {/* Card 2 */}
          <div className="card-interactive flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-forest-100 text-forest-900">
                  <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-surface-border bg-sage-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                  Source-Cited
                </span>
              </div>
              <h3 className="mt-4 text-base font-extrabold text-slate-900">
                Curated Additive Codes
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Resolves common names, regional aliases, INS codes, and E-codes with official
                review dates.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-1.5">
              {["E322", "INS 500(ii)", "E211", "Maida", "INS 955", "E330"].map((code) => (
                <span
                  key={code}
                  className="rounded-lg border border-surface-border bg-sage-50 px-2 py-1 font-mono text-[11px] font-semibold text-forest-900"
                >
                  {code}
                </span>
              ))}
            </div>
          </div>

          {/* Card 3 */}
          <div className="card-interactive flex flex-col justify-between p-6">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-forest-100 text-forest-900">
                  <FileSearch className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-surface-border bg-sage-50 px-2.5 py-0.5 text-[11px] font-bold text-slate-600">
                  Rule Engine
                </span>
              </div>
              <h3 className="mt-4 text-base font-extrabold text-slate-900">
                Deterministic Unit Math
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                Per-serving scaling and macro breakdowns only run with compatible units—no
                hallucinated thresholds.
              </p>
            </div>
            <div className="mt-5 rounded-xl border border-surface-border bg-sage-50 p-3 font-mono text-[11px] text-slate-700">
              21.0 g × (30 / 100) ={" "}
              <span className="font-bold text-forest-800">6.3 g / serving</span>
            </div>
          </div>

          {/* Card 4 */}
          <div className="card-interactive flex flex-col justify-between bg-gradient-to-br from-emerald-50/70 via-white to-white p-6 md:col-span-2">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                  <Sparkles className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                  Zero Guesswork Layer
                </span>
              </div>
              <h3 className="mt-4 text-lg font-extrabold text-slate-900">
                Grounded AI explanations in plain language
              </h3>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
                The AI layer only simplifies and summarizes verified findings from the curated
                knowledge base. Missing evidence is always surfaced honestly as &ldquo;Needs
                review&rdquo;—never turned into fake health advice.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-white px-3 py-1 font-semibold text-emerald-800">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Facts separated from AI prose
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-white px-3 py-1 font-semibold text-slate-700">
                English &amp; Malayalam support
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-surface-border bg-white px-3 py-1 font-semibold text-slate-700">
                Export JSON &amp; Print PDF
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Demo Samples Section */}
      <section className="card overflow-hidden p-6 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="section-eyebrow">
              <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
              Try it instantly
            </p>
            <h2 className="mt-1 text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
              Test with a realistic packaged food label
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              No Tesseract OCR needed—pick any sample to explore radial coverage gauges, macro
              charts, INS/E-code matching, and claim checks in one click.
            </p>
          </div>
          <Link href="/scan" className="btn-secondary">
            Open Blank Scanner
          </Link>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {SAMPLE_LABELS.map((sample, index) => (
            <Link
              key={sample.id}
              href={`/scan?sample=${index}`}
              className={`group flex flex-col justify-between rounded-2xl border bg-gradient-to-br p-5 transition-all duration-200 hover:-translate-y-1 hover:shadow-card-hover ${sample.accent}`}
            >
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider opacity-75">
                  {sample.category}
                </span>
                <h3 className="mt-1 text-sm font-extrabold text-slate-900">{sample.name}</h3>
                <p className="mt-0.5 text-xs text-slate-600">{sample.brand}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {sample.highlights.map((h) => (
                    <span
                      key={h}
                      className="rounded-md border border-black/5 bg-white/85 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-obsidian-900/70 dark:text-slate-200"
                    >
                      {h}
                    </span>
                  ))}
                </div>
              </div>
              <span className="mt-5 inline-flex items-center gap-1 text-xs font-bold text-forest-900 group-hover:underline">
                Load sample
                <ArrowRight
                  className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1"
                  aria-hidden="true"
                />
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
