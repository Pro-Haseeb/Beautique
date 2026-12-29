/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { Search } from "lucide-react";
import { useEffect, useState } from "react";

export default function ManagePage() {
  const [phone, setPhone] = useState("");
  const [appointments, setAppointments] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [error, setError] = useState("");
  const [newStart, setNewStart] = useState("");
  const [slots, setSlots] = useState<string[]>([]);

  useEffect(() => {
    if (!selected?.startAt || !newStart) return;
    const date = newStart.slice(0, 10);
    const serviceIds = (selected.services ?? []).map((service: any) => service.serviceId).join(",");
    if (!date || !serviceIds || !selected.salonId) return;
    const params = new URLSearchParams({ date, serviceIds, salonId: selected.salonId });
    params.set("excludeAppointmentId", selected.id);
    fetch("/api/availability?" + params)
      .then((response) => response.json())
      .then((body) => setSlots((body.data ?? []).filter((slot: string) => slot !== selected.startAt)));
  }, [newStart, selected]);

  async function find() {
    setError("");
    setAppointments([]);
    setSelected(null);
    const response = await fetch("/api/appointments?phone=" + encodeURIComponent(phone));
    const body = await response.json();
    if (!response.ok) {
      setError(body.error || "Appointments not found");
      return;
    }
    setAppointments(body.data ?? []);
  }

  async function refreshAppointments(preferredReference?: string) {
    const response = await fetch("/api/appointments?phone=" + encodeURIComponent(phone));
    const body = await response.json();
    if (response.ok) {
      const rows = body.data ?? [];
      setAppointments(rows);
      setSelected(rows.find((row: any) => row.reference === preferredReference) ?? null);
    }
  }

  async function change(action: "cancel" | "reschedule") {
    if (!selected) return;
    const isoStart = action === "reschedule" && newStart
      ? (newStart.includes("Z") || newStart.includes("+") ? newStart : new Date(newStart + "T10:00:00+05:00").toISOString())
      : undefined;
    const response = await fetch("/api/appointments/" + encodeURIComponent(selected.reference), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone, action, startAt: isoStart }),
    });
    const body = await response.json();
    if (!response.ok) {
      setError(body.error || "Request failed");
      if (action === "reschedule" && selected.salonId && newStart) {
        const params = new URLSearchParams({
          date: newStart.slice(0, 10),
          serviceIds: (selected.services ?? []).map((service: any) => service.serviceId).join(","),
          salonId: selected.salonId,
          excludeAppointmentId: selected.id,
        });
        const refreshed = await fetch("/api/availability?" + params);
        const refreshedBody = await refreshed.json();
        setSlots(refreshedBody.data ?? []);
      }
      return;
    }
    setNewStart("");
    setSlots([]);
    await refreshAppointments(selected.reference);
  }

  return (
    <div className="container-shell max-w-3xl py-16">
      <p className="eyebrow">Appointments</p>
      <h1 className="font-display mt-3 text-5xl">Manage your booking</h1>
      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <input value={phone} onChange={(event) => setPhone(event.target.value)} aria-label="Mobile number" placeholder="Mobile number" className="flex-1 rounded-full border border-charcoal/15 px-5 py-3" />
        <button onClick={find} className="grid size-12 place-items-center rounded-full bg-charcoal text-white" aria-label="Find appointments">
          <Search />
        </button>
      </div>
      {error && <p role="alert" className="mt-5 text-sm text-red-700">{error}</p>}
      {!error && phone && appointments.length === 0 && <p className="mt-6 text-sm text-muted">Enter your mobile number and search to view appointments.</p>}

      <div className="mt-8 space-y-4">
        {appointments.map((appointment) => (
          <button key={appointment.id} onClick={() => { setSelected(appointment); setNewStart(""); setSlots([]); }} className={`w-full rounded-2xl border p-5 text-left ${selected?.id === appointment.id ? "border-rose bg-rose-soft/40" : "border-charcoal/10 bg-white"}`}>
            <div className="flex justify-between gap-3">
              <div>
                <p className="text-xs text-muted">{appointment.reference}</p>
                <p className="mt-2 font-bold">{appointment.services.map((service: any) => service.nameSnapshot).join(", ")}</p>
              </div>
              <span className="h-fit rounded-full bg-cream px-3 py-1 text-xs font-bold">{appointment.status}</span>
            </div>
            <p className="mt-3 text-sm text-muted">{new Date(appointment.startAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</p>
          </button>
        ))}
      </div>

      {selected && (
        <div className="mt-8 rounded-[2rem] border border-charcoal/10 p-7">
          <h2 className="font-display text-3xl">{selected.services.map((service: any) => service.nameSnapshot).join(", ")}</h2>
          <p className="mt-3 text-muted">{selected.reference} · {new Date(selected.startAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</p>
          {["PENDING", "CONFIRMED"].includes(selected.status) && (
            <div className="mt-7 space-y-3">
              <div className="flex flex-wrap gap-3">
                <input type="date" value={newStart.slice(0, 10)} onChange={(event) => setNewStart(event.target.value)} className="rounded-xl border px-3" />
                <button onClick={() => change("reschedule")} disabled={!newStart} className="rounded-full border px-5 py-3 disabled:opacity-40">Reschedule</button>
                <button onClick={() => change("cancel")} className="rounded-full border border-red-200 px-5 py-3 text-red-700">Cancel</button>
              </div>
              <div className="flex flex-wrap gap-2">
                {slots.map((slot) => {
                  const label = new Date(slot).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" });
                  return <button key={slot} onClick={() => setNewStart(slot)} className={`rounded-xl border px-3 py-2 text-sm ${newStart === slot ? "bg-charcoal text-white" : ""}`}>{label}</button>;
                })}
                {newStart && slots.length === 0 && <p className="text-sm text-muted">No available slots for this date.</p>}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
