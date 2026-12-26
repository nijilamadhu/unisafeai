"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  GitCompare,
  History,
  LayoutDashboard,
  ScanLine,
  Settings,
  ShieldCheck,
} from "lucide-react";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/scan", label: "Scan Label", icon: ScanLine },
  { href: "/history", label: "History", icon: History },
  { href: "/compare", label: "Compare", icon: GitCompare },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b border-surface-border bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <Link href="/" className="flex items-center gap-2.5 text-forest-900">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-forest-900 text-white">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <span className="block text-sm font-bold tracking-tight">Label Reader</span>
            <span className="block text-[11px] text-slate-500">Verified Food Intelligence</span>
          </div>
        </Link>

        <nav aria-label="Primary navigation" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-forest-100 text-forest-900"
                    : "text-slate-600 hover:bg-forest-50 hover:text-forest-900"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link href="/scan" className="btn-primary py-2 text-xs sm:text-sm">
            <ScanLine className="h-4 w-4" aria-hidden="true" />
            <span>New Scan</span>
          </Link>
        </div>
      </div>

      {/* Mobile navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="flex items-center justify-around border-t border-surface-border bg-white px-2 py-1.5 md:hidden"
      >
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-col items-center gap-0.5 rounded-md px-2 py-1 text-[11px] font-medium ${
                active ? "text-forest-900" : "text-slate-500"
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{label.split(" ")[0]}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
