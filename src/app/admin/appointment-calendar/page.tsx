/* eslint-disable react-hooks/set-state-in-effect */
"use client";

import { useEffect, useMemo, useState } from "react";

type Appointment = {
  id:string;
  reference:string;
  startAt:string;
  endAt:string;
  status:string;
  customer?:{name:string};
  staff?:{name:string};
  services?:Array<{nameSnapshot:string}>;
};

export default function AppointmentCalendarPage() {
  const [appointments,setAppointments]=useState<Appointment[]>([]);
  const [view,setView]=useState<"day"|"week"|"staff">("day");
  const [date,setDate]=useState("");
  const [error,setError]=useState("");

  async function load() {
    const response=await fetch("/api/admin/resources?entity=appointments");
    const body=await response.json();
    if (!response.ok) { setError(body.error||"Unable to load appointments"); return; }
    setAppointments(body.data??[]);
  }

  useEffect(()=>{
    setDate(new Date().toISOString().slice(0,10));
    load();
  },[]);
  const shown=useMemo(()=>{
    const start=new Date(date+"T00:00:00+05:00").getTime();
    const end=view==="week" ? start+7*86400000 : start+86400000;
    return appointments.filter((item)=>{
      const time=new Date(item.startAt).getTime();
      return time>=start && time<end;
    }).sort((a,b)=>new Date(a.startAt).getTime()-new Date(b.startAt).getTime());
  },[appointments,date,view]);

  async function cancel(id:string) {
    const response=await fetch("/api/admin/resources?entity=appointments",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id,status:"CANCELLED"})});
    if(!response.ok){setError("Unable to cancel appointment");return;}
    await load();
  }

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div><p className="eyebrow">Scheduling</p><h1 className="mt-2 font-display text-4xl">Appointment Calendar</h1></div>
        <div className="flex gap-2">
          {(["day","week","staff"] as const).map(item=><button key={item} onClick={()=>setView(item)} className={`rounded-xl border px-3 py-2 text-sm ${view===item?"bg-charcoal text-white":""}`}>{item[0].toUpperCase()+item.slice(1)}</button>)}
        </div>
      </div>
      <div className="mt-6 flex gap-3"><input type="date" value={date} onChange={e=>setDate(e.target.value)} className="rounded-xl border p-2"/></div>
      {error&&<p role="alert" className="mt-5 text-sm text-red-700">{error}</p>}
      <div className="mt-6 space-y-3">
        {shown.map(item=>{
          const start=new Date(item.startAt).toLocaleTimeString("en-PK",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Karachi"});
          const end=new Date(item.endAt).toLocaleTimeString("en-PK",{hour:"2-digit",minute:"2-digit",timeZone:"Asia/Karachi"});
          const staff=item.staff?.name??"Unassigned";
          const staffKey=view==="staff"?staff:"";
          return (
            <div key={item.id} className="rounded-2xl border bg-white p-5">
              {staffKey&&<p className="mb-2 text-xs font-bold text-muted">{staffKey}</p>}
              <div className="flex flex-wrap justify-between gap-3">
                <div><p className="font-bold">{item.customer?.name??"Customer"} · {start}–{end}</p><p className="mt-1 text-sm text-muted">{item.services?.map(service=>service.nameSnapshot).join(", ")}</p><p className="mt-1 text-sm">Staff: {staff}</p></div>
                <div className="flex items-start gap-3"><span className="rounded-full bg-cream px-3 py-1 text-xs font-bold">{item.status}</span>{item.status!=="CANCELLED"&&<button onClick={()=>cancel(item.id)} className="text-sm text-red-700 underline">Cancel</button>}</div>
              </div>
            </div>
          );
        })}
        {!shown.length&&<p className="rounded-2xl border bg-white p-8 text-muted">No appointments in this period.</p>}
      </div>
    </div>
  );
}
