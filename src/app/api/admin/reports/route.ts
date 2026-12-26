import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  if (!(await auth())?.user) return NextResponse.json({error:"Unauthorized"}, {status:401});
  const start = request.nextUrl.searchParams.get("start");
  const end = request.nextUrl.searchParams.get("end");
  const startAt = start ? new Date(start+"T00:00:00Z") : new Date(Date.now()-30*86400000);
  const endAt = end ? new Date(end+"T23:59:59Z") : new Date();
  const appointments = await prisma.appointment.findMany({
    where:{startAt:{gte:startAt,lte:endAt}},
    include:{services:true,staff:true,history:true},
  });
  const completed = appointments.filter(a=>a.status==="COMPLETED");
  const revenue = completed.reduce((sum,a)=>sum+a.services.reduce((s,x)=>s+Number(x.priceSnapshot),0),0);
  const statusDistribution = appointments.reduce<Record<string,number>>((acc,a)=>{acc[a.status]=(acc[a.status]??0)+1;return acc},{});
  const popular = completed.flatMap(a=>a.services).reduce<Record<string,{name:string,count:number}>>((acc,s)=>{acc[s.serviceId]??={name:s.nameSnapshot,count:0};acc[s.serviceId].count++;return acc},{});
  return NextResponse.json({data:{revenue,statusDistribution,popularServices:Object.values(popular),appointmentCount:appointments.length,recordedOnly:true}});
}
