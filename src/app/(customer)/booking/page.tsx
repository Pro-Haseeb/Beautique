/* eslint-disable react-hooks/set-state-in-effect */
"use client";
import { Check } from "lucide-react";
import { useEffect, useRef, useState } from "react";
const steps=["Services","Date & time","Details","Review"];

export default function BookingPage() {
  const [step,setStep]=useState(0);
  const [services,setServices]=useState<Array<{id:string,name:string}>>([]);
  const [selectedServices,setSelectedServices]=useState<string[]>([]);
  const [date,setDate]=useState("");
  const [time,setTime]=useState("");
  const [name,setName]=useState("");
  const [phone,setPhone]=useState("");
  const [email,setEmail]=useState("");
  const [result,setResult]=useState("");
  const [slots,setSlots]=useState<string[]>([]);
  const [submitting,setSubmitting]=useState(false);
  const idempotencyKey=useRef("");
  useEffect(()=>{
    const preselected=new URLSearchParams(window.location.search).get("service");
    fetch("/api/services").then(r=>r.json()).then(v=>{
      const list=v.data??[];
      setServices(list);
      if(preselected && list.some((s:{id:string})=>s.id===preselected)){
        setSelectedServices([preselected]);
        setStep(1);
      }
    });
  },[]);
  useEffect(()=>{
    if(!date||!selectedServices.length){setSlots([]);setTime("");return;}
    const params=new URLSearchParams({date,serviceIds:selectedServices.join(",")});
    fetch("/api/availability?"+params).then(r=>r.json()).then(v=>{setSlots(v.data??[]);setTime("")}).catch(()=>{setSlots([]);setTime("")});
  },[date,selectedServices]);
  async function confirm(){
    if(submitting)return;
    if(!date || !time) { setResult("Please select an available date and time slot."); return; }
    if(!idempotencyKey.current) idempotencyKey.current=crypto.randomUUID();
    setSubmitting(true);
    const isoStart=time;
    const response=await fetch("/api/appointments",{method:"POST",headers:{"Content-Type":"application/json","Idempotency-Key":idempotencyKey.current},body:JSON.stringify({serviceIds:selectedServices,startAt:isoStart,name,phone,email})});
    const body=await response.json();
    setResult(response.ok?"Booking confirmed. Reference: "+body.data.reference:(body.error??"Booking failed"));
    if(!response.ok){fetch("/api/availability?"+new URLSearchParams({date,serviceIds:selectedServices.join(",")})).then(r=>r.json()).then(v=>setSlots(v.data??[]));}
    setSubmitting(false);
  }
  return <div className="container-shell py-16">
    <p className="eyebrow">Appointment</p><h1 className="font-display mt-3 text-5xl">Plan your visit</h1>
    <div className="mt-8 flex gap-2 overflow-x-auto">{steps.map((s,i)=><div key={s} className={`min-w-28 rounded-full px-4 py-2 text-center text-xs font-bold ${i===step?"bg-charcoal text-white":i<step?"bg-rose-soft text-charcoal":"bg-cream"}`}>{i<step?<Check className="mr-1 inline" size={13}/>:null}{i+1}. {s}</div>)}</div>
    <div className="mt-8 min-h-96 rounded-[2rem] border border-charcoal/10 bg-white p-6 md:p-10">
      {step===0&&<><h2 className="font-display text-3xl">Choose services</h2><div className="mt-6 grid gap-3 md:grid-cols-2">{services.map(s=><button key={s.id} onClick={()=>setSelectedServices(v=>v.includes(s.id)?v.filter(x=>x!==s.id):[...v,s.id])} className={`rounded-2xl border p-5 text-left ${selectedServices.includes(s.id)?"border-rose bg-rose-soft/50":"border-charcoal/10"}`}><strong>{s.name}</strong></button>)}</div></>}
      {step===1&&<><h2 className="font-display text-3xl">Date & time</h2><div className="mt-6 grid gap-4 md:grid-cols-2"><label>Date<input type="date" value={date} min={new Date().toISOString().slice(0,10)} onChange={e=>setDate(e.target.value)} className="mt-2 block w-full rounded-xl border border-charcoal/15 p-3"/></label><div><p className="text-sm font-bold">Available slots</p><div className="mt-2 flex flex-wrap gap-2">{slots.map(slot=>{const local=new Date(slot).toLocaleTimeString("en-PK",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Karachi"});return <button key={slot} type="button" onClick={()=>setTime(slot)} className={`rounded-xl border px-3 py-2 text-sm ${time===slot?"bg-charcoal text-white":"bg-white"}`}>{local}</button>})}{date&&slots.length===0&&<p className="text-sm text-muted">No available slots.</p>}</div></div></div></>}
      {step===2&&<><h2 className="font-display text-3xl">Customer details</h2><div className="mt-6 grid gap-4 md:grid-cols-2"><input value={name} onChange={e=>setName(e.target.value)} aria-label="Full name" placeholder="Full name" className="rounded-xl border border-charcoal/15 p-3"/><input value={phone} onChange={e=>setPhone(e.target.value)} aria-label="Phone" placeholder="Phone" className="rounded-xl border border-charcoal/15 p-3"/><input value={email} onChange={e=>setEmail(e.target.value)} aria-label="Email" type="email" placeholder="Email" className="rounded-xl border border-charcoal/15 p-3 md:col-span-2"/></div></>}
      {step===3&&<><h2 className="font-display text-3xl">Review</h2><div className="mt-6 rounded-2xl bg-cream p-6"><p><strong>Services:</strong> {selectedServices.length}</p><p className="mt-2"><strong>Status:</strong> Database-backed booking</p>{result&&<p className="mt-4 font-bold">{result}</p>}</div></>}
    </div>
    <div className="mt-5 flex justify-between"><button disabled={step===0||submitting} onClick={()=>setStep(step-1)} className="rounded-full border border-charcoal/15 px-5 py-3 disabled:opacity-30">Back</button><button disabled={submitting} onClick={()=>step===3?confirm():setStep(step+1)} className="rounded-full bg-charcoal px-6 py-3 font-bold text-white disabled:opacity-60">{submitting?"Submitting…":step===3?"Confirm booking":"Continue"}</button></div>
  </div>;
}
