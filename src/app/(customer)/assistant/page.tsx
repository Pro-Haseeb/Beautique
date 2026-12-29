"use client";

import { Send, Sparkles } from "lucide-react";
import { useState } from "react";

type Card = { id: string; name: string; category: string; gender: string; price: number; durationMin: number };
type Message = { role: "user" | "assistant"; content: string; services?: Card[] };

export default function AssistantPage() {
  const [message,setMessage]=useState("");
  const [messages,setMessages]=useState<Message[]>([]);
  const [loading,setLoading]=useState(false);
  const [error,setError]=useState("");

  async function send(text = message) {
    const content=text.trim(); if(!content||loading)return;
    const next=[...messages,{role:"user",content} as Message]; setMessages(next);setMessage("");setLoading(true);setError("");
    try {
      const salonId=new URLSearchParams(window.location.search).get("salon")||undefined;
      const response=await fetch("/api/ai/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({messages:next,salonId})});
      const body=await response.json();
      if(!response.ok)throw new Error(body.error||"The AI assistant is unavailable.");
      setMessages([...next,{role:"assistant",content:body.data.content,services:body.data.services??[]}]);
    } catch(e){setError(e instanceof Error?e.message:"Unable to send message.");}
    finally{setLoading(false);}
  }

  const suggestions=["What is good for dry skin?","I need a bridal package","How should I prepare for a facial?"];
  return <div className="container-shell py-16"><p className="eyebrow">AI beauty assistant</p><h1 className="font-display mt-3 text-5xl">Your beauty, thoughtfully planned</h1><p className="mt-4 text-muted">Recommendations use live Beautique services and staff. OpenRouter is server-side only.</p>
    <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]"><section className="flex min-h-[560px] flex-col rounded-[2rem] border border-charcoal/10 bg-white">
      <div className="flex-1 space-y-4 p-6" aria-live="polite"><div className="flex gap-3"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-rose-soft"><Sparkles size={17}/></span><div className="rounded-2xl rounded-tl-none bg-cream p-4 text-sm leading-6">Hello. Tell me what occasion or beauty concern you are planning for, and I can suggest suitable services from Beautique.</div></div>
      {messages.map((m,i)=><div key={i} className={`flex ${m.role==="user"?"justify-end":""}`}><div className={`max-w-[85%] rounded-2xl p-4 text-sm leading-6 ${m.role==="user"?"bg-charcoal text-white":"bg-cream"}`}>{m.content}{!!m.services?.length&&<div className="mt-3 space-y-2">{m.services.map(service=><div key={service.id} className="rounded-xl bg-white p-3 text-charcoal"><strong>{service.name}</strong><p>{service.category} · {service.gender} · PKR {service.price.toLocaleString("en-PK")} · {service.durationMin} min</p></div>)}<a href={`/booking?service=${encodeURIComponent(m.services[0].id)}`} className="inline-block font-bold underline">Book recommended service</a></div>}</div></div>)}
      {loading&&<div className="text-sm text-muted">Beautique is thinking…</div>}
      </div>
      {error&&<p role="alert" className="mx-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error} <button className="underline" onClick={()=>send(messages.at(-1)?.content??"")}>Retry</button></p>}
      <form onSubmit={e=>{e.preventDefault();send();}} className="border-t p-4"><div className="flex gap-2"><input value={message} onChange={e=>setMessage(e.target.value)} aria-label="Message" placeholder="Ask in English, Urdu, or Roman Urdu…" className="flex-1 rounded-full border border-charcoal/15 px-5"/><button type="button" onClick={()=>setMessages([])} className="rounded-full border px-3 text-xs font-bold">Clear</button><button disabled={loading||!message.trim()} className="grid size-12 place-items-center rounded-full bg-charcoal text-white disabled:opacity-40" aria-label="Send"><Send size={18}/></button></div></form>
    </section>
    <aside><h2 className="font-bold">Suggested questions</h2><div className="mt-4 space-y-2">{suggestions.map(q=><button key={q} onClick={()=>send(q)} className="w-full rounded-2xl border border-charcoal/10 p-4 text-left text-sm hover:bg-cream">{q}</button>)}</div><h2 className="mt-8 font-bold">Live service context</h2><p className="mt-3 text-sm leading-6 text-muted">AI answers are grounded in active database services, prices, durations and staff assignments. Availability may change.</p></aside></div>
  </div>;
}
