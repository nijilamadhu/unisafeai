import type { Metadata, Viewport } from "next";
import { Toaster } from "sonner";
import { Navbar } from "@/components/layout/Navbar";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Product Label Reader",
  description:
    "Read packaged food labels, review OCR text, match ingredients to verified sources, and understand nutrition facts in plain language.",
  manifest: "/manifest.json",
};

export const viewport: Viewport = {
  themeColor: "#1b4332",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-surface-canvas text-slate-900">
        <Navbar />
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8">{children}</main>
        <footer className="mt-12 border-t border-surface-border bg-white py-6 text-center text-xs text-slate-500">
          <div className="mx-auto max-w-6xl px-4">
            <p>
              For general informational purposes only. Verify allergens, nutrition values, and
              ingredients directly on the physical package. Knowledge base and deterministic rules
              are the source of truth.
            </p>
          </div>
        </footer>
        <Toaster position="top-right" richColors />
      </body>
    </html>
  );
}
