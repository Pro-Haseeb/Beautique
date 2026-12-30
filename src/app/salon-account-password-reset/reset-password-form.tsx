"use client";

import { FormEvent, useState } from "react";

export default function SalonAccountPasswordResetForm({ token }: { token: string }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const response = await fetch("/api/salon-account-password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, password, confirmPassword }),
      });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Password reset could not be completed.");
      setSuccess(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Password reset could not be completed.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="grid min-h-[70vh] place-items-center px-5 py-12">
      <section className="w-full max-w-xl rounded-3xl border border-charcoal/10 bg-white p-6 shadow-sm sm:p-9">
        <p className="eyebrow">Salon account security</p>
        <h1 className="mt-2 font-display text-4xl">Reset your password</h1>
        {success ? <><p role="status" className="mt-5 rounded-xl bg-green-50 p-4 text-sm text-green-900">Password reset complete. All previous salon-admin sessions have been invalidated.</p><a href="/salon/login" className="mt-5 inline-block rounded-xl bg-charcoal px-5 py-3 font-bold text-white">Sign in</a></>
          : <form onSubmit={submit} className="mt-6 space-y-4">
            {!token && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">This reset link is invalid or expired.</p>}
            <label className="block text-sm font-bold">New password<input required minLength={10} maxLength={128} type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border p-3" /></label>
            <label className="block text-sm font-bold">Confirm new password<input required minLength={10} maxLength={128} type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className="mt-2 w-full rounded-xl border p-3" /></label>
            {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <button disabled={loading || !token} className="w-full rounded-xl bg-charcoal px-5 py-3 font-bold text-white disabled:opacity-50">{loading ? "Saving…" : "Set new password"}</button>
          </form>}
      </section>
    </main>
  );
}
