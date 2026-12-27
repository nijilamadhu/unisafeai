"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ChevronDown,
  GitCompare,
  History,
  LayoutDashboard,
  LogIn,
  LogOut,
  Moon,
  Plus,
  ScanLine,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserRound,
} from "lucide-react";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { GoogleTranslateWidget } from "@/components/layout/GoogleTranslateWidget";
import { useAuth } from "@/components/providers/AuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/check", label: "Barcode check", icon: GitCompare },
  { href: "/history", label: "History", icon: History },
  { href: "/compare", label: "Compare", icon: GitCompare },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { session, ready, signOut } = useAuth();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const isScanActive = pathname === "/scan" || pathname.startsWith("/scan/");

  // Global Cmd/Ctrl + K shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      } else if (e.key === "Escape") {
        setMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Close account menu when clicking outside
  useEffect(() => {
    if (!menuOpen) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [menuOpen]);

  const handleSignOut = async () => {
    setMenuOpen(false);
    await signOut();
    toast.success("Signed out.");
    router.push("/login");
  };

  const userInitial =
    session && session.mode !== "guest" && session.displayLabel
      ? session.displayLabel.trim().charAt(0).toUpperCase()
      : null;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-surface-border/70 bg-white/85 backdrop-blur-xl no-print dark:border-obsidian-700/60 dark:bg-obsidian-950/85">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Left: Clean Brand + Desktop Primary Nav */}
          <div className="flex items-center gap-8 min-w-0">
            <Link href="/" className="group flex items-center gap-2.5 shrink-0">
              <img src="/logo-mark.png" alt="" width={48} height={48} className="h-12 w-12 rounded-xl bg-white object-contain" />
              <span className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-slate-50">
                UniSafe
              </span>
            </Link>

            {/* Clean Borderless Horizontal Navigation */}
            <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
              {NAV_ITEMS.map(({ href, label }) => {
                const active = pathname === href || pathname.startsWith(`${href}/`);
                return (
                  <Link
                    key={href}
                    href={href}
                    className={`relative rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${
                      active
                        ? "bg-forest-50 text-forest-900 font-semibold dark:bg-emerald-500/15 dark:text-emerald-300"
                        : "text-slate-600 hover:bg-sage-100/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-obsidian-800/70 dark:hover:text-slate-100"
                    }`}
                  >
                    {label}
                    {active && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-3 -bottom-[17px] h-[2px] rounded-full bg-forest-800 dark:bg-emerald-400"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>
          </div>

          {/* Right: Quiet Utilities + Primary Action + Avatar Menu */}
          <div className="flex items-center gap-1 shrink-0 sm:gap-1.5">
            {/* Search icon button */}
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Quick search (Ctrl+K)"
              title="Search (Ctrl+K)"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-sage-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-obsidian-800 dark:hover:text-slate-100"
            >
              <Search className="h-[15px] w-[15px]" aria-hidden="true" />
            </button>

            {/* Google Translate Language Switcher */}
            <GoogleTranslateWidget />

            {/* Theme toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-sage-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-obsidian-800 dark:hover:text-amber-300"
            >
              {theme === "dark" ? (
                <Sun className="h-[15px] w-[15px]" aria-hidden="true" />
              ) : (
                <Moon className="h-[15px] w-[15px]" aria-hidden="true" />
              )}
            </button>

            {/* Subtle divider */}
            <span
              aria-hidden="true"
              className="mx-1 hidden h-5 w-px bg-surface-border sm:block dark:bg-obsidian-700"
            />

            {/* Single crisp Primary CTA */}
            <Link
              href="/scan"
              className={`hidden h-8 items-center gap-1.5 rounded-lg bg-forest-900 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-forest-800 sm:inline-flex dark:bg-emerald-600 dark:hover:bg-emerald-500 ${
                isScanActive ? "ring-2 ring-forest-500/30 ring-offset-2 dark:ring-offset-obsidian-950" : ""
              }`}
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
              <span>Scan</span>
            </Link>

            {/* Account Avatar / Sign In */}
            {ready && session ? (
              <div className="relative ml-0.5" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="inline-flex h-8 items-center gap-2 rounded-lg px-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-sage-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-obsidian-800"
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                      session.mode === "guest"
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                        : "bg-forest-100 text-forest-900 dark:bg-emerald-500/25 dark:text-emerald-200"
                    }`}
                  >
                    {userInitial || <UserRound className="h-3.5 w-3.5" aria-hidden="true" />}
                  </span>
                  <span className="hidden max-w-[96px] truncate font-medium lg:inline">
                    {session.displayLabel}
                  </span>
                  <ChevronDown className="hidden h-3 w-3 text-slate-400 lg:inline" aria-hidden="true" />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 overflow-hidden rounded-xl border border-surface-border bg-white p-1.5 shadow-elevated animate-fade-in-up dark:border-obsidian-700 dark:bg-obsidian-900"
                  >
                    <div className="border-b border-surface-border px-3 py-2.5">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {session.mode === "guest" ? "Guest Session" : session.displayName || session.identifier}
                      </p>
                      {session.mode !== "guest" && (
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {session.identifier}
                        </p>
                      )}
                      <span
                        className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                          session.mode === "guest"
                            ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                            : "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                        }`}
                      >
                        {session.mode === "guest"
                          ? "Guest Mode"
                          : session.mode === "supabase"
                          ? "Supabase Verified"
                          : "Verified Account"}
                      </span>
                    </div>

                    <div className="pt-1">
                      <Link
                        href="/settings"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 transition hover:bg-sage-50 dark:text-slate-200 dark:hover:bg-obsidian-800"
                      >
                        <Settings className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        Settings
                      </Link>
                      {session.mode === "guest" && (
                        <Link
                          href="/login"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-forest-800 transition hover:bg-forest-50 dark:text-emerald-300 dark:hover:bg-obsidian-800"
                        >
                          <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                          Sign in to full account
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-rose-700 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/15"
                      >
                        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                        {session.mode === "guest" ? "Exit Guest Mode" : "Sign out"}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <Link
                href="/login"
                className="ml-0.5 inline-flex h-8 items-center rounded-lg px-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-sage-100 hover:text-slate-900 dark:text-slate-200 dark:hover:bg-obsidian-800"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom App Navigation Bar */}
      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-surface-border bg-white/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-xl md:hidden no-print dark:border-obsidian-700 dark:bg-obsidian-950/95"
      >
        <div className="mx-auto grid max-w-md grid-cols-5 items-end gap-1">
          <MobileNavItem
            href="/dashboard"
            label="Home"
            icon={LayoutDashboard}
            active={pathname === "/dashboard"}
          />
          <MobileNavItem
            href="/history"
            label="History"
            icon={History}
            active={pathname === "/history"}
          />
          <div className="flex justify-center">
            <Link
              href="/scan"
              aria-label="Scan a food label"
              className={`-mt-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-900 text-white shadow-elevated transition-transform active:scale-95 dark:bg-emerald-600 ${
                isScanActive ? "ring-4 ring-emerald-200 dark:ring-emerald-900" : ""
              }`}
            >
              <ScanLine className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>
          <MobileNavItem
            href="/compare"
            label="Compare"
            icon={GitCompare}
            active={pathname === "/compare"}
          />
          <MobileNavItem
            href="/settings"
            label="Settings"
            icon={Settings}
            active={pathname === "/settings"}
          />
        </div>
      </nav>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  );
}

function MobileNavItem({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex flex-col items-center gap-0.5 rounded-xl px-1 py-1 text-[10px] font-semibold transition-colors ${
        active
          ? "text-forest-900 dark:text-emerald-300"
          : "text-slate-500 hover:text-slate-800 dark:text-slate-400"
      }`}
    >
      <span
        className={`flex h-7 w-7 items-center justify-center rounded-lg transition-colors ${
          active ? "bg-forest-100 text-forest-800 dark:bg-emerald-500/20 dark:text-emerald-300" : ""
        }`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <span>{label}</span>
    </Link>
  );
}
