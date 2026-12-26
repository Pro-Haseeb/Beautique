import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { availableSlots } from "@/lib/scheduling";

const querySchema=z.object({ date:z.string().regex(/^\d{4}-\d{2}-\d{2}$/), serviceIds:z.string().min(1), excludeAppointmentId:z.string().optional() });

export async function GET(request:NextRequest){
 const parsed=querySchema.safeParse({date:request.nextUrl.searchParams.get("date"),serviceIds:request.nextUrl.searchParams.get("serviceIds"),excludeAppointmentId:request.nextUrl.searchParams.get("excludeAppointmentId")||undefined});
 if(!parsed.success)return NextResponse.json({error:"Invalid availability query"}, {status:400});
 const serviceIds=parsed.data.serviceIds.split(",").filter(Boolean);
 try {
  const slots=await availableSlots(parsed.data.date,serviceIds,parsed.data.excludeAppointmentId);
  return NextResponse.json({data:[...new Set(slots.map(slot=>slot.startAt))].sort()});
 } catch {
  return NextResponse.json({error:"Availability could not be calculated"}, {status:500});
 }
}
