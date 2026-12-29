"use client";

import { type FormEvent, useEffect, useState } from "react";

const weekdays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];
type BookingSettings = {
  openTime: string;
  closeTime: string;
  workingDays: string[];
  specialClosureDates: string[];
  slotIntervalMin: number;
  bufferMinutes: number;
};

function karachiToday() {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone: "Asia/Karachi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

function timeLabel(value: string) {
  return new Date(`1970-01-01T${value}:00+05:00`).toLocaleTimeString("en-PK", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Karachi",
  });
}

export function AdminBookingSettings() {
  const [settings, setSettings] = useState<BookingSettings>({
    openTime: "11:00",
    closeTime: "23:00",
    workingDays: weekdays.filter((day) => day !== "SUNDAY"),
    specialClosureDates: [],
    slotIntervalMin: 15,
    bufferMinutes: 0,
  });
  const [closureInput, setClosureInput] = useState("");
  const [warnings, setWarnings] = useState<Array<{ reference: string; startAt: string }>>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/admin/resources?entity=booking-settings")
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Booking settings could not be loaded.");
        setSettings((current) => ({ ...current, ...body.data }));
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Booking settings could not be loaded."))
      .finally(() => setLoading(false));
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/admin/resources?entity=booking-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? "Booking settings could not be saved.");
      setSettings((current) => ({ ...current, ...body.data }));
      setWarnings(body.warnings ?? []);
      setNotice("Booking schedule saved. Existing appointments were preserved.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Booking settings could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="mt-6 max-w-4xl rounded-3xl border border-charcoal/10 bg-white p-5 sm:p-8">
      {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mb-5 rounded-xl bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      <form onSubmit={save} className="space-y-7">
        <div>
          <h2 className="font-display text-2xl">Business hours</h2>
          <p className="mt-1 text-sm text-muted">Times are saved and displayed in Asia/Karachi.</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-bold">Opening time<input required type="time" value={settings.openTime} onChange={(event) => setSettings({ ...settings, openTime: event.target.value })} className="mt-2 block w-full rounded-xl border p-3"/></label>
            <label className="text-sm font-bold">Closing time<input required type="time" value={settings.closeTime} onChange={(event) => setSettings({ ...settings, closeTime: event.target.value })} className="mt-2 block w-full rounded-xl border p-3"/></label>
          </div>
        </div>

        <fieldset>
          <legend className="font-display text-2xl">Working days</legend>
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {weekdays.map((day) => <label key={day} className="flex items-center gap-2 rounded-xl border p-3 text-sm">
              <input type="checkbox" checked={settings.workingDays.includes(day)} onChange={(event) => {
                const workingDays = event.target.checked
                  ? [...settings.workingDays, day]
                  : settings.workingDays.filter((item) => item !== day);
                setSettings({ ...settings, workingDays });
              }}/>
              {day.charAt(0) + day.slice(1).toLowerCase()}
            </label>)}
          </div>
        </fieldset>

        <div>
          <h2 className="font-display text-2xl">Special closure dates</h2>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input type="date" min={karachiToday()} value={closureInput} onChange={(event) => setClosureInput(event.target.value)} className="rounded-xl border p-3"/>
            <button type="button" onClick={() => {
              if (!closureInput || settings.specialClosureDates.includes(closureInput)) return;
              setSettings({ ...settings, specialClosureDates: [...settings.specialClosureDates, closureInput].sort() });
              setClosureInput("");
            }} className="rounded-xl border px-4 py-3 text-sm font-bold">Add closure</button>
          </div>
          <ul className="mt-3 flex flex-wrap gap-2">
            {settings.specialClosureDates.map((date) => <li key={date} className="flex items-center gap-2 rounded-full bg-rose-soft px-3 py-2 text-sm">
              {date}<button type="button" aria-label={`Remove closure ${date}`} onClick={() => setSettings({ ...settings, specialClosureDates: settings.specialClosureDates.filter((item) => item !== date) })} className="font-bold">×</button>
            </li>)}
            {!settings.specialClosureDates.length && <li className="text-sm text-muted">No special closures configured.</li>}
          </ul>
        </div>

        <div>
          <h2 className="font-display text-2xl">Booking slots</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="text-sm font-bold">Slot interval<select value={settings.slotIntervalMin} onChange={(event) => setSettings({ ...settings, slotIntervalMin: Number(event.target.value) })} className="mt-2 block w-full rounded-xl border p-3"><option value={15}>15 minutes</option><option value={30}>30 minutes</option><option value={60}>60 minutes</option></select></label>
            <label className="text-sm font-bold">Buffer between appointments (minutes)<input type="number" min={0} max={180} step={5} value={settings.bufferMinutes} onChange={(event) => setSettings({ ...settings, bufferMinutes: Number(event.target.value) })} className="mt-2 block w-full rounded-xl border p-3"/></label>
          </div>
        </div>

        <button disabled={saving || loading} className="rounded-full bg-charcoal px-6 py-3 font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save booking settings"}</button>
      </form>

      {!!warnings.length && <div className="mt-7 rounded-2xl border border-amber-300 bg-amber-50 p-4">
        <h3 className="font-bold text-amber-900">Review appointments outside the new schedule</h3>
        <p className="mt-1 text-sm text-amber-900">These existing bookings were not cancelled or changed.</p>
        <ul className="mt-3 space-y-2 text-sm">{warnings.map((item) => <li key={item.reference}>{item.reference} · {new Date(item.startAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })}</li>)}</ul>
      </div>}
      <p className="mt-5 text-xs text-muted">Preview: {timeLabel(settings.openTime)}–{timeLabel(settings.closeTime)} · {settings.slotIntervalMin}-minute starts · {settings.bufferMinutes}-minute buffer.</p>
    </section>
  );
}

type ScheduleData = {
  openTime: string;
  closeTime: string;
  services: Array<{ id: string; name: string; durationMin: number }>;
  appointments: Array<{
    id: string;
    reference: string;
    startAt: string;
    endAt: string;
    status: string;
    customer?: { name: string };
    services: Array<{ nameSnapshot: string; variationSnapshot?: string | null }>;
  }>;
  availableSlots: string[];
};

export function AdminDailySchedule() {
  const [date, setDate] = useState(karachiToday);
  const [services, setServices] = useState<ScheduleData["services"]>([]);
  const [serviceId, setServiceId] = useState("");
  const [schedule, setSchedule] = useState<ScheduleData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/resources?entity=services")
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Services could not be loaded.");
        const active = (body.data ?? []).filter((service: ScheduleData["services"][number] & { active: boolean }) => service.active);
        setServices(active);
        if (active[0]) setServiceId(active[0].id);
      })
      .catch((cause: unknown) => setError(cause instanceof Error ? cause.message : "Services could not be loaded."));
  }, []);

  useEffect(() => {
    if (!date) return;
    const controller = new AbortController();
    const query = new URLSearchParams({ entity: "booking-schedule", date });
    if (serviceId) query.set("serviceId", serviceId);
    fetch(`/api/admin/resources?${query}`, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error ?? "Schedule could not be loaded.");
        if (controller.signal.aborted) return;
        setSchedule(body.data);
      })
      .catch((cause: unknown) => {
        if (cause instanceof Error && cause.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : "Schedule could not be loaded.");
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [date, serviceId]);

  return <section className="mt-8 rounded-3xl border border-charcoal/10 bg-white p-5 sm:p-7">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div><p className="eyebrow">Daily view</p><h2 className="mt-1 font-display text-3xl">Appointment schedule</h2></div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-bold">Date<input type="date" value={date} min={karachiToday()} onChange={(event) => { setSchedule(null); setLoading(true); setDate(event.target.value); }} className="mt-1 block w-full rounded-xl border p-2"/></label>
        <label className="text-sm font-bold">Service duration<select value={serviceId} onChange={(event) => { setSchedule(null); setLoading(true); setServiceId(event.target.value); }} className="mt-1 block w-full min-w-48 rounded-xl border p-2"><option value="">Select a service</option>{services.map((service) => <option key={service.id} value={service.id}>{service.name} ({service.durationMin} min)</option>)}</select></label>
      </div>
    </div>
    {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {schedule && <p className="mt-4 text-sm text-muted">Open {timeLabel(schedule.openTime)}–{timeLabel(schedule.closeTime)} · Asia/Karachi</p>}
    {loading && <p className="mt-4 text-sm text-muted">Loading schedule…</p>}
    {schedule && <>
      <div className="mt-5">
        <h3 className="font-bold">Available timings {serviceId ? `(${services.find((service) => service.id === serviceId)?.durationMin ?? 0} min service)` : ""}</h3>
        {!serviceId ? <p className="mt-2 text-sm text-muted">Choose a service to calculate availability for its duration.</p> : schedule.availableSlots.length
          ? <div className="mt-2 flex flex-wrap gap-2">{schedule.availableSlots.map((slot) => <span key={slot} className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-800">{new Date(slot).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" })}</span>)}</div>
          : <p className="mt-2 text-sm text-muted">No available times for this service and date.</p>}
      </div>
      <div className="mt-7">
        <h3 className="font-bold">Booked timings</h3>
        {!schedule.appointments.length ? <p className="mt-2 text-sm text-muted">No appointments on this date.</p> : <div className="mt-3 grid gap-3 md:grid-cols-2">
          {schedule.appointments.map((appointment) => <article key={appointment.id} className="rounded-2xl border border-charcoal/10 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2"><p className="font-bold">{new Date(appointment.startAt).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" })}–{new Date(appointment.endAt).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" })}</p><span className="rounded-full bg-rose-soft px-2 py-1 text-xs font-bold">{appointment.status}</span></div>
            <p className="mt-2 text-sm">{appointment.customer?.name ?? "Customer"} · {appointment.reference}</p>
            <p className="mt-1 text-sm text-muted">{appointment.services.map((service) => service.variationSnapshot ? `${service.nameSnapshot} (${service.variationSnapshot})` : service.nameSnapshot).join(", ")}</p>
          </article>)}
        </div>}
      </div>
    </>}
  </section>;
}
