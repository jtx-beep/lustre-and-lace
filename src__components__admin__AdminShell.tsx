"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  BadgePercent, ExternalLink, FileText, FolderTree, ImageIcon, LayoutDashboard, LogOut, Menu, Package, Palette, Settings, ShoppingBag, Truck, Users, X,
} from "lucide-react";

const NAV = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "Orders", icon: ShoppingBag },
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/categories", label: "Categories", icon: FolderTree },
  { href: "/admin/customers", label: "Customers", icon: Users },
  { href: "/admin/promotions", label: "Promotions", icon: BadgePercent },
  { href: "/admin/shipping", label: "Shipping", icon: Truck },
  { section: "Website" },
  { href: "/admin/themes", label: "Themes", icon: Palette },
  { href: "/admin/content", label: "Content", icon: FileText },
  { href: "/admin/media", label: "Media", icon: ImageIcon },
  { href: "/admin/settings", label: "Store settings", icon: Settings },
] as const;

export function AdminShell({ children, userName, storeName, demo, signOut }: { children: React.ReactNode; userName: string; storeName: string; demo: boolean; signOut: () => Promise<void> }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
  }, [open]);

  const nav = (
    <nav className="flex flex-1 flex-col gap-0.5 px-3 py-4" aria-label="Admin">
      {NAV.map((item, i) => {
        if ("section" in item) return <p key={i} className="mt-5 px-3 pb-1 text-xs text-white/45">{item.section}</p>;
        const active = "exact" in item && item.exact ? path === item.href : path.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`flex min-h-10 items-center gap-3 rounded-lg px-3 text-[0.92rem] transition-colors ${active ? "bg-white/12 text-white" : "text-white/70 hover:bg-white/6 hover:text-white"}`}
          >
            <Icon className="size-4.5" aria-hidden /> {item.label}
          </Link>
        );
      })}
    </nav>
  );
  const footer = (
    <div className="space-y-1 border-t border-white/10 px-3 py-4 text-sm">
      <Link href="/" target="_blank" className="flex min-h-10 items-center gap-3 rounded-lg px-3 text-white/70 hover:bg-white/6 hover:text-white">
        <ExternalLink className="size-4" aria-hidden /> View store
      </Link>
      <form action={signOut}>
        <button className="flex min-h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-white/70 hover:bg-white/6 hover:text-white">
          <LogOut className="size-4" aria-hidden /> Sign out
        </button>
      </form>
      <p className="truncate px-3 pt-2 text-xs text-white/45">Signed in as {userName}</p>
    </div>
  );

  return (
    <div className="min-h-dvh bg-ad-bg font-admin text-ad-ink">
      <aside className="no-print fixed inset-y-0 left-0 z-40 hidden w-60 flex-col bg-ad-side lg:flex">
        <Link href="/admin" className="flex h-16 items-center gap-2 border-b border-white/10 px-6 text-white">
          <span className="font-heading text-lg">{storeName}</span>
          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[0.65rem] text-white/70">Admin</span>
        </Link>
        <div className="flex flex-1 flex-col overflow-y-auto">{nav}{footer}</div>
      </aside>

      <header className="no-print sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-ad-line bg-ad-panel px-4 lg:hidden">
        <button onClick={() => setOpen(true)} className="-ml-2 grid size-11 place-items-center" aria-label="Open admin menu" aria-expanded={open}>
          <Menu className="size-5" />
        </button>
        <span className="font-heading text-lg">{storeName}</span>
        <span className="rounded bg-ad-brand-soft px-1.5 py-0.5 text-[0.65rem] text-ad-brand">Admin</span>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <button className="absolute inset-0 bg-black/50" aria-label="Close menu" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-72 max-w-[85%] flex-col overflow-y-auto bg-ad-side">
            <div className="flex h-14 items-center justify-between border-b border-white/10 px-4 text-white">
              <span className="font-heading text-lg">{storeName}</span>
              <button onClick={() => setOpen(false)} className="grid size-11 place-items-center" aria-label="Close menu"><X className="size-5" /></button>
            </div>
            {nav}
            {footer}
          </div>
        </div>
      )}

      <div className="lg:pl-60 print:pl-0">
        {demo && (
          <div className="no-print border-b border-[#ecd9b5] bg-[#fbf3e3] px-4 py-2 text-xs text-[#7a5b1e] sm:px-8">
            Demo mode: data is stored in a local file on this server, not Supabase. Changes are real for this demo but reset on redeploy.
          </div>
        )}
        <main className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8">{children}</main>
      </div>
    </div>
  );
}
