import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { availableSlots, overlaps } from "@/lib/scheduling";

export async function GET(request:NextRequest,{params}:{params:Promise<{reference:string}>}) {
 const {reference}=await params;
 const phone=request.nextUrl.searchParams.get("phone")?.trim();
 if(!phone)return NextResponse.json({error:"Phone verification is required"}, {status:400});
 const appointment=await prisma.appointment.findFirst({where:{reference,customer:{phone}},include:{customer:{select:{name:true,phone:true,email:true}},staff:true,services:true,history:{orderBy:{changedAt:"desc"}}}});
 if(!appointment)return NextResponse.json({error:"Appointment not found"}, {status:404});
 return NextResponse.json({data:appointment});
}

export async function PATCH(request:NextRequest,{params}:{params:Promise<{reference:string}>}) {
 const {reference}=await params;
 const schema=z.object({phone:z.string().min(7),action:z.enum(["cancel","reschedule"]),startAt:z.string().datetime().optional()});
 const parsed=schema.safeParse(await request.json());
 if(!parsed.success)return NextResponse.json({error:"Invalid request"}, {status:400});
 const appointment=await prisma.appointment.findFirst({where:{reference,customer:{phone:parsed.data.phone}},include:{customer:true,services:true}});
 if(!appointment)return NextResponse.json({error:"Appointment not found"}, {status:404});
 if(!["PENDING","CONFIRMED"].includes(appointment.status))return NextResponse.json({error:"Appointment cannot be changed"}, {status:409});
 if(appointment.startAt.getTime()-Date.now()<24*60*60*1000)return NextResponse.json({error:"Changes must be requested at least 24 hours before appointment"}, {status:409});
 if(parsed.data.action==="cancel"){
  await prisma.appointment.update({where:{id:appointment.id},data:{status:"CANCELLED",history:{create:{status:"CANCELLED"}}}});
  return NextResponse.json({data:{status:"CANCELLED"}});
 }
 if(!parsed.data.startAt)return NextResponse.json({error:"New start time is required"}, {status:400});
 const start=new Date(parsed.data.startAt);
 const end=new Date(start.getTime()+appointment.totalDurationMin*60000);
 const karachi=new Date(start.getTime()+5*60*60*1000).toISOString();
 const serviceIds=appointment.services.map(service=>service.serviceId);
 const slots=await availableSlots(karachi.slice(0,10),serviceIds,appointment.id);
 const slot=slots.find(item=>item.startAt===start.toISOString());
 if(!slot)return NextResponse.json({error:"Selected time is unavailable. Please refresh and choose another slot."}, {status:409});
 const settings=await prisma.salonSettings.findFirst();
 const buffer=settings?.bufferMinutes??0;
 await Promise.all(slot.staffIds.map(staffId=>prisma.staffLock.upsert({where:{staffId},update:{},create:{staffId}})));
 try {
  await prisma.$transaction(async tx=>{
   await Promise.all(slot.staffIds.map(staffId=>tx.staffLock.update({where:{staffId},data:{revision:{increment:1}}})));
   for(const staffId of slot.staffIds){
    const conflicts=await tx.appointment.findMany({where:{id:{not:appointment.id},staffId,status:{in:["PENDING","CONFIRMED","IN_PROGRESS"]}},select:{startAt:true,endAt:true}});
    if(conflicts.some(item=>overlaps(start,end,item.startAt,item.endAt,buffer)))throw new Error("STAFF_CONFLICT");
   }
   await tx.appointment.update({where:{id:appointment.id},data:{startAt:start,endAt:end,history:{create:{status:appointment.status}}}});
  });
  return NextResponse.json({data:{status:appointment.status,startAt:start}});
 } catch {
  return NextResponse.json({error:"Selected time was just reserved. Please choose another slot."}, {status:409});
 }
}
