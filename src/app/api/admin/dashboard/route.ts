import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET(){
 const session=await auth();
 if(!session?.user)return NextResponse.json({error:"Unauthorized"}, {status:401});
 const today=new Date(); today.setUTCHours(0,0,0,0); const tomorrow=new Date(today);tomorrow.setUTCDate(tomorrow.getUTCDate()+1);
 const [totalAppointments,todayAppointments,pending,confirmed,completed,cancelled,totalCustomers,totalServices,recent,upcoming,revenue] = await Promise.all([
 prisma.appointment.count(),prisma.appointment.count({where:{startAt:{gte:today,lt:tomorrow}}}),prisma.appointment.count({where:{status:"PENDING"}}),prisma.appointment.count({where:{status:"CONFIRMED"}}),prisma.appointment.count({where:{status:"COMPLETED"}}),prisma.appointment.count({where:{status:"CANCELLED"}}),prisma.customer.count(),prisma.service.count({where:{active:true}}),prisma.appointment.findMany({take:8,orderBy:{createdAt:"desc"},include:{customer:true}}),prisma.appointment.findMany({take:8,where:{startAt:{gte:new Date()},status:{in:["PENDING","CONFIRMED"]}},orderBy:{startAt:"asc"},include:{customer:true}}),prisma.appointment.aggregate({_sum:{totalPrice:true},where:{status:"COMPLETED"}})
 ]);
 return NextResponse.json({data:{totalAppointments,todayAppointments,pending,confirmed,completed,cancelled,totalCustomers,totalServices,recent,upcoming,recordedRevenue:Number(revenue._sum.totalPrice??0)}});
}
