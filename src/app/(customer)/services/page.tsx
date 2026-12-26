"use client";
import { Search } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

type DatabaseService={id:string,name:string,description:string|null,imageUrl:string|null,price:string|number,durationMin:number,featured:boolean,category:{name:string}};

export default function ServicesPage() {
  const [query,setQuery]=useState(""); const [category,setCategory]=useState("All"); const [maxPrice,setMaxPrice]=useState<number|null>(null); const [items,setItems]=useState<DatabaseService[]>([]);
  useEffect(()=>{
    const requested=new URLSearchParams(window.location.search).get("category");
    fetch("/api/services").then(r=>r.json()).then(v=>{
      setItems(v.data??[]);
      if(requested)setCategory(requested);
    }).catch(()=>setItems([]));
  },[]);
  const categories=["All",...Array.from(new Set(items.map(s=>s.category.name)))];
  const filtered=useMemo(()=>items.filter(s=>(category==="All"||s.category.name===category)&&s.name.toLowerCase().includes(query.toLowerCase())&&(!maxPrice||Number(s.price)<=maxPrice)),[items,query,category,maxPrice]);
  const budgets=[{label:"Any budget",value:null},{label:"Up to PKR 3,000",value:3000},{label:"Up to PKR 5,000",value:5000},{label:"Up to PKR 10,000",value:10000}];
  return <div className="container-shell py-16">
    <p className="eyebrow">Services</p><h1 className="font-display mt-3 text-5xl">Find your ritual</h1>
    <div className="mt-8 flex flex-col gap-3 md:flex-row"><label className="relative flex-1"><Search className="absolute left-4 top-3.5 text-muted" size={19}/><input value={query} onChange={e=>setQuery(e.target.value)} aria-label="Search services" className="focus-ring w-full rounded-full border border-charcoal/15 py-3 pl-12 pr-4" placeholder="Search services"/></label></div>
    <div className="mt-5"><p className="mb-3 text-sm font-bold">Filter by budget</p><div className="flex gap-2 overflow-x-auto pb-2">{budgets.map(budget=><button key={budget.label} type="button" onClick={()=>setMaxPrice(budget.value)} className={`whitespace-nowrap rounded-full px-4 py-2.5 text-sm font-bold ${maxPrice===budget.value?"bg-rose text-white":"border border-charcoal/15 bg-white"}`}>{budget.label}</button>)}</div></div>
    <div className="mt-4 flex gap-2 overflow-x-auto">{categories.map(c=><button key={c} onClick={()=>setCategory(c)} className={`rounded-full px-4 py-3 text-sm font-bold ${category===c?"bg-charcoal text-white":"border border-charcoal/15"}`}>{c}</button>)}</div>
    <p className="mt-6 text-xs text-muted">Live database services</p>
    <div className="mt-5 grid gap-6 md:grid-cols-2">{filtered.map(s=><article key={s.id} className="grid overflow-hidden rounded-3xl border border-charcoal/10 sm:grid-cols-[220px_1fr]">{s.imageUrl?<img src={s.imageUrl} alt={s.name} className="min-h-52 h-full w-full object-cover"/>:<div className="grid min-h-52 place-items-center bg-rose-soft font-display text-3xl text-rose">B</div>}<div className="p-6"><p className="text-xs text-gold">{s.category.name} · {s.durationMin} min</p><h2 className="mt-2 font-display text-2xl">{s.name}</h2><p className="mt-3 text-sm leading-6 text-muted">{s.description}</p><div className="mt-5 flex items-center justify-between gap-3"><strong>PKR {Number(s.price).toLocaleString("en-PK")}</strong><Link href={`/booking?service=${encodeURIComponent(s.id)}`} className="rounded-full bg-charcoal px-4 py-2 text-sm font-bold text-white">Book Now</Link></div>{s.featured&&<p className="mt-2 text-xs font-bold text-gold">Featured</p>}</div></article>)}{!filtered.length&&<p className="text-muted">No active services match these filters.</p>}</div>
  </div>;
}
