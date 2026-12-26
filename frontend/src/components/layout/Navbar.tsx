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
  Mail,
  Moon,
  Phone,
  ScanLine,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  UserRound,
} from "lucide-react";
import { CommandPalette } from "@/components/layout/CommandPalette";
import { useAuth } from "@/components/providers/AuthProvider";
import { useTheme } from "@/components/providers/ThemeProvider";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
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

  const AccountIcon =
    session?.authMethod === "phone"
      ? Phone
      : session?.authMethod === "email"
      ? Mail
      : UserRound;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-surface-border/80 bg-white/80 backdrop-blur-xl no-print dark:border-obsidian-700/70 dark:bg-obsidian-950/80">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-3 sm:px-6">
          {/* Brand */}
          <Link href="/" className="group flex items-center gap-2.5 text-forest-950 shrink-0">
            <span className="relative flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-forest-900 via-forest-800 to-emerald-600 text-white shadow-sm transition-transform duration-200 group-hover:scale-105">
              <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
              <span className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-400 dark:border-obsidian-950" />
            </span>
            <div className="leading-tight">
              <span className="block text-sm font-extrabold tracking-tight text-forest-950">
                Label Reader
              </span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.09em] text-forest-700/85">
                Verified Food AI
              </span>
            </div>
          </Link>

          {/* Desktop Center Pill Navigation */}
          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 rounded-xl border border-surface-border/80 bg-sage-50/90 p-1 lg:flex dark:border-obsidian-700/80 dark:bg-obsidian-900/90"
          >
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all duration-150 ${
                    active
                      ? "bg-white text-forest-950 shadow-sm ring-1 ring-surface-border/70 dark:bg-obsidian-800 dark:text-emerald-200 dark:ring-forest-600/40"
                      : "text-slate-600 hover:bg-white/60 hover:text-forest-900 dark:text-slate-400 dark:hover:bg-obsidian-800/60 dark:hover:text-emerald-300"
                  }`}
                >
                  <Icon
                    className={`h-3.5 w-3.5 ${
                      active ? "text-forest-700 dark:text-emerald-400" : "text-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                  {label}
                </Link>
              );
            })}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center gap-1.5 shrink-0 sm:gap-2">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open quick search (Ctrl+K)"
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-surface-border bg-white px-2.5 text-xs font-medium text-slate-500 shadow-sm transition hover:border-forest-200 hover:text-forest-900 dark:border-obsidian-700 dark:bg-obsidian-900 dark:text-slate-400 dark:hover:border-forest-600 dark:hover:text-emerald-300"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <kbd className="hidden rounded border border-surface-border bg-sage-50 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-500 xl:inline dark:border-obsidian-700 dark:bg-obsidian-800 dark:text-slate-400">
                ⌘K
              </kbd>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-surface-border bg-white text-slate-600 shadow-sm transition hover:border-forest-200 hover:bg-forest-50 hover:text-forest-900 dark:border-obsidian-700 dark:bg-obsidian-900 dark:text-amber-300 dark:hover:border-forest-600 dark:hover:bg-obsidian-800"
            >
              {theme === "dark" ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            {/* Auth Account Chip / Sign In */}
            {ready && session ? (
              <div className="relative" ref={menuRef}>
                <button
                  type="button"
                  onClick={() => setMenuOpen((v) => !v)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-surface-border bg-white px-2.5 text-xs font-semibold text-slate-800 shadow-sm transition hover:border-forest-200 hover:bg-forest-50/70 dark:border-obsidian-700 dark:bg-obsidian-900 dark:text-slate-100"
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-md ${
                      session.mode === "guest"
                        ? "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300"
                        : "bg-forest-100 text-forest-800 dark:bg-emerald-500/20 dark:text-emerald-300"
                    }`}
                  >
                    <AccountIcon className="h-3 w-3" aria-hidden="true" />
                  </span>
                  <span className="hidden max-w-[92px] truncate sm:inline">
                    {session.displayLabel}
                  </span>
                  <ChevronDown className="h-3 w-3 text-slate-400" aria-hidden="true" />
                </button>

                {menuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-surface-border bg-white p-1.5 shadow-elevated animate-fade-in-up dark:border-obsidian-700 dark:bg-obsidian-900"
                  >
                    <div className="border-b border-surface-border px-3 py-2.5">
                      <p className="truncate text-xs font-bold text-slate-900">
                        {session.mode === "guest" ? "Guest Session" : session.identifier}
                      </p>
                      <span
                        className={`mt-1 inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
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
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-sage-50 dark:text-slate-200 dark:hover:bg-obsidian-800"
                      >
                        <Settings className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                        Settings
                      </Link>
                      {session.mode === "guest" && (
                        <Link
                          href="/login"
                          onClick={() => setMenuOpen(false)}
                          className="flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold text-forest-800 transition hover:bg-forest-50 dark:text-emerald-300 dark:hover:bg-obsidian-800"
                        >
                          <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                          Sign in to full account
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleSignOut}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold text-rose-700 transition hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/15"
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
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-surface-border bg-white px-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-forest-200 hover:bg-forest-50 hover:text-forest-900 sm:px-3 dark:border-obsidian-700 dark:bg-obsidian-900 dark:text-slate-200"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Sign in</span>
              </Link>
            )}

            <Link
              href="/scan"
              className={`btn-primary py-2 text-xs sm:text-sm ${
                isScanActive
                  ? "ring-2 ring-forest-500/40 ring-offset-2 dark:ring-offset-obsidian-950"
                  : ""
              }`}
            >
              <ScanLine className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">Scan</span>
            </Link>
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
              className={`-mt-6 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-forest-900 to-emerald-600 text-white shadow-elevated transition-transform active:scale-95 ${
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
