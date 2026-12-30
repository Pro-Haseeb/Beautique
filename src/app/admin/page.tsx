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
      fetch("/api/admin/system-dashboard")
        .then(async (r) => { const b = await r.json(); if (!r.ok) throw new Error(b.error || "Unable to load dashboard"); setD({ system: true, ...b.data }); })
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
    const stats = [
      ["Total registered salons", d.totalSalons],
      ["Active salons", d.activeSalons],
      ["Pending registrations", d.pendingRegistrations],
      ["Rejected registrations", d.rejectedRegistrations],
      ["Suspended salons", d.suspendedSalons],
      ["Total complaints and queries", d.totalComplaints],
      ["Pending complaints", d.pendingComplaints],
      ["Unresolved complaints", d.unresolvedComplaints],
    ];
    return (
      <>
        <p className="eyebrow">Platform Overview</p>
        <h1 className="mt-2 font-display text-4xl">System Administration</h1>
        <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {stats.map(([label, value]) => (
            <div key={label as string} className="rounded-2xl border bg-white p-4 sm:p-5"><p className="text-sm text-muted">{label as string}</p><p className="mt-4 text-3xl font-bold">{value as number}</p></div>
          ))}
        </div>
        <div className="mt-7 grid gap-5 xl:grid-cols-2">
          <section className="rounded-2xl border bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold">Recent salon registrations</h2>
              <Link href="/admin/registration-requests" className="text-sm font-bold text-rose">View all</Link>
            </div>
            <div className="mt-4 divide-y">
              {d.recentSalons.map((salon: any) => (
                <div key={salon.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div><p className="font-bold">{salon.name}</p><p className="text-sm text-muted">{salon.ownerName} · {salon.email}</p></div>
                  <span className="rounded-full bg-[#f7f5f1] px-3 py-1 text-xs">{salon.status.replace("_", " ")}</span>
                </div>
              ))}
              {!d.recentSalons.length && <p className="py-4 text-sm text-muted">No salon registrations yet.</p>}
            </div>
          </section>
          <section className="rounded-2xl border bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold">Recent customer queries</h2>
              <Link href="/admin/complaints" className="text-sm font-bold text-rose">View all</Link>
            </div>
            <div className="mt-4 divide-y">
              {d.recentComplaints.map((complaint: any) => (
                <div key={complaint.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div><p className="font-bold">{complaint.subject}</p><p className="text-sm text-muted">{complaint.reference} · {complaint.name}</p></div>
                  <span className="rounded-full bg-[#f7f5f1] px-3 py-1 text-xs">{complaint.status.replace("_", " ")}{!complaint.isRead ? " · unread" : ""}</span>
                </div>
              ))}
              {!d.recentComplaints.length && <p className="py-4 text-sm text-muted">No customer queries yet.</p>}
            </div>
          </section>
        </div>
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
