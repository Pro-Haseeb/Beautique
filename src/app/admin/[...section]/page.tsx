/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { BarChart,Bar,ResponsiveContainer,XAxis,YAxis,Tooltip } from "recharts";

const titles: Record<string,string> = {
 "appointment-management":"Appointment Management","appointment-calendar":"Appointment Calendar","fixed-slots":"Fixed Time Slots","service-management":"Service Management","category-management":"Service Categories","customer-management":"Customer Management","revenue-management":"Revenue Management","reports":"Reports","salon-settings":"Salon Settings"
};
const entities: Record<string,string> = {
 "appointment-management":"appointments","appointment-calendar":"appointments","fixed-slots":"fixed-slots","service-management":"services","category-management":"categories","customer-management":"customers","revenue-management":"appointments","reports":"appointments","salon-settings":"settings"
};
const mutable = new Set(["fixed-slots","service-management","category-management","appointment-management","salon-settings"]);
const removedModules=new Set(["revenue-management","reports","fixed-slots","staff-scheduling","staff-breaks","staff-leaves","business-hours"]);

export default function AdminSection({params}:{params:Promise<{section:string[]}>}) {
 const [key,setKey]=useState(""); const [title,setTitle]=useState("Admin"); const [data,setData]=useState<any>(null); const [open,setOpen]=useState(false); const [editing,setEditing]=useState<any>(null); const [error,setError]=useState(""); const [notice,setNotice]=useState(""); const [removed,setRemoved]=useState(false);
 const [categories,setCategories]=useState<any[]>([]); const [services,setServices]=useState<any[]>([]); const [staff,setStaff]=useState<any[]>([]);
 const [reportStart,setReportStart]=useState(""); const [reportEnd,setReportEnd]=useState("");
 useEffect(()=>{params.then(p=>{const k=p.section?.[0]||"";setKey(k);setRemoved(removedModules.has(k));setTitle(titles[k]||"Admin")})},[params]);
 useEffect(()=>{Promise.all(["categories","services","staff"].map(entity=>fetch("/api/admin/resources?entity="+entity).then(r=>r.json()).then(b=>b.data??[]))).then(([c,s,p])=>{setCategories(c);setServices(s);setStaff(p)}).catch(()=>{})},[]);
 async function load(k:string){const entity=entities[k]; if(!entity)return;const report=["reports","revenue-management"].includes(k);const params=new URLSearchParams();if(reportStart)params.set("start",reportStart);if(reportEnd)params.set("end",reportEnd);const url=report?"/api/admin/reports?"+params:"/api/admin/resources?entity="+entity;const r=await fetch(url);const b=await r.json();if(!r.ok)throw new Error(b.error||"Unable to load");setData(b.data);}
 useEffect(()=>{if(!key)return;load(key).catch(e=>setError(e.message))},[key,reportStart,reportEnd]);
 async function submit(event:FormEvent<HTMLFormElement>) {
  event.preventDefault();setError("");setNotice("");
  const fd=new FormData(event.currentTarget);const form=Object.fromEntries(fd.entries());
  const entity=entities[key];const method=editing?"PATCH":"POST";
  const payload:Record<string,unknown>={...form,id:editing?.id,active:fd.get("active")==="on",isClosed:fd.get("isClosed")==="on",price:form.price?Number(form.price):undefined,durationMin:form.durationMin?Number(form.durationMin):undefined};
   if(key==="appointment-management") payload.serviceIds=fd.getAll("serviceIds");
  if(key==="salon-settings"){
   payload.weeklyHolidays=typeof form.weeklyHolidays==="string"?form.weeklyHolidays.split(",").map(value=>value.trim().toUpperCase()).filter(Boolean):[];
   payload.specialClosureDates=typeof form.specialClosureDates==="string"?form.specialClosureDates.split(",").map(value=>value.trim()).filter(Boolean):[];
  }
  if(key==="service-management"){
   const image=fd.get("image");
   if(image instanceof File && image.size>0){
    const uploadData=new FormData();uploadData.append("file",image);
    const uploadResponse=await fetch("/api/admin/service-image",{method:"POST",body:uploadData});
    const uploadResult=await uploadResponse.json();
    if(!uploadResponse.ok){setError(uploadResult.error||"Unable to upload image");return;}
    payload.imageUrl=uploadResult.url;
   }else if(editing?.imageUrl){
    payload.imageUrl=editing.imageUrl;
   }
   delete payload.image;
  }
  if(key==="staff-leaves"){
    payload.startAt=form.startAt?new Date(String(form.startAt)).toISOString():undefined;
    payload.endAt=form.endAt?new Date(String(form.endAt)).toISOString():undefined;
  }
  if(key==="staff-management") payload.serviceIds=fd.getAll("serviceIds");
  const r=await fetch("/api/admin/resources?entity="+entity,{method,headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
  const b=await r.json();if(!r.ok){setError(b.error||"Action failed");return;}
  setNotice(editing?"Updated successfully.":"Created successfully.");setOpen(false);setEditing(null);await load(key);
 }
 const isCategory=["category-management"].includes(key), isService=["service-management"].includes(key), isStaff=["staff-management"].includes(key);
 const isFixedSlots=["fixed-slots"].includes(key);
 const isSchedule=["staff-scheduling"].includes(key),isBreak=["staff-breaks"].includes(key),isLeave=["staff-leaves"].includes(key),isHours=["business-hours"].includes(key),isSettings=["salon-settings"].includes(key);
 async function deactivate(row:any){if(!confirm("Deactivate this record?"))return;const r=await fetch("/api/admin/resources?entity="+entities[key]+"&id="+encodeURIComponent(row.id),{method:"DELETE"});if(!r.ok){setError("Unable to deactivate");return;}setNotice("Record deactivated.");await load(key);}
 async function deleteService(row:any){
  if(!confirm(`Permanently delete "${row.name}"? This only works if it has no appointment history.`))return;
  const r=await fetch("/api/admin/resources?entity=services&id="+encodeURIComponent(row.id)+"&action=delete",{method:"DELETE"});
  const body=await r.json();
  if(!r.ok){setError(body.error||"Unable to delete service");return;}
  setNotice("Service deleted.");await load(key);
 }

 if(removed)return <div className="rounded-2xl border bg-white p-8"><h1 className="font-display text-3xl">Module not available</h1><p className="mt-3 text-muted">This module is not part of the current Beautique workflow.</p></div>;
 return <><div className="flex items-end justify-between"><div><p className="eyebrow">Management</p><h1 className="mt-2 font-display text-4xl">{title}</h1></div>{mutable.has(key)&&<button onClick={()=>{setEditing(null);setOpen(true)}} className="rounded-xl bg-charcoal px-4 py-3 text-sm font-bold text-white">Add new</button>}</div>
 {error&&<p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
 {notice&&<p role="status" className="mt-5 rounded-xl bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
 {["reports","revenue-management"].includes(key)&&<div className="mt-6 rounded-2xl border bg-white p-5">
  <div className="flex flex-wrap gap-3"><input type="date" value={reportStart} onChange={e=>setReportStart(e.target.value)} className="rounded-xl border p-2" aria-label="Report start"/><input type="date" value={reportEnd} onChange={e=>setReportEnd(e.target.value)} className="rounded-xl border p-2" aria-label="Report end"/><button onClick={()=>{const today=new Date().toISOString().slice(0,10);setReportStart(today);setReportEnd(today)}} className="rounded-xl border px-3">Today</button><button onClick={()=>{const d=new Date();const end=d.toISOString().slice(0,10);setReportEnd(end);setReportStart(new Date(d.getTime()-7*86400000).toISOString().slice(0,10))}} className="rounded-xl border px-3">Last 7 days</button><button onClick={()=>{const d=new Date();const end=d.toISOString().slice(0,10);setReportEnd(end);setReportStart(new Date(d.getTime()-30*86400000).toISOString().slice(0,10))}} className="rounded-xl border px-3">Last 30 days</button></div>
  {data&&<><div className="mt-5 grid gap-4 sm:grid-cols-3"><div className="rounded-xl bg-cream p-4"><p className="text-xs text-muted">Recorded revenue</p><p className="mt-2 text-2xl font-bold">PKR {Number(data.revenue||0).toLocaleString("en-PK")}</p></div><div className="rounded-xl bg-cream p-4"><p className="text-xs text-muted">Appointments</p><p className="mt-2 text-2xl font-bold">{data.appointmentCount||0}</p></div><div className="rounded-xl bg-cream p-4"><p className="text-xs text-muted">Recorded only</p><p className="mt-2 text-sm font-bold">Completed appointments</p></div></div>
  <div className="mt-5 h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={Object.entries(data.statusDistribution||{}).map(([name,value])=>({name,value}))}><XAxis dataKey="name" tick={{fontSize:10}}/><YAxis/><Tooltip/><Bar dataKey="value" fill="#c98191"/></BarChart></ResponsiveContainer></div></>}
 </div>}
 <section className="mt-6 overflow-x-auto rounded-2xl border bg-white"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-[#faf9f7]"><tr>{rowKeyLabels(key,data).map((label:string)=><th key={label} className="p-4 text-xs uppercase text-muted">{label}</th>)}</tr></thead><tbody>{Array.isArray(data)&&data.map((row:any)=><tr key={row.id} className="border-t">{rowCells(key,row).map(({key:k,value})=>{const text=formatAdminValue(k,value);return <td key={k} className="p-4 align-top">{text}</td>})}{mutable.has(key)&&<td className="p-4"><button onClick={()=>{setEditing(row);setOpen(true)}} className="mr-3 underline">Edit</button>{isService||isStaff||isCategory||isFixedSlots?<button onClick={()=>deactivate(row)} className="mr-3 text-red-700 underline">Deactivate</button>:null}{isService&&<button onClick={()=>deleteService(row)} className="text-red-900 underline">Delete</button>}</td>}</tr>)}</tbody></table>{!Array.isArray(data)&&data&&<pre className="p-5 text-xs">{JSON.stringify(data,null,2)}</pre>}</section>

 <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-black/40"/><Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
 <div className="flex items-center justify-between"><Dialog.Title className="font-display text-2xl">{editing?"Edit":"Add"} {title}</Dialog.Title><Dialog.Close aria-label="Close"><X/></Dialog.Close></div>
 <form onSubmit={submit} className="mt-6 space-y-4">
 {isCategory&&<><Field label="Name" name="name" defaultValue={editing?.name}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={editing?.active!==false}/> Active</label><p className="text-xs text-muted">Description is not stored in the current database schema.</p></>}
 {isService&&<><Field label="Name" name="name" defaultValue={editing?.name}/><SelectObjectField label="Category" name="categoryId" options={categories.map(c=>({value:c.id,label:c.name}))} defaultValue={editing?.categoryId}/><Field label="Description" name="description" defaultValue={editing?.description}/><Field label="Price (PKR)" name="price" type="number" defaultValue={editing?.price?.toString()}/><Field label="Duration (minutes)" name="durationMin" type="number" defaultValue={editing?.durationMin}/><label className="block text-sm font-bold">Service image<input name="image" type="file" accept="image/*" className="mt-2 w-full rounded-xl border border-charcoal/15 p-3"/></label>{editing?.imageUrl&&<img src={editing.imageUrl} alt="" className="h-28 w-full rounded-xl object-cover"/>}<label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={editing?.active!==false}/> Active</label></>}
 {isStaff&&<><Field label="Name" name="name" defaultValue={editing?.name}/><Field label="Designation" name="role" defaultValue={editing?.role}/><Field label="Specialization" name="specialization" defaultValue={editing?.role}/><Field label="Email" name="email" type="email" defaultValue={editing?.email}/><Field label="Phone" name="phone" defaultValue={editing?.phone}/><fieldset><legend className="text-sm font-bold">Assigned services</legend><div className="mt-2 grid gap-2">{services.map((s:any)=><label key={s.id} className="flex gap-2 text-sm"><input type="checkbox" name="serviceIds" value={s.id} defaultChecked={editing?.services?.some((x:any)=>x.serviceId===s.id)}/>{s.name}</label>)}</div></fieldset><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={editing?.active!==false}/> Active</label><p className="text-xs text-muted">Specialization is stored as the staff designation in the current schema.</p></>}
 {isSchedule&&<><SelectObjectField label="Staff member" name="staffId" options={staff.map(s=>({value:s.id,label:s.name}))} defaultValue={editing?.staffId}/><SelectField label="Weekday" name="weekday" options={weekdays} defaultValue={editing?.weekday}/><Field label="Start time" name="startTime" type="time" defaultValue={editing?.startTime}/><Field label="End time" name="endTime" type="time" defaultValue={editing?.endTime}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={editing?.active!==false}/> Active</label></>}
 {isBreak&&<><SelectObjectField label="Staff member" name="staffId" options={staff.map(s=>({value:s.id,label:s.name}))} defaultValue={editing?.staffId}/><SelectField label="Day" name="weekday" options={weekdays} defaultValue={editing?.weekday}/><Field label="Start time" name="startTime" type="time" defaultValue={editing?.startTime}/><Field label="End time" name="endTime" type="time" defaultValue={editing?.endTime}/></>}
 {isLeave&&<><SelectObjectField label="Staff member" name="staffId" options={staff.map(s=>({value:s.id,label:s.name}))} defaultValue={editing?.staffId}/><Field label="Start date" name="startAt" type="datetime-local" defaultValue={editing?.startAt?.slice(0,16)}/><Field label="End date" name="endAt" type="datetime-local" defaultValue={editing?.endAt?.slice(0,16)}/><Field label="Reason" name="reason" defaultValue={editing?.reason}/></>}
 {isHours&&<><SelectField label="Weekday" name="weekday" options={weekdays} defaultValue={editing?.weekday}/><Field label="Opening time" name="openTime" type="time" defaultValue={editing?.openTime}/><Field label="Closing time" name="closeTime" type="time" defaultValue={editing?.closeTime}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isClosed" defaultChecked={editing?.isClosed}/> Closed</label></>}
 {isSettings&&<><Field label="Salon name" name="name" defaultValue={editing?.name}/><Field label="Tagline" name="tagline" defaultValue={editing?.tagline}/><Field label="Phone" name="phone" defaultValue={editing?.phone}/><Field label="Email" name="email" type="email" defaultValue={editing?.email}/><Field label="Address" name="address" defaultValue={editing?.address}/><Field label="Instagram URL" name="instagram" defaultValue={editing?.instagram}/><Field label="Facebook URL" name="facebook" defaultValue={editing?.facebook}/><Field label="YouTube URL" name="youtube" defaultValue={editing?.youtube}/><Field label="Cancellation policy" name="cancellationPolicy" defaultValue={editing?.cancellationPolicy}/><Field label="Rescheduling policy" name="reschedulingPolicy" defaultValue={editing?.reschedulingPolicy}/><Field label="Opening time" name="openTime" type="time" defaultValue={editing?.openTime??"10:00"}/><Field label="Closing time" name="closeTime" type="time" defaultValue={editing?.closeTime??"21:00"}/><Field label="Weekly holidays (comma-separated weekdays)" name="weeklyHolidays" defaultValue={(editing?.weeklyHolidays??[]).join(", ")}/><Field label="Special closure dates (YYYY-MM-DD, comma-separated)" name="specialClosureDates" defaultValue={(editing?.specialClosureDates??[]).join(", ")}/><Field label="Slot interval (minutes)" name="slotIntervalMin" type="number" defaultValue={editing?.slotIntervalMin??15}/><Field label="Appointment buffer (minutes)" name="bufferMinutes" type="number" defaultValue={editing?.bufferMinutes??0}/><Field label="Minimum booking notice (minutes)" name="minimumNoticeMinutes" type="number" defaultValue={editing?.minimumNoticeMinutes??60}/><Field label="Maximum advance booking (days)" name="maxAdvanceBookingDays" type="number" defaultValue={editing?.maxAdvanceBookingDays??90}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="autoApproval" defaultChecked={editing?.autoApproval!==false}/> Automatic booking approval</label></>}
 {isFixedSlots&&<><Field label="Date" name="dateKey" type="date" defaultValue={editing?.dateKey}/><Field label="Time" name="time" type="time" defaultValue={editing?.time}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={editing?.active!==false}/> Active / available</label></>}
 {key==="appointment-management"&&(editing?<><Field label="Appointment ID" name="id" defaultValue={editing?.id} readOnly/><SelectField label="Status" name="status" options={statuses} defaultValue={editing?.status}/></>:<><Field label="Customer name" name="name"/><Field label="Phone" name="phone"/><Field label="Start time" name="startAt" type="datetime-local"/><fieldset><legend className="text-sm font-bold">Service</legend><div className="mt-2 grid gap-2">{services.map((service:any)=><label key={service.id} className="flex gap-2 text-sm"><input type="radio" name="serviceIds" value={service.id}/>{service.name}</label>)}</div></fieldset><SelectField label="Status" name="status" options={statuses} defaultValue="PENDING"/></>)}
 <div className="flex justify-end gap-3 pt-2"><Dialog.Close type="button" className="rounded-xl border px-4 py-2">Cancel</Dialog.Close><button className="rounded-xl bg-charcoal px-5 py-2 font-bold text-white">Save</button></div>
 </form>
 </Dialog.Content></Dialog.Portal></Dialog.Root>
 </>;
}

const weekdays=["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"];
const statuses=["PENDING","CONFIRMED","IN_PROGRESS","COMPLETED","CANCELLED","NO_SHOW"];
function rowKeyLabels(key:string,data:any[]){
 if(key==="fixed-slots")return ["Date","Time","Status"];
 if(key==="appointments"||key==="appointment-management")return ["Reference","Customer","Services","Staff","Status","Date"];
 if(key==="services"||key==="service-management")return ["Name","Category","Price","Duration","Status"];
 if(key==="categories"||key==="category-management")return ["Name","Status"];
 if(key==="staff"||key==="staff-management")return ["Name","Designation","Email","Status"];
 if(key==="customers"||key==="customer-management")return ["Name","Phone","Email"];
 return data?.[0]?Object.keys(data[0]).slice(0,5).map(k=>k):[];
}
function rowCells(key:string,row:any){
 if(key==="fixed-slots")return [{key:"dateKey",value:row.dateKey},{key:"time",value:row.time},{key:"active",value:row.active}];
 if(key==="appointments"||key==="appointment-management"){
  return [{key:"reference",value:row.reference},{key:"customer",value:row.customer?.name},{key:"services",value:row.services?.map((x:any)=>x.nameSnapshot).join(", ")},{key:"staff",value:row.staff?.name||"Not assigned"},{key:"status",value:row.status},{key:"startAt",value:row.startAt}];
 }
 if(key==="services"||key==="service-management")return [{key:"name",value:row.name},{key:"category",value:row.category?.name},{key:"price",value:row.price},{key:"duration",value:row.durationMin},{key:"active",value:row.active}];
 if(key==="categories"||key==="category-management")return [{key:"name",value:row.name},{key:"active",value:row.active}];
 if(key==="staff"||key==="staff-management")return [{key:"name",value:row.name},{key:"role",value:row.role},{key:"email",value:row.email},{key:"active",value:row.active}];
 if(key==="customers"||key==="customer-management")return [{key:"name",value:row.name},{key:"phone",value:row.phone},{key:"email",value:row.email}];
 return Object.entries(row).slice(0,5).map(([key,value])=>({key,value}));
}
function formatAdminValue(key:string,value:any){
 if(key==="price")return `PKR ${Number(value||0).toLocaleString("en-PK")}`;
 if(key==="duration")return `${value} min`;
 if(key==="active")return value?"Active":"Inactive";
 if(key==="startAt"&&value)return new Date(value).toLocaleString("en-PK",{timeZone:"Asia/Karachi"});
 return typeof value==="object"&&value!==null?JSON.stringify(value).slice(0,70):String(value??"");
}
function Field({label,name,type="text",defaultValue="",readOnly=false}:{label:string,name:string,type?:string,defaultValue?:string|number|null,readOnly?:boolean}){return <label className="block text-sm font-bold">{label}<input required={name!=="description"&&name!=="reason"&&name!=="email"&&name!=="phone"&&name!=="address"&&name!=="tagline"&&name!=="cancellationPolicy"&&name!=="reschedulingPolicy"} name={name} type={type} readOnly={readOnly} defaultValue={defaultValue??""} className="mt-2 w-full rounded-xl border border-charcoal/15 p-3"/></label>}
function SelectField({label,name,options,defaultValue}:{label:string,name:string,options:string[],defaultValue?:string}){return <label className="block text-sm font-bold">{label}<select name={name} defaultValue={defaultValue} className="mt-2 w-full rounded-xl border border-charcoal/15 p-3">{options.map(o=><option key={o} value={o}>{o}</option>)}</select></label>}
function SelectObjectField({label,name,options,defaultValue}:{label:string,name:string,options:{value:string,label:string}[],defaultValue?:string}){return <label className="block text-sm font-bold">{label}<select name={name} defaultValue={defaultValue} className="mt-2 w-full rounded-xl border border-charcoal/15 p-3">{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>}
