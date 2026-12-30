"use client";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type Salon = { phone?: string; whatsapp?: string; email?: string; address?: string; instagram?: string; facebook?: string };
type SalonOption = { id: string; name: string };
type Platform = { platformName?: string; contactEmail?: string | null; contactNumber?: string | null };

export default function ContactPage() {
  const [salon, setSalon] = useState<Salon>({});
  const [platform, setPlatform] = useState<Platform>({});
  const [salons, setSalons] = useState<SalonOption[]>([]);
  const [error, setError] = useState("");
  const [submission, setSubmission] = useState<{ reference: string } | null>(null);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    Promise.all([
      fetch("/api/public/salon").then((response) => response.json()),
      fetch("/api/public/platform").then((response) => response.json()),
      fetch("/api/public/salons").then((response) => response.json()),
    ]).then(([salonBody, platformBody, salonListBody]) => {
      setSalon(salonBody.data ?? {});
      setPlatform(platformBody.data ?? {});
      setSalons(salonListBody.data ?? []);
    }).catch(() => setError("Contact information could not be loaded."));
  }, []);
  const whatsapp = (salon.whatsapp || "").replace(/[^\d]/g, "");
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const payload = Object.fromEntries(form.entries());
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = await response.json();
      if (!response.ok) {
        setError(body.error || "Your message could not be submitted.");
        return;
      }
      setSubmission(body.data);
      formElement.reset();
    } catch {
      setError("Unable to reach the server. Your message was not submitted.");
    } finally {
      setLoading(false);
    }
  }

  return <div className="container-shell py-16">
    <p className="eyebrow">Contact us</p>
    <h1 className="font-display mt-3 text-5xl">Contact {platform.platformName || "Beautique"}</h1>
    <div className="mt-8 grid gap-6 lg:grid-cols-[.8fr_1.2fr]">
      <div className="space-y-3 rounded-3xl bg-white p-8 shadow-sm">
        <p>{salon.address || "Address is configured in salon settings."}</p>
        <p>{platform.contactNumber || salon.phone}</p>
        <p>{platform.contactEmail || salon.email}</p>
        {whatsapp && <a className="inline-block font-bold text-rose" href={`https://wa.me/${whatsapp}`} target="_blank" rel="noreferrer">WhatsApp chat</a>}
        {salon.instagram && <p>Instagram: {salon.instagram}</p>}
        {salon.facebook && <p>Facebook: {salon.facebook}</p>}
        <p className="text-sm text-muted">WhatsApp opens a manual chat. No automated WhatsApp message is sent.</p>
      </div>
      <section className="rounded-3xl bg-white p-6 shadow-sm sm:p-8">
        <h2 className="font-display text-3xl">Send a message</h2>
        {submission && <p role="status" className="mt-4 rounded-xl bg-green-50 p-4 text-sm text-green-900">Your message was saved. Reference: <strong>{submission.reference}</strong></p>}
        {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}
        <form onSubmit={submit} className="mt-5 grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-bold">Your name<input name="name" required minLength={2} maxLength={100} className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold">Email<input name="email" type="email" required maxLength={254} className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold">Phone, optional<input name="phone" type="tel" maxLength={30} className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold">Salon, optional<select name="salonId" defaultValue="" className="mt-2 w-full rounded-xl border p-3"><option value="">Not related to a salon</option>{salons.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <label className="text-sm font-bold sm:col-span-2">Booking reference, optional<input name="bookingReference" maxLength={40} className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold sm:col-span-2">Subject<input name="subject" required minLength={3} maxLength={160} className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold sm:col-span-2">Message<textarea name="message" required minLength={10} maxLength={5000} rows={6} className="mt-2 w-full rounded-xl border p-3" /></label>
          <label aria-hidden="true" className="absolute -left-[10000px] h-px w-px overflow-hidden">Leave this field empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
          <button disabled={loading} className="rounded-xl bg-charcoal px-5 py-3 font-bold text-white disabled:opacity-60 sm:col-span-2">{loading ? "Sending…" : "Send message"}</button>
        </form>
      </section>
    </div>
  </div>;
}
