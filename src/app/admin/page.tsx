/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export default function AdminOverview() {
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState("");
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/session").then((response) => response.json()).then((session) => setRole(session?.user?.role ?? null)).catch(() => setRole(null));
  }, []);

  useEffect(() => {
    if (role === "SYSTEM_ADMIN") {
      fetch("/api/admin/salons")
        .then(async (r) => { const b = await r.json(); if (!r.ok) throw new Error(b.error || "Unable to load salons"); setD({ system: true, salons: b.data ?? [], total: b.pagination?.total ?? 0 }); })
        .catch((e) => setError(e.message));
      return;
    }
    if (!role) return;
    if (role !== "SALON_ADMIN") return;
    fetch("/api/admin/dashboard")
      .then(async (r) => {
        const b = await r.json();
        if (!r.ok) throw new Error(b.error || "Unable to load dashboard");
        setD(b.data);
      })
      .catch((e) => setError(e.message));
  }, [role]);

  if (error) return <p role="alert" className="text-red-700">{error}</p>;
  if (!d) return <p>Loading dashboard…</p>;
  if (d.system) {
    const pending = d.salons.filter((salon: any) => salon.status === "PENDING").length;
    const approved = d.salons.filter((salon: any) => salon.status === "APPROVED").length;
    const suspended = d.salons.filter((salon: any) => salon.status === "SUSPENDED").length;
    return (
      <>
        <p className="eyebrow">Platform Overview</p>
        <h1 className="mt-2 font-display text-4xl">System Administration</h1>
        <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[["Registered salons", d.total], ["Pending registrations", pending], ["Approved salons", approved], ["Suspended salons", suspended]].map(([label, value]) => (
            <div key={label as string} className="rounded-2xl border bg-white p-5"><p className="text-sm text-muted">{label as string}</p><p className="mt-4 text-3xl font-bold">{value as number}</p></div>
          ))}
        </div>
        <Link href="/admin/salons" className="mt-7 inline-block rounded-xl bg-charcoal px-5 py-3 font-bold text-white">Manage salons</Link>
      </>
    );
  }

  return (
    <>
      <div className="flex items-end justify-between">
        <div>
          <p className="eyebrow">Overview</p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl">Good morning</h1>
        </div>
      </div>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {[["Today's appointments", d.todayAppointments], ["Upcoming appointments", d.upcoming?.length ?? 0], ["Pending", d.pending], ["Confirmed", d.confirmed], ["Completed", d.completed], ["Cancelled", d.cancelled], ["Total customers", d.totalCustomers], ["Total services", d.totalServices], ["Active services", d.activeServices], ["Inactive services", d.inactiveServices]].map(([label, value]) => (
          <div key={label as string} className="min-w-0 rounded-2xl border border-charcoal/8 bg-white p-4 sm:p-5">
            <p className="text-xs leading-5 text-muted sm:text-sm">{label as string}</p>
            <p className="mt-3 text-2xl font-bold sm:mt-5 sm:text-3xl">{value as number}</p>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <Link href="/admin/service-management" className="rounded-xl bg-charcoal px-4 py-3 text-sm font-bold text-white">Add or manage services</Link>
        <Link href="/admin/appointment-management" className="rounded-xl border border-charcoal/20 px-4 py-3 text-sm font-bold">Manage appointments</Link>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="font-bold">Upcoming</h2>
          <div className="mt-5 space-y-3">
            {d.upcoming.map((a: any) => (
              <div key={a.id} className="rounded-xl bg-[#f7f5f1] p-4">
                <p className="break-words text-sm font-bold">{a.customer.name}</p>
                <p className="mt-1 break-words text-xs text-muted">{new Date(a.startAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="font-bold">Recent booking requests</h2>
          <div className="mt-5 space-y-3">
            {(d.recent ?? []).map((a: any) => (
              <div key={a.id} className="rounded-xl bg-[#f7f5f1] p-4">
                <p className="break-words text-sm font-bold">{a.reference} · {a.customer?.name}</p>
                <p className="mt-1 text-xs text-muted">{a.status} · {new Date(a.createdAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</p>
              </div>
            ))}
            {!d.recent?.length && <p className="text-sm text-muted">No recent booking requests.</p>}
          </div>
        </section>
      </div>
    </>
  );
}
