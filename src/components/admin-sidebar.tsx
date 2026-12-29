"use client";

import Link from "next/link";
import { BarChart3, CalendarDays, ChevronLeft, Menu, Settings, Sparkles, Users, Wrench, X } from "lucide-react";
import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";

export function AdminShell({ children }: { children: React.ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [isSystemAdmin, setIsSystemAdmin] = useState(false);
  useEffect(() => {
    fetch("/api/auth/session").then((response) => response.json()).then((session) => {
      setIsSystemAdmin(session?.user?.role === "SYSTEM_ADMIN");
    }).catch(() => setIsSystemAdmin(false));
  }, []);
  const navigationItems = isSystemAdmin
    ? ([["Dashboard", "/admin", BarChart3], ["Salons", "/admin/salons", Users]] as const)
    : ([["Dashboard Overview", "/admin", BarChart3], ["Appointments", "/admin/appointment-management", CalendarDays], ["Customers", "/admin/customer-management", Users], ["Services", "/admin/service-management", Wrench], ["Salon Profile", "/admin/salon-profile", Settings]] as const);

  const navigation = (mobile = false) => (
    <nav className="mt-4 space-y-1 px-3">
      {navigationItems.map(([label, href, Icon]) => (
        <Link
          key={href}
          href={href}
          onClick={() => mobile && setMobileOpen(false)}
          title={collapsed && !mobile ? label : undefined}
          className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/70 hover:bg-white/10 hover:text-white"
        >
          <Icon size={18} />
          {(mobile || !collapsed) && label}
        </Link>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[#f7f5f1] text-charcoal">
      <aside className={`fixed inset-y-0 left-0 z-30 hidden bg-charcoal text-white transition-all md:block ${collapsed ? "w-20" : "w-64"}`}>
        <div className="flex h-18 items-center justify-between px-5">
          <Link href="/admin" className="flex items-center gap-2">
            <Sparkles className="text-gold" />
            {!collapsed && <span className="font-display text-xl">Beautique</span>}
          </Link>
        </div>
        {navigation()}
        <button onClick={() => setCollapsed(!collapsed)} className="absolute -right-3 top-20 grid size-7 place-items-center rounded-full border bg-white text-charcoal" aria-label="Collapse sidebar">
          {collapsed ? <Menu size={14} /> : <ChevronLeft size={14} />}
        </button>
      </aside>

      {mobileOpen && (
        <>
          <button aria-label="Close menu" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-black/40 md:hidden" />
          <aside className="fixed inset-y-0 left-0 z-50 w-72 bg-charcoal text-white md:hidden">
            <div className="flex h-18 items-center justify-between px-5">
              <Link href="/admin" className="flex items-center gap-2"><Sparkles className="text-gold" /><span className="font-display text-xl">Beautique</span></Link>
              <button onClick={() => setMobileOpen(false)} aria-label="Close navigation" className="grid size-9 place-items-center rounded-full border border-white/20"><X size={18} /></button>
            </div>
            {navigation(true)}
          </aside>
        </>
      )}

      <div className={`${collapsed ? "md:ml-20" : "md:ml-64"} transition-all`}>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b bg-white px-3 sm:h-18 sm:px-5 md:px-8">
          <div className="flex items-center gap-2">
            <button onClick={() => setMobileOpen(true)} className="grid size-10 place-items-center rounded-xl border md:hidden" aria-label="Open navigation"><Menu size={20} /></button>
            <p className="font-bold">Admin Console</p>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm text-muted sm:block">Administrator</span>
            <button onClick={() => signOut({ callbackUrl: "/" })} className="rounded-full border px-3 py-2 text-xs font-bold">Logout</button>
            <span className="hidden size-9 place-items-center rounded-full bg-rose-soft text-xs font-bold sm:grid">AD</span>
          </div>
        </header>
        <main className="overflow-x-hidden p-3 sm:p-5 md:p-8">{children}</main>
      </div>
    </div>
  );
}
