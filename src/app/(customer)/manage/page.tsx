/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";
import { Search } from "lucide-react";
import { useEffect, useState } from "react";

export default function ManagePage() {
 const [reference,setReference]=useState(""); const [phone,setPhone]=useState(""); const [appointment,setAppointment]=useState<any>(null); const [error,setError]=useState("");
 const [newStart,setNewStart]=useState("");
 const [slots,setSlots]=useState<string[]>([]);
 useEffect(()=>{
  if(!appointment?.startAt||!newStart)return;
  const date=newStart.slice(0,10); if(!date)return;
  const serviceIds=(appointment.services??[]).map((s:any)=>s.serviceId).join(",");
  if(!serviceIds)return;
  const params=new URLSearchParams({date,serviceIds,staffId:appointment.staffId});
  if(appointment.id)params.set("excludeAppointmentId",appointment.id);
  fetch("/api/availability?"+params).then(r=>r.json()).then(b=>setSlots((b.data??[]).filter((slot:string)=>slot!==appointment.startAt)));
 },[newStart,appointment]);
 async function find(){setError("");const r=await fetch("/api/appointments/"+encodeURIComponent(reference)+"?phone="+encodeURIComponent(phone));const b=await r.json();if(r.ok)setAppointment(b.data);else setError(b.error||"Appointment not found")}
 async function change(action:"cancel"|"reschedule"){const isoStart=action==="reschedule"&&newStart?(newStart.includes("Z")||newStart.includes("+")?newStart:new Date(newStart+"T10:00:00+05:00").toISOString()):undefined;const payload={phone,action,startAt:isoStart};const r=await fetch("/api/appointments/"+encodeURIComponent(reference),{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});const b=await r.json();if(r.ok)find();else setError(b.error||"Request failed")}
 return <div className="container-shell max-w-3xl py-16"><p className="eyebrow">Appointments</p><h1 className="font-display mt-3 text-5xl">Manage your booking</h1><div className="mt-8 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"><input value={reference} onChange={e=>setReference(e.target.value)} aria-label="Booking reference" placeholder="Booking reference" className="rounded-full border border-charcoal/15 px-5 py-3"/><input value={phone} onChange={e=>setPhone(e.target.value)} aria-label="Phone" placeholder="Phone used for booking" className="rounded-full border border-charcoal/15 px-5 py-3"/><button onClick={find} className="rounded-full bg-charcoal p-3 text-white" aria-label="Find appointment"><Search/></button></div>{error&&<p role="alert" className="mt-5 text-sm text-red-700">{error}</p>}
 {appointment&&<div className="mt-8 rounded-[2rem] border border-charcoal/10 p-7"><div className="flex justify-between"><div><p className="text-xs text-muted">{appointment.reference}</p><h2 className="mt-2 font-display text-3xl">{appointment.services.map((s:any)=>s.nameSnapshot).join(", ")}</h2></div><span className="h-fit rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">{appointment.status}</span></div><p className="mt-6 text-muted">{appointment.staff.name} · {new Date(appointment.startAt).toLocaleString("en-PK",{timeZone:"Asia/Karachi"})}</p>{["PENDING","CONFIRMED"].includes(appointment.status)&&<div className="mt-7 space-y-3"><div className="flex flex-wrap gap-3"><input type="date" value={newStart.slice(0,10)} onChange={e=>setNewStart(e.target.value)} className="rounded-xl border px-3"/><button onClick={()=>change("reschedule")} disabled={!newStart} className="rounded-full border px-5 py-3 disabled:opacity-40">Reschedule</button><button onClick={()=>change("cancel")} className="rounded-full border border-red-200 px-5 py-3 text-red-700">Cancel</button></div><div className="flex flex-wrap gap-2">{slots.map(slot=>{const label=new Date(slot).toLocaleTimeString("en-PK",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Karachi"});return <button key={slot} onClick={()=>setNewStart(slot)} className={`rounded-xl border px-3 py-2 text-sm ${newStart===slot?"bg-charcoal text-white":""}`}>{label}</button>})}{newStart&&slots.length===0&&<p className="text-sm text-muted">No available slots for this date.</p>}</div></div>}</div>}
 </div>;
}
