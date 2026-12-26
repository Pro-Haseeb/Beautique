"use client";
import Link from "next/link";
import { BarChart3, CalendarDays, ChevronLeft, Menu, Settings, Sparkles, Users, Wrench } from "lucide-react";
import { useState } from "react";
import { signOut } from "next-auth/react";

const groups=[["Overview","/admin","BarChart3"],["Appointments","/admin/appointment-management","CalendarDays"],["Calendar","/admin/appointment-calendar","CalendarDays"],["Services","/admin/service-management","Wrench"],["Categories","/admin/category-management","Wrench"],["Customers","/admin/customer-management","Users"],["Settings","/admin/salon-settings","Settings"]];
const icons={BarChart3,CalendarDays,Settings,Users,Wrench};

export function AdminShell({children}:{children:React.ReactNode}) {
 const [collapsed,setCollapsed]=useState(false);
 return <div className="min-h-screen bg-[#f7f5f1] text-charcoal"><aside className={`fixed inset-y-0 left-0 z-30 bg-charcoal text-white transition-all ${collapsed?"w-20":"w-64"}`}><div className="flex h-18 items-center justify-between px-5"><Link href="/admin" className="flex items-center gap-2"><Sparkles className="text-gold"/>{!collapsed&&<span className="font-display text-xl">Beautique</span>}</Link></div><nav className="mt-4 space-y-1 px-3">{groups.map(([label,href,icon])=>{const Icon=icons[icon as keyof typeof icons];return <Link title={collapsed?label:undefined} key={href} href={href} className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm text-white/70 hover:bg-white/10 hover:text-white"><Icon size={18}/>{!collapsed&&label}</Link>})}</nav><button onClick={()=>setCollapsed(!collapsed)} className="absolute -right-3 top-20 grid size-7 place-items-center rounded-full border bg-white text-charcoal" aria-label="Collapse sidebar">{collapsed?<Menu size={14}/>:<ChevronLeft size={14}/>}</button></aside>
 <div className={`${collapsed?"ml-20":"ml-64"} transition-all`}><header className="sticky top-0 z-20 flex h-18 items-center justify-between border-b bg-white px-5 md:px-8"><p className="font-bold">Admin Console</p><div className="flex items-center gap-3"><span className="hidden text-sm text-muted sm:block">Administrator</span><button onClick={()=>signOut({callbackUrl:"/"})} className="rounded-full border px-3 py-2 text-xs font-bold">Logout</button><span className="grid size-9 place-items-center rounded-full bg-rose-soft text-xs font-bold">AD</span></div></header><main className="p-5 md:p-8">{children}</main></div></div>;
}
