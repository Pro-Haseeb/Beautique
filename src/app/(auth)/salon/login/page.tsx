"use client";

import { Sparkles } from "lucide-react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function SalonLoginPage() {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);
    const form = new FormData(event.currentTarget);
    const result = await signIn("credentials", {
      email: String(form.get("email")),
      password: String(form.get("password")),
      redirect: false,
    });
    setLoading(false);
    if (result?.error) {
      setError("Login unavailable. Check your details or confirm that your salon registration is approved.");
      return;
    }
    const sessionResponse = await fetch("/api/auth/session");
    const session = await sessionResponse.json();
    if (session?.user?.role !== "SALON_ADMIN") {
      setError("This login is only for approved salon administrators.");
      return;
    }
    router.replace("/admin");
    router.refresh();
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#292625] px-5">
      <section className="w-full max-w-[420px] rounded-[28px] bg-[#fffdf8] px-7 py-10 shadow-2xl sm:px-10">
        <div className="mx-auto grid size-14 place-items-center rounded-full bg-[#292625] text-[#c8a96b]"><Sparkles /></div>
        <p className="mt-6 text-center text-xs font-bold uppercase tracking-[0.18em] text-[#9c7652]">Salon Partner</p>
        <h1 className="mt-2 text-center font-display text-4xl">Salon login</h1>
        <p className="mt-3 text-center text-sm text-muted">Sign in with the email and password used for salon registration.</p>
        <form onSubmit={submit} className="mt-8 space-y-5">
          <label className="block text-sm font-bold">Business email<input name="email" type="email" required autoComplete="email" className="mt-2 w-full rounded-xl border border-charcoal/15 px-4 py-3" /></label>
          <label className="block text-sm font-bold">Password<input name="password" type="password" required autoComplete="current-password" className="mt-2 w-full rounded-xl border border-charcoal/15 px-4 py-3" /></label>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          <button disabled={loading} className="w-full rounded-xl bg-[#292625] px-5 py-3.5 font-bold text-white disabled:opacity-60">{loading ? "Signing in..." : "Sign in"}</button>
        </form>
        <p className="mt-6 text-center text-sm text-muted">New salon? <a href="/register" className="font-bold text-rose">Register here</a></p>
      </section>
    </main>
  );
}
