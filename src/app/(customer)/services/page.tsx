"use client";
import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type DatabaseService={id:string,name:string,description:string|null,imageUrl:string|null,price:string|number,durationMin:number,category:{name:string}};

export default function ServicesPage() {
  const [query,setQuery]=useState(""); const [category,setCategory]=useState("All"); const [items,setItems]=useState<DatabaseService[]>([]);
  useEffect(()=>{fetch("/api/services").then(r=>r.json()).then(v=>setItems(v.data??[]));},[]);
  const categories=["All",...Array.from(new Set(items.map(s=>s.category.name)))];
  const filtered=useMemo(()=>items.filter(s=>(category==="All"||s.category.name===category)&&s.name.toLowerCase().includes(query.toLowerCase())),[items,query,category]);
  return <div className="container-shell py-16">
    <p className="eyebrow">Services</p><h1 className="font-display mt-3 text-5xl">Find your ritual</h1>
    <div className="mt-8 flex flex-col gap-3 md:flex-row"><label className="relative flex-1"><Search className="absolute left-4 top-3.5 text-muted" size={19}/><input value={query} onChange={e=>setQuery(e.target.value)} className="focus-ring w-full rounded-full border border-charcoal/15 py-3 pl-12 pr-4" placeholder="Search services"/></label><div className="flex gap-2 overflow-x-auto">{categories.map(c=><button key={c} onClick={()=>setCategory(c)} className={`rounded-full px-4 py-3 text-sm font-bold ${category===c?"bg-charcoal text-white":"border border-charcoal/15"}`}>{c}</button>)}</div></div>
    <p className="mt-6 text-xs text-muted">Live database services</p>
    <div className="mt-5 grid gap-6 md:grid-cols-2">{filtered.map(s=><article key={s.id} className="grid overflow-hidden rounded-3xl border border-charcoal/10 sm:grid-cols-[220px_1fr]">{s.imageUrl?<img src={s.imageUrl} alt={s.name} className="min-h-52 h-full w-full object-cover"/>:<div className="grid min-h-52 place-items-center bg-rose-soft font-display text-3xl text-rose">B</div>}<div className="p-6"><p className="text-xs text-gold">{s.category.name} · {s.durationMin} min</p><h2 className="mt-2 font-display text-2xl">{s.name}</h2><p className="mt-3 text-sm leading-6 text-muted">{s.description}</p><div className="mt-5 flex items-center justify-between"><strong>PKR {Number(s.price).toLocaleString("en-PK")}</strong><Link href={`/booking?service=${encodeURIComponent(s.id)}`} className="text-sm font-bold underline">Book</Link></div></div></article>)}</div>
  </div>;
}
