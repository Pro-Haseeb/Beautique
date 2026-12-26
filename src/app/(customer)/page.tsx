import Image from "next/image";
import { ArrowRight, CalendarCheck, Sparkles, WandSparkles } from "lucide-react";
import { mockServices } from "@/data/mock";

export default function HomePage() {
  return (
    <>
      <section className="overflow-hidden bg-cream">
        <div className="container-shell grid min-h-[650px] items-center gap-12 py-16 md:grid-cols-[1.05fr_.95fr]">
          <div>
            <p className="eyebrow">Beauty, thoughtfully curated</p>
            <h1 className="font-display mt-5 max-w-xl text-5xl leading-[1.05] md:text-7xl">Your beauty, <em className="font-normal text-rose">your way.</em></h1>
            <p className="mt-7 max-w-lg text-lg leading-8 text-charcoal/70">Discover considered treatments, exceptional artists and a simpler way to plan your salon experience.</p>
            <div className="mt-9 flex flex-wrap gap-3">
              <a href="/booking" className="focus-ring rounded-full bg-charcoal px-6 py-4 font-bold text-white">Book appointment <ArrowRight className="ml-2 inline" size={17}/></a>
              <a href="/assistant" className="focus-ring rounded-full border border-charcoal/20 px-6 py-4 font-bold"><Sparkles className="mr-2 inline" size={17}/>AI beauty assistant</a>
            </div>
          </div>
          <div className="relative">
            <Image className="h-[520px] w-full rounded-[2.5rem] object-cover" src="https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=1200&q=85" alt="Salon beauty treatment" width={1200} height={520} priority />
            <div className="absolute -bottom-5 left-5 rounded-2xl bg-white p-5 shadow-xl"><p className="text-xs uppercase tracking-widest text-muted">Personalised care</p><p className="mt-1 font-bold">For every beauty ritual</p></div>
          </div>
        </div>
      </section>
      <section className="container-shell py-20">
        <p className="eyebrow">The Beautique edit</p><h2 className="font-display mt-3 text-4xl">Featured services</h2>
        <div className="mt-9 grid gap-5 md:grid-cols-4">
          {mockServices.map(s => <a href="/services" key={s.name} className="group overflow-hidden rounded-3xl border border-charcoal/10 bg-white">
            <Image src={s.image} alt="" className="h-52 w-full object-cover transition duration-500 group-hover:scale-[1.03]" width={900} height={208} />
            <div className="p-5"><p className="text-xs text-muted">{s.category} · {s.duration}</p><h3 className="mt-2 font-bold">{s.name}</h3><p className="mt-3 text-sm text-gold">PKR {s.price.toLocaleString("en-PK")}</p></div>
          </a>)}
        </div>
      </section>
      <section className="bg-charcoal py-20 text-white">
        <div className="container-shell grid gap-12 md:grid-cols-2">
          <div><p className="eyebrow text-gold">Beauty packages</p><h2 className="font-display mt-3 text-4xl">A ritual, beautifully composed.</h2></div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[["Glow Reset", "Facial · brow · finish", "PKR 9,500"],["Occasion Edit", "Hair · makeup · styling", "PKR 16,500"]].map(p => <div key={p[0]} className="rounded-3xl border border-white/15 p-6"><WandSparkles className="text-gold"/><h3 className="mt-8 font-display text-2xl">{p[0]}</h3><p className="mt-2 text-sm text-white/60">{p[1]}</p><p className="mt-6 font-bold">{p[2]}</p></div>)}
          </div>
        </div>
      </section>
      <section className="container-shell py-20">
        <h2 className="font-display text-center text-4xl">How booking works</h2>
        <div className="mt-10 grid gap-6 md:grid-cols-3">
          {[["01","Choose","Explore services and find your ritual."],["02","Personalise","Select your preferred artist and time."],["03","Confirm","Review and receive your demo reference."]].map(x => <div key={x[0]} className="rounded-3xl bg-cream p-7"><CalendarCheck className="text-rose"/><p className="mt-8 text-xs font-bold text-gold">{x[0]}</p><h3 className="mt-2 text-xl font-bold">{x[1]}</h3><p className="mt-3 text-sm leading-6 text-muted">{x[2]}</p></div>)}
        </div>
      </section>
      <section id="about" className="border-y border-charcoal/10 py-16"><div className="container-shell grid gap-8 md:grid-cols-2"><h2 className="font-display text-4xl">About Beautique</h2><p className="leading-8 text-muted">Beautique is a premium salon booking concept designed to make discovery, consultation and appointment planning feel effortless. This Phase 1 experience demonstrates the customer journey and management interface using temporary data.</p></div></section>
      <section className="container-shell py-16"><div className="grid gap-8 rounded-[2rem] bg-rose-soft p-8 md:grid-cols-2 md:p-12"><div><p className="eyebrow">Contact</p><h2 className="font-display mt-3 text-4xl">Let’s plan your visit.</h2></div><div className="text-sm leading-7"><p>Demo enquiries</p><p>hello@beautique.demo</p><p>Karachi, Pakistan · Asia/Karachi</p></div></div></section>
    </>
  );
}
