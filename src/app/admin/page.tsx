/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Users, Wrench } from "lucide-react";

export default function AdminOverview() {
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/admin/dashboard")
      .then(async (r) => {
        const b = await r.json();
        if (!r.ok) throw new Error(b.error || "Unable to load dashboard");
        setD(b.data);
      })
      .catch((e) => setError(e.message));
  }, []);

  if (error) return <p role="alert" className="text-red-700">{error}</p>;
  if (!d) return <p>Loading dashboard…</p>;

  const cards = [
    ["Appointments", d.totalAppointments, "Total", CalendarDays],
    ["Customers", d.totalCustomers, "Database records", Users],
    ["Services", d.totalServices, "Active", Wrench],
  ];

  return (
    <>
      <div className="flex items-end justify-between">
        <div>
          <p className="eyebrow">Overview</p>
          <h1 className="mt-2 font-display text-4xl">Good morning</h1>
        </div>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([l, v, n, I]) => {
          const Icon = I as typeof CalendarDays;
          return (
            <div key={l as string} className="rounded-2xl border border-charcoal/8 bg-white p-5">
              <div className="flex justify-between">
                <p className="text-sm text-muted">{l as string}</p>
                <Icon size={19} className="text-gold" />
              </div>
              <p className="mt-5 text-2xl font-bold">{v as string | number}</p>
              <p className="mt-1 text-xs text-muted">{n as string}</p>
            </div>
          );
        })}
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="font-bold">Appointment status</h2>
          <div className="mt-5 grid grid-cols-2 gap-3">
            {[["Today", d.todayAppointments], ["Pending", d.pending], ["Confirmed", d.confirmed], ["Completed", d.completed], ["Cancelled", d.cancelled]].map((x) => (
              <div key={x[0] as string} className="rounded-xl bg-[#f7f5f1] p-4">
                <p className="text-xs text-muted">{x[0]}</p>
                <p className="mt-2 text-xl font-bold">{x[1] as number}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="rounded-2xl border bg-white p-5">
          <h2 className="font-bold">Upcoming</h2>
          <div className="mt-5 space-y-3">
            {d.upcoming.map((a: any) => (
              <div key={a.id} className="rounded-xl bg-[#f7f5f1] p-4">
                <p className="text-sm font-bold">{a.customer.name}</p>
                <p className="text-xs text-muted">{new Date(a.startAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}
