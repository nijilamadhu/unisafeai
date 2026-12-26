import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import { ShieldCheck } from "lucide-react";
import { Toaster } from "sonner";
import { Navbar } from "@/components/layout/Navbar";
import { AuthProvider } from "@/components/providers/AuthProvider";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
  weight: ["400", "500", "600", "700", "800"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Label Reader — Verified Food Label Intelligence",
  description:
    "Read packaged food labels, review OCR text, match ingredients to verified sources, and understand nutrition facts in plain language.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#143829",
  width: "device-width",
  initialScale: 1,
};

const THEME_INIT_SCRIPT = `(function(){try{var t=localStorage.getItem('label-reader-theme');if(t==='dark'||(!t&&window.matchMedia('(prefers-color-scheme: dark)').matches)){document.documentElement.classList.add('dark');}}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col font-sans antialiased">
        <ThemeProvider>
          <AuthProvider>
            <Navbar />
            <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-24 pt-6 sm:px-6 sm:pt-8 md:pb-12">
              {children}
            </main>
            <footer className="mt-auto border-t border-surface-border bg-white/80 backdrop-blur-sm no-print pb-20 md:pb-0">
              <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6 md:flex-row md:items-center md:justify-between">
                <div className="flex items-start gap-3 max-w-xl">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-forest-100 text-forest-900">
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <div className="space-y-1">
                    <p className="text-xs font-semibold text-slate-800">
                      Traceable Food Label Intelligence
                    </p>
                    <p className="text-xs leading-relaxed text-slate-500">
                      For general informational purposes only. Always verify allergens, nutrition
                      values, and ingredients directly on the physical package. Curated knowledge base
                      entries and deterministic rules are the source of truth.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-medium text-slate-600">
                  <Link href="/scan" className="hover:text-forest-800 transition-colors">
                    Scan Label
                  </Link>
                  <Link href="/dashboard" className="hover:text-forest-800 transition-colors">
                    Dashboard
                  </Link>
                  <Link href="/compare" className="hover:text-forest-800 transition-colors">
                    Compare
                  </Link>
                  <Link href="/history" className="hover:text-forest-800 transition-colors">
                    History
                  </Link>
                  <Link href="/settings" className="hover:text-forest-800 transition-colors">
                    Settings
                  </Link>
                </div>
              </div>
            </footer>
            <Toaster
              position="top-right"
              richColors
              toastOptions={{
                className: "rounded-xl font-sans shadow-elevated",
              }}
            />
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
