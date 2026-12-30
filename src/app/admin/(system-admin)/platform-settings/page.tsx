"use client";

import { FormEvent, useEffect, useState } from "react";

type Settings = {
  platformName: string;
  logoUrl: string | null;
  tagline: string;
  contactEmail: string | null;
  contactNumber: string | null;
  description: string;
  termsAndConditions: string;
  privacyPolicy: string;
  salonRegistrationsEnabled: boolean;
};

const emptySettings: Settings = {
  platformName: "Beautique",
  logoUrl: "",
  tagline: "",
  contactEmail: "",
  contactNumber: "",
  description: "",
  termsAndConditions: "",
  privacyPolicy: "",
  salonRegistrationsEnabled: true,
};

export default function PlatformSettingsPage() {
  const [settings, setSettings] = useState<Settings>(emptySettings);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/admin/platform-settings")
      .then(async (response) => {
        const body = await response.json();
        if (!response.ok) throw new Error(body.error || "Unable to load platform settings.");
        setSettings({ ...emptySettings, ...body.data });
      })
      .catch((reason) => setError(reason instanceof Error ? reason.message : "Unable to load platform settings."))
      .finally(() => setLoading(false));
  }, []);

  function change(field: keyof Settings, value: string | boolean) {
    setSettings((current) => ({ ...current, [field]: value }));
    setSaved(false);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch("/api/admin/platform-settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to save platform settings.");
      setSettings({ ...emptySettings, ...body.data });
      setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to save platform settings.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p className="rounded-2xl border bg-white p-6 text-sm text-muted">Loading platform settings…</p>;

  return (
    <section>
      <p className="eyebrow">Platform administration</p>
      <h1 className="mt-2 font-display text-4xl">Platform settings</h1>
      <p className="mt-2 text-sm text-muted">Public brand and contact details, legal text, and salon registration availability.</p>
      {error && <p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {saved && <p role="status" className="mt-5 rounded-xl bg-green-50 p-3 text-sm text-green-800">Platform settings saved.</p>}
      <form onSubmit={submit} className="mt-6 space-y-5 rounded-2xl border bg-white p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-bold">Platform name<input required minLength={2} maxLength={80} value={settings.platformName} onChange={(event) => change("platformName", event.target.value)} className="mt-2 w-full rounded-xl border p-3 font-normal" /></label>
          <label className="text-sm font-bold">Tagline<input maxLength={160} value={settings.tagline} onChange={(event) => change("tagline", event.target.value)} className="mt-2 w-full rounded-xl border p-3 font-normal" /></label>
          <label className="text-sm font-bold sm:col-span-2">Logo URL<input type="url" maxLength={2048} value={settings.logoUrl || ""} onChange={(event) => change("logoUrl", event.target.value)} placeholder="https://…" className="mt-2 w-full rounded-xl border p-3 font-normal" /><span className="mt-1 block text-xs font-normal text-muted">Use a publicly accessible image URL.</span></label>
          <label className="text-sm font-bold">Contact email<input type="email" maxLength={254} value={settings.contactEmail || ""} onChange={(event) => change("contactEmail", event.target.value)} className="mt-2 w-full rounded-xl border p-3 font-normal" /></label>
          <label className="text-sm font-bold">Contact number<input maxLength={30} value={settings.contactNumber || ""} onChange={(event) => change("contactNumber", event.target.value)} className="mt-2 w-full rounded-xl border p-3 font-normal" /></label>
        </div>
        <label className="block text-sm font-bold">Platform description<textarea maxLength={2000} rows={4} value={settings.description} onChange={(event) => change("description", event.target.value)} className="mt-2 w-full rounded-xl border p-3 font-normal" /></label>
        <label className="block text-sm font-bold">Terms and conditions<textarea maxLength={20000} rows={8} value={settings.termsAndConditions} onChange={(event) => change("termsAndConditions", event.target.value)} className="mt-2 w-full rounded-xl border p-3 font-normal" /></label>
        <label className="block text-sm font-bold">Privacy policy<textarea maxLength={20000} rows={8} value={settings.privacyPolicy} onChange={(event) => change("privacyPolicy", event.target.value)} className="mt-2 w-full rounded-xl border p-3 font-normal" /></label>
        <label className="flex items-start gap-3 rounded-xl bg-[#f7f5f1] p-4 text-sm">
          <input type="checkbox" checked={settings.salonRegistrationsEnabled} onChange={(event) => change("salonRegistrationsEnabled", event.target.checked)} className="mt-1 size-4 accent-charcoal" />
          <span><strong>Accept new salon registrations</strong><span className="mt-1 block text-xs text-muted">When disabled, the registration form is closed and the registration API rejects new requests.</span></span>
        </label>
        <button disabled={saving} className="rounded-xl bg-charcoal px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{saving ? "Saving…" : "Save settings"}</button>
      </form>
    </section>
  );
}
