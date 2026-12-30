"use client";

import { ArrowRight, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import Link from "next/link";

const steps = [
  { title: "Choose a salon and services", description: "Explore salon listings, then select the services you want and check their listed prices and durations." },
  { title: "Pick an available time", description: "Choose a date and one of the available appointment times for that salon." },
  { title: "Add your details", description: "Enter your contact details, review the salon's booking policies, and check your appointment summary." },
  { title: "Track your appointment", description: "Your booking may be confirmed right away or await salon approval. Use your mobile number to manage it." },
];
const platformHighlights = [
  { title: "Explore salons in one place", description: "Browse salon profiles and discover the services each one offers." },
  { title: "See service details upfront", description: "Review listed prices and durations before choosing what to book." },
  { title: "Book and manage with ease", description: "Book without creating an account, then find your appointments using your mobile number." },
];

export default function HomePage() {
  const [salon, setSalon] = useState<{ tagline?: string; description?: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/public/salon")
      .then((response) => response.json())
      .then((salonBody) => { setSalon(salonBody.data); })
      .catch(() => setError("Live salon information could not be loaded."));
  }, []);

  return (
    <>
      <section className="overflow-hidden bg-white">
        <div className="container-shell grid items-center gap-12 py-16 md:grid-cols-[1.05fr_.95fr]">
          <div>
            <p className="eyebrow">Beautique</p>
            <h1 className="font-display mt-5 max-w-xl text-5xl leading-[1.05] md:text-7xl">{salon?.tagline ?? "Your Beauty, Your Way"}</h1>
            <p className="mt-7 max-w-lg text-lg leading-8 text-charcoal/70">{salon?.description}</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="/booking" className="rounded-full bg-rose px-6 py-4 font-bold text-white">Book Appointment <ArrowRight className="ml-2 inline" size={17} /></a>
              <Link href="/salons" className="rounded-full border border-gold/50 px-6 py-4 font-bold text-charcoal">Find a Salon</Link>
            </div>
          </div>
          <img className="h-[520px] w-full rounded-[2.5rem] object-cover" src="https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=1200&q=85" alt="Stylist working on a client's hair in a salon" />
        </div>
      </section>
      {error && <p role="alert" className="container-shell py-6 text-red-700">{error}</p>}
      <section className="bg-rose-soft/60 py-20">
        <div className="container-shell">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">The Beautique experience</p>
            <h2 className="font-display mt-3 text-4xl md:text-5xl">Beauty bookings, made simpler</h2>
            <p className="mt-4 text-muted">Explore salons, compare service details, and keep your appointments in one place.</p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {platformHighlights.map((highlight) => (
              <article key={highlight.title} className="card-hover hover-lift rounded-[2rem] bg-white p-7 shadow-sm">
                <h3 className="font-display text-2xl">{highlight.title}</h3>
                <p className="mt-4 leading-7 text-charcoal/75">{highlight.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="container-shell py-20">
        <h2 className="font-display text-center text-4xl">How it works</h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-2 xl:grid-cols-4">{steps.map((step, index) => <li key={step.title} className="rounded-3xl bg-white p-7 shadow-sm"><p className="text-xs font-bold text-gold">0{index + 1}</p><h3 className="mt-3 font-semibold">{step.title}</h3><p className="mt-3 text-sm leading-6 text-muted">{step.description}</p></li>)}</ol>
      </section>
      <section className="bg-charcoal py-16 text-white">
        <div className="container-shell grid items-center gap-8 md:grid-cols-[1.4fr_.6fr]">
          <div><Sparkles className="text-gold" /><h2 className="font-display mt-4 text-4xl">AI Beauty Assistant</h2><p className="mt-4 max-w-xl text-white/70">Describe your budget, occasion, or the time you have. Recommendations use active Beautique services, prices, and durations.</p></div>
          <a href="/assistant" className="rounded-full bg-white px-6 py-4 text-center font-bold text-charcoal">Try AI Assistant</a>
        </div>
      </section>
      <section className="container-shell grid gap-10 py-20 md:grid-cols-2">
        <div><h2 className="font-display text-4xl">A clearer way to find your next appointment</h2><ul className="mt-6 space-y-3 text-sm leading-7 text-muted"><li>Browse multiple salons from one directory.</li><li>See each salon&apos;s services, listed prices, and appointment availability.</li><li>Book without an account and review your appointment status after booking.</li></ul><Link href="/salons" className="mt-6 inline-flex rounded-full bg-rose px-5 py-3 text-sm font-bold text-white">Explore salons <ArrowRight className="ml-2" size={16} /></Link></div>
        <div className="rounded-[2rem] bg-white p-8 shadow-sm"><h2 className="font-display text-4xl">Your appointments, easy to manage</h2><p className="mt-4 leading-7 text-muted">Look up your bookings with the mobile number you used when booking. You can review their status and cancel or reschedule, subject to the salon&apos;s policies.</p><Link href="/manage" className="mt-6 inline-flex rounded-full border border-charcoal/15 px-5 py-3 text-sm font-bold text-charcoal">Manage appointments <ArrowRight className="ml-2" size={16} /></Link></div>
      </section>
      <section className="container-shell pb-16"><h2 className="font-display text-4xl">Salon gallery</h2><div className="mt-6 grid gap-4 md:grid-cols-3"><img src="https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=800&q=80" alt="Makeup brushes arranged on a salon table" className="h-64 w-full rounded-3xl object-cover" /><img src="https://images.unsplash.com/photo-1519415387722-a1c3bbef716c?auto=format&fit=crop&w=800&q=80" alt="Client receiving a facial treatment" className="h-64 w-full rounded-3xl object-cover" /><img src="https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=800&q=80" alt="Finished manicure on a client's hands" className="h-64 w-full rounded-3xl object-cover" /></div></section>
      <section className="container-shell pb-20"><h2 className="font-display text-4xl">Frequently asked questions</h2><div className="mt-6 space-y-4">
        <details className="rounded-2xl bg-white p-5"><summary className="font-semibold">Do I need an account to book?</summary><p className="mt-3 text-sm leading-6 text-muted">No account is needed. Enter your contact details during booking, then use the same mobile number on <Link href="/manage" className="font-semibold text-rose underline">My Appointments</Link> to look up your bookings.</p></details>
        <details className="rounded-2xl bg-white p-5"><summary className="font-semibold">When is my appointment confirmed?</summary><p className="mt-3 text-sm leading-6 text-muted">Some salons confirm bookings automatically. If a salon requires approval, your booking stays pending until it is reviewed. You can check its status under My Appointments.</p></details>
        <details className="rounded-2xl bg-white p-5"><summary className="font-semibold">Do I pay online through Beautique?</summary><p className="mt-3 text-sm leading-6 text-muted">No. Beautique does not process online payments. The total shown is calculated from the selected salon&apos;s listed service prices.</p></details>
        <details className="rounded-2xl bg-white p-5"><summary className="font-semibold">How can I change or cancel a booking?</summary><p className="mt-3 text-sm leading-6 text-muted">Open My Appointments and search with the mobile number used for booking. Available changes depend on the salon&apos;s cancellation and rescheduling policies.</p></details>
      </div></section>
    </>
  );
}
