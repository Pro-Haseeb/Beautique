"use client";
import Link from "next/link";
import { Check } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

type Service = { id: string; name: string; gender: string; price: number; durationMin: number; isDemo: boolean; category: { name: string } | null };
type Salon = { id?: string; name?: string; openTime?: string; closeTime?: string; cancellationPolicy?: string; reschedulingPolicy?: string; phone?: string; address?: string; autoApproval?: boolean };
const steps = ["Services", "Date & time", "Details", "Review"];

function karachiToday() {
  const parts = new Intl.DateTimeFormat("en", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export default function BookingPage() {
  const [step, setStep] = useState(0);
  const [services, setServices] = useState<Service[]>([]);
  const [salons, setSalons] = useState<Array<{ id: string; name: string; slug: string }>>([]);
  const [salonId, setSalonId] = useState("");
  const [preselectedServiceIds, setPreselectedServiceIds] = useState<string[]>([]);
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [slots, setSlots] = useState<string[] | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [accepted, setAccepted] = useState(false);
  const [salon, setSalon] = useState<Salon>({});
  const [result, setResult] = useState<null | { reference: string; status: string; startAt: string; endAt: string; totalPrice: number; totalDurationMin: number; services: Array<{ nameSnapshot: string; priceSnapshot: number }> }>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const idempotencyKey = useRef("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedSalon = params.get("salon") ?? "";
    const requestedServiceIds = [params.get("service"), ...(params.get("services") ?? "").split(",")].filter(Boolean) as string[];
    fetch("/api/public/salons").then((response) => response.json()).then((body) => {
      const list = (body.data ?? []) as Array<{ id: string; name: string; slug: string }>;
      setSalons(list);
      setPreselectedServiceIds(requestedServiceIds);
      const selected = list.find((item) => item.id === requestedSalon) ?? list.find((item) => item.slug === "beautique") ?? list[0];
      if (selected) setSalonId(selected.id);
      else setError("No salons are currently accepting bookings.");
    }).catch(() => setError("Salon information could not be loaded."));
  }, []);

  useEffect(() => {
    if (!salonId) return;
    const controller = new AbortController();
    Promise.all([
      fetch(`/api/services?salonId=${encodeURIComponent(salonId)}`, { signal: controller.signal }).then((response) => response.json()),
      fetch(`/api/public/salon?salonId=${encodeURIComponent(salonId)}`, { signal: controller.signal }).then((response) => response.json()),
    ]).then(([serviceBody, salonBody]) => {
      if (controller.signal.aborted) return;
      const list: Service[] = serviceBody.data ?? [];
      setServices(list);
      setSalon(salonBody.data ?? {});
      const validPreselected = preselectedServiceIds.filter((id) => list.some((service) => service.id === id));
      if (validPreselected.length) {
        setSelectedServices(validPreselected);
        setStep(1);
      }
    }).catch((cause: unknown) => {
      if (cause instanceof Error && cause.name === "AbortError") return;
      setError("Salon services could not be loaded.");
    });
    return () => controller.abort();
  }, [salonId, preselectedServiceIds]);

  const chosen = useMemo(() => services.filter((service) => selectedServices.includes(service.id)), [services, selectedServices]);
  const totalPrice = chosen.reduce((sum, service) => sum + Number(service.price), 0);
  const totalDuration = chosen.reduce((sum, service) => sum + service.durationMin, 0);

  useEffect(() => {
    if (!date || !selectedServices.length || !salonId) return;
    const controller = new AbortController();
    const params = new URLSearchParams({ date, serviceIds: selectedServices.join(","), salonId });
    fetch("/api/availability?" + params, { signal: controller.signal }).then((response) => response.json()).then((body) => {
      if (controller.signal.aborted) return;
      setSlots(body.data ?? []);
      if (body.error) setError(body.error);
    }).catch((cause: unknown) => {
      if (cause instanceof Error && cause.name === "AbortError") return;
      setSlots([]);
      setError("Availability could not be loaded. Please try again.");
    });
    return () => controller.abort();
  }, [date, selectedServices, salonId]);

  function next() {
    setError("");
    if (step === 0 && !chosen.length) return setError("Select at least one service.");
    if (step === 1 && !time) return setError("Choose an available time.");
    if (step === 2 && (name.trim().length < 2 || !accepted)) return setError("Enter your name and accept the booking policies.");
    setStep(step + 1);
  }

  async function confirm() {
    if (submitting || result) return;
    if (!idempotencyKey.current) idempotencyKey.current = crypto.randomUUID();
    setSubmitting(true);
    setError("");
    const response = await fetch("/api/appointments", { method: "POST", headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey.current }, body: JSON.stringify({ salonId, serviceIds: selectedServices, startAt: time, name, phone, email, notes, acceptedPolicy: true }) });
    const body = await response.json();
    if (response.ok) setResult(body.data);
    else {
      setError(body.error ?? "Booking failed");
      const refresh = await fetch("/api/availability?" + new URLSearchParams({ date, serviceIds: selectedServices.join(","), salonId }));
      const slotsBody = await refresh.json();
      setSlots(slotsBody.data ?? []);
      setTime("");
    }
    setSubmitting(false);
  }

  const endLabel = time ? new Date(new Date(time).getTime() + totalDuration * 60000).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" }) : "";

  if (result) {
    const statusLabel = result.status === "PENDING" ? "Pending administrator approval" : result.status;
    return <div className="container-shell max-w-3xl py-16"><p className="eyebrow">Booking received</p><h1 className="font-display mt-3 text-5xl">Your appointment is saved</h1><div className="mt-8 space-y-3 rounded-[2rem] bg-white p-8 shadow-sm"><p><strong>Reference:</strong> {result.reference} <button className="ml-3 underline" onClick={() => navigator.clipboard.writeText(result.reference)}>Copy</button></p><p><strong>Name:</strong> {name}</p><p><strong>Status:</strong> {statusLabel}</p><p><strong>Services:</strong> {result.services.map((service) => `${service.nameSnapshot} (PKR ${service.priceSnapshot.toLocaleString("en-PK")})`).join(", ")}</p><p><strong>When:</strong> {new Date(result.startAt).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })} – {new Date(result.endAt).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" })}</p><p><strong>Estimated total:</strong> PKR {result.totalPrice.toLocaleString("en-PK")}</p><p className="text-sm text-muted">{salon.address} {salon.phone}</p></div><div className="mt-6"><Link href="/" className="inline-block rounded-full border px-5 py-3 text-sm font-bold">Return home</Link></div></div>;
  }

  return <div className="container-shell py-16">
    <p className="eyebrow">Appointment</p><h1 className="font-display mt-3 text-5xl">Book an appointment</h1>
    <div className="mt-8 flex gap-2 overflow-x-auto">{steps.map((label, index) => <div key={label} className={`min-w-28 rounded-full px-4 py-2 text-center text-xs font-bold ${index === step ? "bg-charcoal text-white" : index < step ? "bg-rose-soft" : "bg-white"}`}>{index < step ? <Check className="mr-1 inline" size={13} /> : null}{index + 1}. {label}</div>)}</div>
    {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    <div className="mt-8 rounded-[2rem] border border-charcoal/10 bg-white p-6 md:p-10">
      {step === 0 && <><h2 className="font-display text-3xl">Select a service</h2><label className="mt-5 block text-sm font-bold">Salon<select value={salonId} onChange={(event) => { setSelectedServices([]); setDate(""); setTime(""); setSlots(null); setSalon({}); setStep(0); setSalonId(event.target.value); }} className="mt-2 block w-full max-w-xl rounded-xl border p-3">{salons.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>{!salon.id ? <p className="mt-5 text-sm text-muted">Loading services…</p> : <div className="mt-6 grid gap-3 md:grid-cols-2">{services.map((service) => <button key={service.id} type="button" onClick={() => { setSelectedServices(current => current.includes(service.id) ? current.filter(id => id !== service.id) : [...current, service.id]); setSlots(null); setTime(""); }} className={`rounded-2xl border p-5 text-left ${selectedServices.includes(service.id) ? "border-rose bg-rose-soft/70" : "border-charcoal/10"}`}><strong>{service.name}</strong><p className="mt-1 text-sm text-muted">{service.gender} · PKR {Number(service.price).toLocaleString("en-PK")} · {service.durationMin} min</p>{service.isDemo && <p className="mt-2 text-xs text-amber-800">Demo price/details pending salon-owner approval.</p>}</button>)}</div>}</>}
      {step === 1 && <><h2 className="font-display text-3xl">Select a date and time</h2><p className="mt-2 text-sm text-muted">{salon.name} · Open {salon.openTime ?? "11:00"}–{salon.closeTime ?? "23:00"} (Asia/Karachi)</p><label className="mt-6 block text-sm font-bold">Date<input type="date" value={date} min={karachiToday()} onChange={(event) => { setDate(event.target.value); setSlots(null); setTime(""); }} className="mt-2 block w-full max-w-xs rounded-xl border p-3" /></label><div className="mt-4 flex flex-wrap gap-2">{slots?.map((slot) => <button key={slot} type="button" onClick={() => setTime(slot)} className={`rounded-xl border px-3 py-2 text-sm ${time === slot ? "bg-charcoal text-white" : "bg-white"}`}>{new Date(slot).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" })}</button>)}{date && slots === null && <p className="text-sm text-muted">Checking available times…</p>}{date && slots?.length === 0 && <p className="text-sm text-muted">No open times for the selected services on this date.</p>}</div>{time && <p className="mt-4 text-sm">Selected {new Date(time).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" })} – {endLabel}</p>}</>}
      {step === 2 && <><h2 className="font-display text-3xl">Your details</h2><div className="mt-6 grid gap-4 md:grid-cols-2"><label className="text-sm font-bold">Full name<input value={name} onChange={(event) => setName(event.target.value)} className="mt-2 w-full rounded-xl border p-3 font-normal" /></label><label className="text-sm font-bold">Phone<input value={phone} onChange={(event) => setPhone(event.target.value)} placeholder="03001234567" className="mt-2 w-full rounded-xl border p-3 font-normal" /></label><label className="text-sm font-bold md:col-span-2">Email, optional<input value={email} onChange={(event) => setEmail(event.target.value)} type="email" className="mt-2 w-full rounded-xl border p-3 font-normal" /></label><label className="text-sm font-bold md:col-span-2">Special requests, optional<textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-2 w-full rounded-xl border p-3 font-normal" /></label></div><label className="mt-4 flex gap-2 text-sm"><input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} /> I agree to the booking and cancellation policies.</label><p className="mt-3 text-sm text-muted">{salon.cancellationPolicy} {salon.reschedulingPolicy}</p></>}
      {step === 3 && <><h2 className="font-display text-3xl">Review and confirm</h2><ul className="mt-6 space-y-2">{chosen.map((service) => <li key={service.id} className="text-sm"><div className="flex justify-between"><span>{service.name}</span><span>PKR {Number(service.price).toLocaleString("en-PK")}</span></div>{service.isDemo && <p className="mt-1 text-xs text-amber-800">Demo price/details pending salon-owner approval.</p>}</li>)}</ul><p className="mt-4 text-sm">Total PKR {totalPrice.toLocaleString("en-PK")} · {totalDuration} min</p><p className="mt-2 text-sm">{date} · {time && new Date(time).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Karachi" })} – {endLabel}</p><p className="mt-2 text-sm">{name} · {phone} {email}</p><p className="mt-4 text-sm text-muted">{salon.autoApproval === false ? "This request will stay pending until an administrator confirms it." : "If the salon uses automatic approval, a successful booking is confirmed."}</p></>}
      {chosen.length > 0 && step < 3 && <p className="mt-6 text-sm font-semibold">{chosen.length} selected · PKR {totalPrice.toLocaleString("en-PK")} · {totalDuration} min <button className="ml-3 underline" onClick={() => setSelectedServices([])}>Clear</button></p>}
    </div>
    <div className="mt-5 flex justify-between"><button disabled={step === 0 || submitting} onClick={() => setStep(step - 1)} className="rounded-full border px-5 py-3 disabled:opacity-30">Back</button><button disabled={submitting} onClick={() => step === 3 ? confirm() : next()} className="rounded-full bg-charcoal px-6 py-3 font-bold text-white disabled:opacity-60">{submitting ? "Saving…" : step === 3 ? "Confirm appointment" : "Continue"}</button></div>
  </div>;
}
