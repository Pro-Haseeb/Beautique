import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { availableSlots } from "@/lib/scheduling";

const querySchema=z.object({ date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/), serviceIds:z.string().min(1), salonId:z.string().regex(/^[a-f\d]{24}$/i), excludeAppointmentId:z.string().regex(/^[a-f\d]{24}$/i).optional() });

export async function GET(request:NextRequest){
 const parsed=querySchema.safeParse({date:request.nextUrl.searchParams.get("date"),serviceIds:request.nextUrl.searchParams.get("serviceIds"), excludeAppointmentId:request.nextUrl.searchParams.get("excludeAppointmentId")||undefined,salonId:request.nextUrl.searchParams.get("salonId")||undefined});
 if(!parsed.success)return NextResponse.json({error:"Invalid availability query"}, {status:400});
 const serviceIds=parsed.data.serviceIds.split(",").filter(Boolean);
 if(!serviceIds.length||serviceIds.some(id=>!/^[a-f\d]{24}$/i.test(id)))return NextResponse.json({error:"Invalid service selection"},{status:400});
 try {
  const salon=await prisma.salon.findFirst({where:{id:parsed.data.salonId,status:"APPROVED",active:true},select:{id:true}});
  if(!salon)return NextResponse.json({error:"Salon not found"},{status:404});
  const slots=await availableSlots(parsed.data.date,serviceIds,parsed.data.excludeAppointmentId,parsed.data.salonId);
  return NextResponse.json({data:[...new Set(slots.map(slot=>slot.startAt))].sort()});
 } catch {
  return NextResponse.json({error:"Availability could not be calculated"}, {status:500});
 }
}
