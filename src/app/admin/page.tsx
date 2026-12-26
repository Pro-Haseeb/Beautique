/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useEffect, useState } from "react";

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

  return (
    <>
      <div className="flex items-end justify-between">
        <div>
          <p className="eyebrow">Overview</p>
          <h1 className="mt-2 font-display text-3xl sm:text-4xl">Good morning</h1>
        </div>
      </div>
      <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {[["Today's appointments", d.todayAppointments], ["Upcoming appointments", d.upcoming?.length ?? 0], ["Pending", d.pending], ["Confirmed", d.confirmed], ["Completed", d.completed], ["Cancelled", d.cancelled]].map(([label, value]) => (
          <div key={label as string} className="min-w-0 rounded-2xl border border-charcoal/8 bg-white p-4 sm:p-5">
            <p className="text-xs leading-5 text-muted sm:text-sm">{label as string}</p>
            <p className="mt-3 text-2xl font-bold sm:mt-5 sm:text-3xl">{value as number}</p>
          </div>
        ))}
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
      </div>
    </>
  );
}
