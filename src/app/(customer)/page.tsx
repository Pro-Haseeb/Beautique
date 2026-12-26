"use client";

import { ArrowRight, Quote, Sparkles, Star } from "lucide-react";
import { useEffect, useState } from "react";

type Service = { id: string; name: string; description: string | null; imageUrl: string | null; price: number; durationMin: number; featured: boolean; category: { name: string } };
type Hour = { weekday: string; isClosed: boolean; openTime: string | null; closeTime: string | null };

const steps = ["Choose your services.", "Select an available date and time.", "Confirm your appointment.", "Visit the salon."];
const reviews = [
  { name: "Hamza Ahmed", service: "Waxing", quote: "Very professional waxing service and a clean, comfortable experience. The team was gentle, punctual and explained every step clearly." },
  { name: "Ayesha Khan", service: "Facial", quote: "My skin felt refreshed and looked noticeably brighter. The consultation was thoughtful and the entire facial felt luxurious and relaxing." },
  { name: "Sana Malik", service: "Hair Styling", quote: "The styling result was elegant and exactly what I wanted for my event. The appointment started on time and the staff were wonderful." },
];

export default function HomePage() {
  const [services, setServices] = useState<Service[]>([]);
  const [hours, setHours] = useState<Hour[]>([]);
  const [salon, setSalon] = useState<{ tagline?: string; description?: string; phone?: string; email?: string; address?: string } | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([fetch("/api/services").then((response) => response.json()), fetch("/api/public/salon").then((response) => response.json())])
      .then(([serviceBody, salonBody]) => { setServices(serviceBody.data ?? []); setSalon(salonBody.data); setHours(salonBody.data?.hours ?? []); })
      .catch(() => setError("Live salon information could not be loaded."));
  }, []);

  const featured = services.filter((service) => service.featured);
  const shown = (featured.length ? featured : services).slice(0, 4);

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
              <a href="/services" className="rounded-full border border-charcoal/20 px-6 py-4 font-bold">Explore Services</a>
            </div>
          </div>
          <img className="h-[520px] w-full rounded-[2.5rem] object-cover" src="https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=1200&q=85" alt="Stylist working on a client's hair in a salon" />
        </div>
      </section>
      {error && <p role="alert" className="container-shell py-6 text-red-700">{error}</p>}
      <section className="container-shell py-20">
        <p className="eyebrow">Popular services</p>
        <h2 className="font-display mt-3 text-4xl">Featured from the live catalog</h2>
        {!shown.length && <p className="mt-6 text-muted">Active services will appear here after they are added in the administrator dashboard.</p>}
        <div className="mt-9 grid gap-5 md:grid-cols-2 xl:grid-cols-4">
          {shown.map((service) => <article key={service.id} className="card-hover hover-lift overflow-hidden rounded-3xl border border-charcoal/10 bg-white shadow-sm">
            {service.imageUrl ? <img src={service.imageUrl} alt="" className="h-52 w-full object-cover" /> : <div className="grid h-52 place-items-center bg-rose-soft font-display text-3xl text-rose">B</div>}
            <div className="p-5">
              <h3 className="font-bold">{service.name}</h3>
              <p className="mt-2 text-sm leading-6 text-muted">{service.description}</p>
              <p className="mt-3 text-sm">PKR {Number(service.price).toLocaleString("en-PK")} · {service.durationMin} min</p>
              <a href={`/booking?service=${service.id}`} className="mt-4 inline-block text-sm font-bold text-rose">Book Now</a>
            </div>
          </article>)}
        </div>
      </section>
      <section className="bg-rose-soft/60 py-20">
        <div className="container-shell">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Customer reviews</p>
            <h2 className="font-display mt-3 text-4xl md:text-5xl">Loved by our guests</h2>
            <p className="mt-4 text-muted">A few kind words from customers who visited Beautique.</p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {reviews.map((review) => (
              <article key={review.name} className="card-hover hover-lift relative rounded-[2rem] bg-white p-7 shadow-sm">
                <Quote className="absolute right-7 top-7 text-rose/20" size={38} />
                <div className="flex gap-1 text-gold" aria-label="5 out of 5 stars">
                  {[0,1,2,3,4].map((star) => <Star key={star} size={17} fill="currentColor" />)}
                </div>
                <p className="mt-5 leading-7 text-charcoal/75">&ldquo;{review.quote}&rdquo;</p>
                <div className="mt-6 border-t border-charcoal/10 pt-5">
                  <p className="font-bold">{review.name}</p>
                  <p className="mt-1 text-xs text-muted">{review.service} customer</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="container-shell py-20">
        <h2 className="font-display text-center text-4xl">How it works</h2>
        <ol className="mt-10 grid gap-6 md:grid-cols-4">{steps.map((step, index) => <li key={step} className="rounded-3xl bg-white p-7 shadow-sm"><p className="text-xs font-bold text-gold">0{index + 1}</p><p className="mt-3 font-semibold">{step}</p></li>)}</ol>
      </section>
      <section className="bg-charcoal py-16 text-white">
        <div className="container-shell grid items-center gap-8 md:grid-cols-[1.4fr_.6fr]">
          <div><Sparkles className="text-gold" /><h2 className="font-display mt-4 text-4xl">AI Beauty Assistant</h2><p className="mt-4 max-w-xl text-white/70">Describe your budget, occasion, or the time you have. Recommendations use active Beautique services, prices, and durations.</p></div>
          <a href="/assistant" className="rounded-full bg-white px-6 py-4 text-center font-bold text-charcoal">Try AI Assistant</a>
        </div>
      </section>
      <section className="container-shell grid gap-10 py-20 md:grid-cols-2">
        <div><h2 className="font-display text-4xl">Why choose Beautique</h2><ul className="mt-6 space-y-3 text-sm leading-7 text-muted"><li>Guests can book without creating an account.</li><li>Times come from staff schedules, leave, breaks, and existing appointments.</li><li>The salon assigns a qualified stylist. Guests do not choose staff.</li><li>Prices and hours are managed from the administrator dashboard.</li></ul></div>
        <div><h2 className="font-display text-4xl">Opening hours</h2><ul className="mt-6 space-y-2 text-sm">{hours.map((hour) => <li key={hour.weekday} className="flex justify-between border-b border-charcoal/10 py-2"><span>{hour.weekday}</span><span>{hour.isClosed ? "Closed" : `${hour.openTime} – ${hour.closeTime}`}</span></li>)}</ul></div>
      </section>
      <section className="container-shell pb-16"><h2 className="font-display text-4xl">Salon gallery</h2><div className="mt-6 grid gap-4 md:grid-cols-3"><img src="https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=800&q=80" alt="Makeup brushes arranged on a salon table" className="h-64 w-full rounded-3xl object-cover" /><img src="https://images.unsplash.com/photo-1519415387722-a1c3bbef716c?auto=format&fit=crop&w=800&q=80" alt="Client receiving a facial treatment" className="h-64 w-full rounded-3xl object-cover" /><img src="https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=800&q=80" alt="Finished manicure on a client's hands" className="h-64 w-full rounded-3xl object-cover" /></div></section>
      <section className="container-shell pb-20"><h2 className="font-display text-4xl">Questions</h2><div className="mt-6 space-y-4"><details className="rounded-2xl bg-white p-5"><summary className="font-semibold">Do I need an account?</summary><p className="mt-3 text-sm text-muted">No. Bring your booking reference and the phone number used for the appointment.</p></details><details className="rounded-2xl bg-white p-5"><summary className="font-semibold">Is the price a payment?</summary><p className="mt-3 text-sm text-muted">The total is an estimate from current service prices. Beautique does not take online payments.</p></details><details className="rounded-2xl bg-white p-5"><summary className="font-semibold">Where is the salon?</summary><p className="mt-3 text-sm text-muted">{salon?.address || "The address is published from salon settings."} {salon?.phone} {salon?.email}</p></details></div></section>
    </>
  );
}
