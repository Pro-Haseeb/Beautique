/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable react-hooks/set-state-in-effect */
/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import Image from "next/image";
import { X } from "lucide-react";
import { BarChart,Bar,ResponsiveContainer,XAxis,YAxis,Tooltip } from "recharts";
import { AdminDailySchedule } from "@/components/admin-booking-settings";
import { serviceCategories, serviceCategoryLabel } from "@/lib/service-categories";

const titles: Record<string,string> = {
 "appointment-management":"Appointment Management","appointment-calendar":"Appointment Calendar","fixed-slots":"Fixed Time Slots","service-management":"Service Management","subcategory-management":"Subcategory Management","category-management":"Service Categories","customer-management":"Customer Management","revenue-management":"Revenue Management","reports":"Reports","salon-settings":"Salon Settings","salon-profile":"Salon Profile","booking-settings":"Booking Settings"
};
const entities: Record<string,string> = {
 "appointment-management":"appointments","appointment-calendar":"appointments","fixed-slots":"fixed-slots","service-management":"services","subcategory-management":"subcategories","category-management":"categories","customer-management":"customers","revenue-management":"appointments","reports":"appointments","salon-settings":"settings","salon-profile":"settings"
};
const mutable = new Set(["fixed-slots","service-management","subcategory-management","category-management","appointment-management","salon-settings","booking-settings"]);
const removedModules=new Set(["revenue-management","reports","fixed-slots","staff-scheduling","staff-breaks","staff-leaves","business-hours","category-management","subcategory-management","booking-settings"]);

export default function AdminSection({params}:{params:Promise<{section:string[]}>}) {
 const [key,setKey]=useState(""); const [title,setTitle]=useState("Admin"); const [data,setData]=useState<any>(null); const [open,setOpen]=useState(false); const [editing,setEditing]=useState<any>(null); const [error,setError]=useState(""); const [notice,setNotice]=useState(""); const [removed,setRemoved]=useState(false);
 const [services,setServices]=useState<any[]>([]); const [staff,setStaff]=useState<any[]>([]);
 const [tagDraft,setTagDraft]=useState(""); const [includedDetails,setIncludedDetails]=useState<string[]>([]); const [serviceImagePreview,setServiceImagePreview]=useState("");
 const [serviceSearch,setServiceSearch]=useState(""); const [serviceCategoryFilter,setServiceCategoryFilter]=useState(""); const [serviceGenderFilter,setServiceGenderFilter]=useState(""); const [serviceStatusFilter,setServiceStatusFilter]=useState("");
 const [reportStart,setReportStart]=useState(""); const [reportEnd,setReportEnd]=useState("");
 useEffect(()=>{params.then(p=>{const k=p.section?.[0]||"";setKey(k);setRemoved(removedModules.has(k));setTitle(titles[k]||"Admin")})},[params]);
 useEffect(()=>{
  if(open&&editing&&key==="service-management"){
   setIncludedDetails(Array.isArray(editing.includedDetails)?editing.includedDetails:[]);
   setTagDraft("");
   setServiceImagePreview(editing.imageUrl||"");
  }else if(open&&!editing&&key==="service-management"){
   setIncludedDetails([]);setTagDraft("");setServiceImagePreview("");
  }
 },[open,editing,key]);
 useEffect(()=>{Promise.all(["services","staff"].map(entity=>fetch("/api/admin/resources?entity="+entity).then(r=>r.json()).then(b=>b.data??[]))).then(([s,p])=>{setServices(s);setStaff(p)}).catch(()=>{})},[]);
 async function load(k:string){const entity=entities[k]; if(!entity)return;const report=["reports","revenue-management"].includes(k);const params=new URLSearchParams();if(reportStart)params.set("start",reportStart);if(reportEnd)params.set("end",reportEnd);const url=report?"/api/admin/reports?"+params:"/api/admin/resources?entity="+entity;const r=await fetch(url);const b=await r.json();if(!r.ok)throw new Error(b.error||"Unable to load");setData(b.data);}
 useEffect(()=>{if(!key)return;load(key).catch(e=>setError(e.message))},[key,reportStart,reportEnd]);
 async function submit(event:FormEvent<HTMLFormElement>) {
  event.preventDefault();setError("");setNotice("");
  const fd=new FormData(event.currentTarget);const form=Object.fromEntries(fd.entries());
  const entity=entities[key];  const method=editing||key==="salon-profile"?"PATCH":"POST";
  const payload:Record<string,unknown>={...form,id:editing?.id,active:fd.get("active")==="on",isClosed:fd.get("isClosed")==="on",price:form.price?Number(form.price):undefined,durationMin:form.durationMin?Number(form.durationMin):undefined};
  if(key==="service-management"){
   payload.featured=fd.get("featured")==="on";
   payload.isDemo=fd.get("isDemo")==="on";
   payload.includedDetails=[...new Map(includedDetails.map(tag=>tag.trim()).filter(Boolean).map(tag=>[tag.toLowerCase(),tag])).values()];
  }
   if(key==="appointment-management") payload.serviceIds=fd.getAll("serviceIds");
  if(["salon-settings","salon-profile"].includes(key)){
   for(const [fieldName,imageField] of [["logoUrl","logo"],["coverImageUrl","coverImage"]] as const){
    const file=fd.get(imageField);
    if(file instanceof File&&file.size>0){
     const uploadData=new FormData();uploadData.append("file",file);
     const uploadResponse=await fetch("/api/admin/service-image",{method:"POST",body:uploadData});
     const uploadResult=await uploadResponse.json();
     if(!uploadResponse.ok){setError(uploadResult.error||"Unable to upload salon image");return;}
     payload[fieldName]=uploadResult.url;
    }else if((editing??data)?.[fieldName]){
     payload[fieldName]=(editing??data)[fieldName];
    }
   }
  }
  if(key==="service-management"){
   const image=fd.get("image");
   if(image instanceof File && image.size>0){
    const uploadData=new FormData();uploadData.append("file",image);
    const uploadResponse=await fetch("/api/admin/service-image",{method:"POST",body:uploadData});
    const uploadResult=await uploadResponse.json();
    if(!uploadResponse.ok){setError(uploadResult.error||"Unable to upload image");return;}
    payload.imageUrl=uploadResult.url;
    }else{
     payload.imageUrl=serviceImagePreview||"";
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
  setNotice(editing||key==="salon-profile"?"Updated successfully.":"Created successfully.");setOpen(false);setEditing(null);await load(key);
 }
 const isService=["service-management"].includes(key), isStaff=["staff-management"].includes(key);
 const isProfile=key==="salon-profile";
 const isFixedSlots=["fixed-slots"].includes(key);
 const isSchedule=["staff-scheduling"].includes(key),isBreak=["staff-breaks"].includes(key),isLeave=["staff-leaves"].includes(key),isHours=["business-hours"].includes(key),isSettings=key==="salon-settings";
 const displayedData=isService&&Array.isArray(data)?data.filter((row:any)=>{
  const query=serviceSearch.trim().toLowerCase();
  const matchesSearch=!query||[row.name,row.description,...(row.includedDetails??[])].some((value)=>String(value??"").toLowerCase().includes(query));
  return matchesSearch
   &&(!serviceCategoryFilter||row.serviceCategory===serviceCategoryFilter)
   &&(!serviceGenderFilter||row.gender===serviceGenderFilter)
   &&(!serviceStatusFilter||(serviceStatusFilter==="ACTIVE"?row.active:!row.active));
 }):data;
 async function deactivate(row:any){if(!confirm("Deactivate this record?"))return;const r=await fetch("/api/admin/resources?entity="+entities[key]+"&id="+encodeURIComponent(row.id),{method:"DELETE"});if(!r.ok){setError("Unable to deactivate");return;}setNotice("Record deactivated.");await load(key);}
 async function toggleService(row:any){
  const action=row.active?"deactivate":"activate";
  if(row.active&&!confirm(`Deactivate "${row.name}"?`))return;
  const response=await fetch("/api/admin/resources?entity=services&id="+encodeURIComponent(row.id)+"&action=status",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:row.id,active:!row.active})});
  const body=await response.json();
  if(!response.ok){setError(body.error||`Unable to ${action} service`);return;}
  setNotice(`Service ${action}d.`);await load(key);
 }
 async function deleteService(row:any){
  if(!confirm(`Permanently delete "${row.name}"? This only works if it has no appointment history.`))return;
  const r=await fetch("/api/admin/resources?entity=services&id="+encodeURIComponent(row.id)+"&action=delete",{method:"DELETE"});
  const body=await r.json();
  if(!r.ok){setError(body.error||"Unable to delete service");return;}
  setNotice("Service deleted.");await load(key);
 }

 if(removed)return <div className="rounded-2xl border bg-white p-8"><h1 className="font-display text-3xl">Module not available</h1><p className="mt-3 text-muted">This module is not part of the current Beautique workflow.</p></div>;
 return <><div className="flex items-end justify-between"><div><p className="eyebrow">Management</p><h1 className="mt-2 font-display text-4xl">{title}</h1></div>{mutable.has(key)&&!isProfile&&<button onClick={()=>{setEditing(null);setOpen(true)}} className="rounded-xl bg-charcoal px-4 py-3 text-sm font-bold text-white">Add new</button>}</div>
 {error&&<p role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
 {notice&&<p role="status" className="mt-5 rounded-xl bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
 {isProfile&&<>
 <form key={data?"salon-profile-loaded":"salon-profile-loading"} onSubmit={submit} className="mt-6 max-w-3xl space-y-5 rounded-2xl border bg-white p-5 sm:p-8">
  <div className="grid gap-4 sm:grid-cols-2">
   <Field label="Salon name" name="name" defaultValue={data?.name}/>
   <Field label="Tagline" name="tagline" defaultValue={data?.tagline} optional/>
   <Field label="Phone" name="phone" defaultValue={data?.phone} optional/>
   <Field label="WhatsApp number" name="whatsapp" defaultValue={data?.whatsapp} optional/>
   <Field label="Email" name="email" type="email" defaultValue={data?.email} optional/>
   <Field label="City" name="city" defaultValue={data?.city} optional/>
  </div>
  <Field label="Address" name="address" defaultValue={data?.address} optional/>
  <label className="block text-sm font-bold">Salon description
   <textarea name="description" rows={5} defaultValue={data?.description??""} className="mt-2 w-full rounded-xl border border-charcoal/15 p-3"/>
  </label>
  <div className="grid gap-5 sm:grid-cols-2">
   <label className="block text-sm font-bold">Salon logo
    {data?.logoUrl&&<Image src={data.logoUrl} alt="Current salon logo" width={96} height={96} unoptimized className="my-3 size-24 rounded-xl object-cover"/>}
    <input name="logo" type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 w-full rounded-xl border p-3 text-sm"/>
   </label>
   <label className="block text-sm font-bold">Cover image
    {data?.coverImageUrl&&<Image src={data.coverImageUrl} alt="Current salon cover" width={640} height={160} unoptimized className="my-3 h-24 w-full rounded-xl object-cover"/>}
    <input name="coverImage" type="file" accept="image/jpeg,image/png,image/webp" className="mt-2 w-full rounded-xl border p-3 text-sm"/>
   </label>
  </div>
  <div className="grid gap-4 sm:grid-cols-3">
   <Field label="Instagram URL" name="instagram" defaultValue={data?.instagram} optional/>
   <Field label="Facebook URL" name="facebook" defaultValue={data?.facebook} optional/>
   <Field label="YouTube URL" name="youtube" defaultValue={data?.youtube} optional/>
  </div>
  <button className="rounded-xl bg-charcoal px-5 py-3 font-bold text-white">Save profile</button>
 </form>
 <ChangeSalonPassword/>
 </>}
 {["reports","revenue-management"].includes(key)&&<div className="mt-6 rounded-2xl border bg-white p-5">
  <div className="flex flex-wrap gap-3"><input type="date" value={reportStart} onChange={e=>setReportStart(e.target.value)} className="rounded-xl border p-2" aria-label="Report start"/><input type="date" value={reportEnd} onChange={e=>setReportEnd(e.target.value)} className="rounded-xl border p-2" aria-label="Report end"/><button onClick={()=>{const today=new Date().toISOString().slice(0,10);setReportStart(today);setReportEnd(today)}} className="rounded-xl border px-3">Today</button><button onClick={()=>{const d=new Date();const end=d.toISOString().slice(0,10);setReportEnd(end);setReportStart(new Date(d.getTime()-7*86400000).toISOString().slice(0,10))}} className="rounded-xl border px-3">Last 7 days</button><button onClick={()=>{const d=new Date();const end=d.toISOString().slice(0,10);setReportEnd(end);setReportStart(new Date(d.getTime()-30*86400000).toISOString().slice(0,10))}} className="rounded-xl border px-3">Last 30 days</button></div>
  {data&&<><div className="mt-5 grid gap-4 sm:grid-cols-3"><div className="rounded-xl bg-cream p-4"><p className="text-xs text-muted">Recorded revenue</p><p className="mt-2 text-2xl font-bold">PKR {Number(data.revenue||0).toLocaleString("en-PK")}</p></div><div className="rounded-xl bg-cream p-4"><p className="text-xs text-muted">Appointments</p><p className="mt-2 text-2xl font-bold">{data.appointmentCount||0}</p></div><div className="rounded-xl bg-cream p-4"><p className="text-xs text-muted">Recorded only</p><p className="mt-2 text-sm font-bold">Completed appointments</p></div></div>
  <div className="mt-5 h-64"><ResponsiveContainer width="100%" height="100%"><BarChart data={Object.entries(data.statusDistribution||{}).map(([name,value])=>({name,value}))}><XAxis dataKey="name" tick={{fontSize:10}}/><YAxis/><Tooltip/><Bar dataKey="value" fill="#c98191"/></BarChart></ResponsiveContainer></div></>}
 </div>}
 {isService&&<div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
  <input aria-label="Search services" value={serviceSearch} onChange={event=>setServiceSearch(event.target.value)} placeholder="Search services" className="rounded-xl border border-charcoal/15 bg-white p-3 text-sm"/>
  <select aria-label="Filter by service category" value={serviceCategoryFilter} onChange={event=>setServiceCategoryFilter(event.target.value)} className="rounded-xl border border-charcoal/15 bg-white p-3 text-sm"><option value="">All categories</option>{serviceCategories.map(category=><option key={category.value} value={category.value}>{category.label}</option>)}</select>
  <select aria-label="Filter by gender" value={serviceGenderFilter} onChange={event=>setServiceGenderFilter(event.target.value)} className="rounded-xl border border-charcoal/15 bg-white p-3 text-sm"><option value="">All genders</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="UNISEX">Unisex</option></select>
  <select aria-label="Filter by service status" value={serviceStatusFilter} onChange={event=>setServiceStatusFilter(event.target.value)} className="rounded-xl border border-charcoal/15 bg-white p-3 text-sm"><option value="">All statuses</option><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select>
 </div>}
 {!isProfile&&<section className="mt-6 overflow-x-auto rounded-2xl border bg-white"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-[#faf9f7]"><tr>{rowKeyLabels(key,data).map((label:string)=><th key={label} className="p-4 text-xs uppercase text-muted">{label}</th>)}</tr></thead><tbody>{Array.isArray(displayedData)&&displayedData.map((row:any)=><tr key={row.id} className="border-t">{rowCells(key,row).map(({key:k,value})=>{const text=formatAdminValue(k,value);return <td key={k} className="p-4 align-top">{text}</td>})}{mutable.has(key)&&<td className="p-4"> <button onClick={()=>{setEditing(row);setOpen(true)}} className="mr-3 underline">Edit</button> {(key==="appointment-management"||key==="customer-management")&&(row.phone||row.customer?.phone)&&<a target="_blank" rel="noreferrer"  href={`https://wa.me/${String(row.phone||row.customer?.phone||"").replace(/\D/g,"")}`} className="mr-3 text-green-700 underline">WhatsApp</a>}{isService?<button onClick={()=>toggleService(row)} className="mr-3 text-red-700 underline">{row.active?"Deactivate":"Activate"}</button>:isStaff||isFixedSlots?<button onClick={()=>deactivate(row)} className="mr-3 text-red-700 underline">Deactivate</button>:null}{isService&&<button onClick={()=>deleteService(row)} className="text-red-900 underline">Delete</button>}</td>}</tr>)}</tbody></table>{isService&&Array.isArray(displayedData)&&!displayedData.length&&<p className="p-5 text-sm text-muted">No services match these filters.</p>}</section>}
 {key==="appointment-management"&&<AdminDailySchedule/>}

 <Dialog.Root open={open} onOpenChange={setOpen}><Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-50 bg-black/40"/><Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
 <div className="flex items-center justify-between"><Dialog.Title className="font-display text-2xl">{editing?"Edit":"Add"} {title}</Dialog.Title><Dialog.Close aria-label="Close"><X/></Dialog.Close></div>
 <form onSubmit={submit} className="mt-6 space-y-4">
 {isService&&<>
  <label className="block text-sm font-bold">Service Category
   <select required name="serviceCategory" defaultValue={editing?.serviceCategory??""} className="mt-2 w-full rounded-xl border border-charcoal/15 p-3">
    <option value="">Select a category</option>{serviceCategories.map(category=><option key={category.value} value={category.value}>{category.label}</option>)}
   </select>
  </label>
  <Field label="Service Name" name="name" defaultValue={editing?.name}/>
  <label className="block text-sm font-bold">Gender
   <select required name="gender" defaultValue={editing?.gender??""} className="mt-2 w-full rounded-xl border border-charcoal/15 p-3">
    <option value="">Select gender</option><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="UNISEX">Unisex</option>
   </select>
  </label>
  <div>
   <p className="text-sm font-bold">Included Service Details</p>
   <div className="mt-2 flex flex-wrap gap-2 rounded-xl border border-charcoal/15 p-3">
    {includedDetails.map((tag,index)=><span key={`${tag}-${index}`} className="flex max-w-full items-center gap-1 rounded-full bg-rose-soft px-3 py-1.5 text-sm">
     <input aria-label={`Edit ${tag}`} value={tag} onChange={event=>{const value=event.target.value;if(!value.trim())return;if(includedDetails.some((item,itemIndex)=>itemIndex!==index&&item.toLowerCase()===value.trim().toLowerCase()))return;setIncludedDetails(current=>current.map((item,itemIndex)=>itemIndex===index?value:item));}} className="min-w-0 max-w-[180px] bg-transparent outline-none"/>
     <button type="button" aria-label={`Remove ${tag}`} onClick={()=>setIncludedDetails(current=>current.filter((_,itemIndex)=>itemIndex!==index))} className="grid size-5 place-items-center rounded-full hover:bg-charcoal/10">×</button>
    </span>)}
    <input value={tagDraft} onChange={event=>setTagDraft(event.target.value)} onKeyDown={event=>{if(event.key==="Enter"){event.preventDefault();const tag=tagDraft.trim();if(tag&&!includedDetails.some(item=>item.toLowerCase()===tag.toLowerCase()))setIncludedDetails(current=>[...current,tag]);setTagDraft("");}}} placeholder="Type a detail and press Enter" className="min-w-[220px] flex-1 px-2 py-1.5 text-sm outline-none"/>
   </div>
   <button type="button" onClick={()=>{const tag=tagDraft.trim();if(tag&&!includedDetails.some(item=>item.toLowerCase()===tag.toLowerCase()))setIncludedDetails(current=>[...current,tag]);setTagDraft("");}} className="mt-2 rounded-lg border px-3 py-2 text-xs font-bold">Add detail</button>
  </div>
  <Field label="Price in PKR" name="price" type="number" defaultValue={editing?.price?.toString()}/>
  <Field label="Duration in Minutes" name="durationMin" type="number" defaultValue={editing?.durationMin}/>
  <label className="block text-sm font-bold">Detailed Service Description
   <textarea name="description" rows={5} defaultValue={editing?.description??""} className="mt-2 w-full rounded-xl border border-charcoal/15 p-3"/>
  </label>
  <div onDragOver={event=>event.preventDefault()} onDrop={event=>{event.preventDefault();const file=event.dataTransfer.files?.[0];if(file){if(!["image/jpeg","image/png","image/webp"].includes(file.type)){setError("Use JPG, PNG or WebP.");return;}if(file.size>5*1024*1024){setError("Image must be 5 MB or smaller.");return;}const input=event.currentTarget.querySelector<HTMLInputElement>('input[type="file"]');if(input){const transfer=new DataTransfer();transfer.items.add(file);input.files=transfer.files;}setServiceImagePreview(URL.createObjectURL(file));}}} className="rounded-xl border-2 border-dashed border-charcoal/20 p-4">
   <p className="text-sm font-bold">Service Image</p>
   {serviceImagePreview&&<img src={serviceImagePreview} alt="Service preview" className="mt-3 h-44 w-full rounded-xl object-cover"/>}
   <input name="image" type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>{const file=event.target.files?.[0];if(!file)return;if(!["image/jpeg","image/png","image/webp"].includes(file.type)){setError("Use JPG, PNG or WebP.");event.target.value="";return;}if(file.size>5*1024*1024){setError("Image must be 5 MB or smaller.");event.target.value="";return;}setServiceImagePreview(URL.createObjectURL(file));}} className="mt-3 w-full text-sm"/>
   <p className="mt-2 text-xs text-muted">Drag and drop, or choose a JPG, PNG or WebP image up to 5 MB.</p>
   {serviceImagePreview&&<button type="button" onClick={()=>{setServiceImagePreview("");const input=document.querySelector<HTMLInputElement>('input[name="image"]');if(input)input.value="";}} className="mt-3 text-xs font-bold text-red-700">Remove image</button>}
  </div>
  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isDemo" defaultChecked={editing?.isDemo===true}/> Demonstration service — awaiting owner approval</label>
  <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={editing?.active!==false}/> Active</label>
 </>}
 {isStaff&&<><Field label="Name" name="name" defaultValue={editing?.name}/><Field label="Designation" name="role" defaultValue={editing?.role}/><Field label="Specialization" name="specialization" defaultValue={editing?.role}/><Field label="Email" name="email" type="email" defaultValue={editing?.email}/><Field label="Phone" name="phone" defaultValue={editing?.phone}/><fieldset><legend className="text-sm font-bold">Assigned services</legend><div className="mt-2 grid gap-2">{services.map((s:any)=><label key={s.id} className="flex gap-2 text-sm"><input type="checkbox" name="serviceIds" value={s.id} defaultChecked={editing?.services?.some((x:any)=>x.serviceId===s.id)}/>{s.name}</label>)}</div></fieldset><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={editing?.active!==false}/> Active</label><p className="text-xs text-muted">Specialization is stored as the staff designation in the current schema.</p></>}
 {isSchedule&&<><SelectObjectField label="Staff member" name="staffId" options={staff.map(s=>({value:s.id,label:s.name}))} defaultValue={editing?.staffId}/><SelectField label="Weekday" name="weekday" options={weekdays} defaultValue={editing?.weekday}/><Field label="Start time" name="startTime" type="time" defaultValue={editing?.startTime}/><Field label="End time" name="endTime" type="time" defaultValue={editing?.endTime}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={editing?.active!==false}/> Active</label></>}
 {isBreak&&<><SelectObjectField label="Staff member" name="staffId" options={staff.map(s=>({value:s.id,label:s.name}))} defaultValue={editing?.staffId}/><SelectField label="Day" name="weekday" options={weekdays} defaultValue={editing?.weekday}/><Field label="Start time" name="startTime" type="time" defaultValue={editing?.startTime}/><Field label="End time" name="endTime" type="time" defaultValue={editing?.endTime}/></>}
 {isLeave&&<><SelectObjectField label="Staff member" name="staffId" options={staff.map(s=>({value:s.id,label:s.name}))} defaultValue={editing?.staffId}/><Field label="Start date" name="startAt" type="datetime-local" defaultValue={editing?.startAt?.slice(0,16)}/><Field label="End date" name="endAt" type="datetime-local" defaultValue={editing?.endAt?.slice(0,16)}/><Field label="Reason" name="reason" defaultValue={editing?.reason}/></>}
 {isHours&&<><SelectField label="Weekday" name="weekday" options={weekdays} defaultValue={editing?.weekday}/><Field label="Opening time" name="openTime" type="time" defaultValue={editing?.openTime}/><Field label="Closing time" name="closeTime" type="time" defaultValue={editing?.closeTime}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="isClosed" defaultChecked={editing?.isClosed}/> Closed</label></>}
 {isSettings&&<><Field label="Salon name" name="name" defaultValue={editing?.name}/><Field label="Tagline" name="tagline" defaultValue={editing?.tagline}/><Field label="Salon description" name="description" defaultValue={editing?.description}/><Field label="Phone" name="phone" defaultValue={editing?.phone}/><Field label="Email" name="email" type="email" defaultValue={editing?.email}/><Field label="Address" name="address" defaultValue={editing?.address}/><Field label="City" name="city" defaultValue={editing?.city}/><label className="block text-sm font-bold">Salon logo<input name="logo" type="file" accept="image/*" className="mt-2 w-full rounded-xl border p-3"/></label>{editing?.logoUrl&&<img src={editing.logoUrl} alt="Current salon logo" className="h-24 w-24 rounded-full object-cover"/>}<label className="block text-sm font-bold">Cover image<input name="coverImage" type="file" accept="image/*" className="mt-2 w-full rounded-xl border p-3"/></label>{editing?.coverImageUrl&&<img src={editing.coverImageUrl} alt="Current cover" className="h-36 w-full rounded-xl object-cover"/>}<Field label="Instagram URL" name="instagram" defaultValue={editing?.instagram}/><Field label="Facebook URL" name="facebook" defaultValue={editing?.facebook}/><Field label="YouTube URL" name="youtube" defaultValue={editing?.youtube}/><Field label="Cancellation policy" name="cancellationPolicy" defaultValue={editing?.cancellationPolicy}/><Field label="Rescheduling policy" name="reschedulingPolicy" defaultValue={editing?.reschedulingPolicy}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="autoApproval" defaultChecked={editing?.autoApproval!==false}/> Automatic booking approval</label></>}
 {isFixedSlots&&<><Field label="Date" name="dateKey" type="date" defaultValue={editing?.dateKey}/><Field label="Time" name="time" type="time" defaultValue={editing?.time}/><label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={editing?.active!==false}/> Active / available</label></>}
 {key==="appointment-management"&&(editing?<><Field label="Appointment ID" name="id" defaultValue={editing?.id} readOnly/><Field label="Reschedule start time" name="startAt" type="datetime-local" defaultValue={editing?.startAt?.slice(0,16)}/><SelectField label="Status" name="status" options={statuses} defaultValue={editing?.status}/></>:<><Field label="Customer name" name="name"/><Field label="Phone" name="phone"/><Field label="Start time" name="startAt" type="datetime-local"/><fieldset><legend className="text-sm font-bold">Services (select all that apply)</legend><div className="mt-2 grid gap-2">{services.filter((service:any)=>service.active).map((service:any)=><label key={service.id} className="flex gap-2 text-sm"><input type="checkbox" name="serviceIds" value={service.id}/>{service.name} · {service.durationMin} min</label>)}</div></fieldset><SelectField label="Status" name="status" options={["PENDING","CONFIRMED"]} defaultValue="PENDING"/></>)}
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
 if(key==="services"||key==="service-management")return ["Name","Service Category","Gender","Price","Duration","Status","Owner Approval"];
 if(key==="categories"||key==="category-management")return ["Name","Status"];
 if(key==="subcategories"||key==="subcategory-management")return ["Name","Category","Status"];
 if(key==="staff"||key==="staff-management")return ["Name","Designation","Email","Status"];
 if(key==="customers"||key==="customer-management")return ["Name","Phone","Email"];
 return data?.[0]?Object.keys(data[0]).slice(0,5).map(k=>k):[];
}
function rowCells(key:string,row:any){
 if(key==="fixed-slots")return [{key:"dateKey",value:row.dateKey},{key:"time",value:row.time},{key:"active",value:row.active}];
 if(key==="appointments"||key==="appointment-management"){
  return [{key:"reference",value:row.reference},{key:"customer",value:row.customer?.name},{key:"services",value:row.services?.map((x:any)=>x.nameSnapshot).join(", ")},{key:"staff",value:row.staff?.name||"Not assigned"},{key:"status",value:row.status},{key:"startAt",value:row.startAt}];
 }
 if(key==="services"||key==="service-management")return [{key:"name",value:row.name},{key:"category",value:serviceCategoryLabel(row.serviceCategory)??"Needs category"},{key:"gender",value:row.gender},{key:"price",value:row.price},{key:"duration",value:row.durationMin},{key:"active",value:row.active},{key:"demo",value:row.isDemo}];
 if(key==="categories"||key==="category-management")return [{key:"name",value:row.name},{key:"active",value:row.active}];
 if(key==="subcategories"||key==="subcategory-management")return [{key:"name",value:row.name},{key:"category",value:row.category?.name},{key:"active",value:row.active}];
 if(key==="staff"||key==="staff-management")return [{key:"name",value:row.name},{key:"role",value:row.role},{key:"email",value:row.email},{key:"active",value:row.active}];
 if(key==="customers"||key==="customer-management")return [{key:"name",value:row.name},{key:"phone",value:row.phone},{key:"email",value:row.email}];
 return Object.entries(row).slice(0,5).map(([key,value])=>({key,value}));
}
function formatAdminValue(key:string,value:any){
 if(key==="price")return `PKR ${Number(value||0).toLocaleString("en-PK")}`;
 if(key==="duration")return `${value} min`;
 if(key==="active")return value?"Active":"Inactive";
 if(key==="demo")return value?"Awaiting approval":"Approved";
 if(key==="startAt"&&value)return new Date(value).toLocaleString("en-PK",{timeZone:"Asia/Karachi"});
 return typeof value==="object"&&value!==null?JSON.stringify(value).slice(0,70):String(value??"");
}
function Field({label,name,type="text",defaultValue="",readOnly=false,optional=false}:{label:string,name:string,type?:string,defaultValue?:string|number|null,readOnly?:boolean,optional?:boolean}){return <label className="block text-sm font-bold">{label}<input required={!optional&&name!=="description"&&name!=="reason"&&name!=="email"&&name!=="phone"&&name!=="address"&&name!=="tagline"&&name!=="cancellationPolicy"&&name!=="reschedulingPolicy"} name={name} type={type} readOnly={readOnly} defaultValue={defaultValue??""} className="mt-2 w-full rounded-xl border border-charcoal/15 p-3"/></label>}
function SelectField({label,name,options,defaultValue}:{label:string,name:string,options:string[],defaultValue?:string}){return <label className="block text-sm font-bold">{label}<select name={name} defaultValue={defaultValue} className="mt-2 w-full rounded-xl border border-charcoal/15 p-3">{options.map(o=><option key={o} value={o}>{o}</option>)}</select></label>}
function SelectObjectField({label,name,options,defaultValue}:{label:string,name:string,options:{value:string,label:string}[],defaultValue?:string}){return <label className="block text-sm font-bold">{label}<select name={name} defaultValue={defaultValue} className="mt-2 w-full rounded-xl border border-charcoal/15 p-3">{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>}

function ChangeSalonPassword(){
 const [error,setError]=useState("");const [notice,setNotice]=useState("");const [loading,setLoading]=useState(false);
 async function submit(event:FormEvent<HTMLFormElement>){
  event.preventDefault();setError("");setNotice("");setLoading(true);
  const formElement=event.currentTarget;const form=new FormData(formElement);
  try{
   const response=await fetch("/api/salon/change-password",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({currentPassword:form.get("currentPassword"),newPassword:form.get("newPassword"),confirmPassword:form.get("confirmPassword")})});
   const body=await response.json();
   if(!response.ok){setError(body.error||"Unable to update password.");return;}
   formElement.reset();setNotice(body.message||"Password updated successfully.");
  }catch{
   setError("Unable to reach the server. Please try again.");
  }finally{
   setLoading(false);
  }
 }
 return <section className="mt-6 max-w-3xl rounded-2xl border bg-white p-5 sm:p-8">
  <h2 className="font-display text-2xl">Change password</h2>
  <p className="mt-2 text-sm text-muted">Verify your current password before setting a new one.</p>
  <form onSubmit={submit} className="mt-5 space-y-4">
   <label className="block text-sm font-bold">Current password<input name="currentPassword" type="password" autoComplete="current-password" required className="mt-2 w-full rounded-xl border border-charcoal/15 p-3"/></label>
   <label className="block text-sm font-bold">New password<input name="newPassword" type="password" autoComplete="new-password" minLength={10} maxLength={128} required className="mt-2 w-full rounded-xl border border-charcoal/15 p-3"/><span className="mt-1 block text-xs font-normal text-muted">Use at least 10 characters.</span></label>
   <label className="block text-sm font-bold">Confirm new password<input name="confirmPassword" type="password" autoComplete="new-password" minLength={10} maxLength={128} required className="mt-2 w-full rounded-xl border border-charcoal/15 p-3"/></label>
   {error&&<p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
   {notice&&<p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
   <button disabled={loading} className="rounded-xl bg-charcoal px-5 py-3 font-bold text-white disabled:opacity-60">{loading?"Updating…":"Update password"}</button>
  </form>
 </section>
}
