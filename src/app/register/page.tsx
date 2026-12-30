"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";

export default function SalonRegistrationPage() {
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const [registrationsEnabled, setRegistrationsEnabled] = useState<boolean | null>(null);
  const [platformName, setPlatformName] = useState("Beautique");

  useEffect(() => {
    fetch("/api/public/platform")
      .then(async (response) => {
        if (!response.ok) throw new Error("Unable to load platform settings.");
        const body = await response.json();
        setRegistrationsEnabled(body.data?.salonRegistrationsEnabled !== false);
        if (typeof body.data?.platformName === "string") setPlatformName(body.data.platformName);
      })
      .catch(() => {
        setError("Registration availability could not be verified. Please try again later.");
        setRegistrationsEnabled(false);
      });
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries()) as Record<string, FormDataEntryValue>;
    for (const [fieldName, imageField] of [["logoUrl", "logo"], ["coverImageUrl", "coverImage"]] as const) {
      const file = form.get(imageField);
      if (file instanceof File && file.size > 0) {
        const uploadData = new FormData();
        uploadData.append("file", file);
        const uploadResponse = await fetch("/api/salons/upload", { method: "POST", body: uploadData });
        const uploadBody = await uploadResponse.json();
        if (!uploadResponse.ok) {
          setLoading(false);
          setError(uploadBody.error || "Image upload failed.");
          return;
        }
        payload[fieldName] = uploadBody.url;
      }
    }
    const response = await fetch("/api/salons/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const body = await response.json();
    setLoading(false);
    if (!response.ok) setError(body.error || "Registration could not be completed.");
    else setSuccess(true);
  }

  if (registrationsEnabled === null) return <main className="grid min-h-[70vh] place-items-center px-5 py-16"><p className="text-sm text-muted">Checking registration availability…</p></main>;

  if (!registrationsEnabled) return (
    <main className="grid min-h-[70vh] place-items-center px-5 py-16">
      <section className="max-w-xl rounded-3xl border border-charcoal/10 bg-white p-8 text-center shadow-sm">
        <p className="eyebrow">Salon registration</p>
        <h1 className="mt-3 font-display text-4xl">Registrations are currently closed</h1>
        <p className="mt-4 text-muted">{error || "Please check back later or contact the platform team."}</p>
      </section>
    </main>
  );

  if (success) return (
    <main className="grid min-h-[70vh] place-items-center px-5 py-16">
      <section className="max-w-xl rounded-3xl border border-charcoal/10 bg-white p-8 text-center shadow-sm">
        <p className="eyebrow">Registration received</p>
        <h1 className="mt-3 font-display text-4xl">Your salon is pending approval</h1>
        <p className="mt-4 text-muted">A {platformName} administrator will review your information. Your dashboard becomes available after approval.</p>
        <a href="/salon/login" className="mt-6 inline-block rounded-full bg-charcoal px-5 py-3 font-bold text-white">Salon Login</a>
      </section>
    </main>
  );

  return (
    <main className="px-5 py-12">
      <section className="mx-auto max-w-3xl rounded-[2rem] border border-charcoal/10 bg-white p-6 shadow-sm md:p-10">
        <p className="eyebrow">Partner with {platformName}</p>
        <h1 className="mt-3 font-display text-4xl md:text-5xl">Register your salon</h1>
        <p className="mt-3 text-muted">Create your salon profile and administrator account. Registration is reviewed before activation.</p>
        <form onSubmit={submit} className="mt-8 grid gap-5 md:grid-cols-2">
          <label className="text-sm font-bold">Salon name<input name="salonName" required className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold">Owner or administrator name<input name="ownerName" required className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold">Business email<input name="email" type="email" required className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold">Contact number<input name="phone" required placeholder="03001234567" className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold md:col-span-2">Salon address<input name="address" required className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold">City<input name="city" required className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold">Password<input name="password" type="password" minLength={10} required className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold">Confirm password<input name="confirmPassword" type="password" minLength={10} required className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold md:col-span-2">Salon description<textarea name="description" rows={4} className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold">Salon logo<input name="logo" type="file" accept="image/*" className="mt-2 w-full rounded-xl border p-3" /></label>
          <label className="text-sm font-bold">Cover image<input name="coverImage" type="file" accept="image/*" className="mt-2 w-full rounded-xl border p-3" /></label>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700 md:col-span-2">{error}</p>}
          <button disabled={loading} className="rounded-xl bg-charcoal px-5 py-3 font-bold text-white md:col-span-2">{loading ? "Submitting..." : "Submit registration"}</button>
        </form>
      </section>
    </main>
  );
}
