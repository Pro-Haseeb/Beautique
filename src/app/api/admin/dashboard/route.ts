import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET(){
 const session=await auth();
 if(!session?.user)return NextResponse.json({error:"Unauthorized"}, {status:401});
 const shifted=new Date(Date.now()+5*3600000);
 const startUtc=Date.UTC(shifted.getUTCFullYear(),shifted.getUTCMonth(),shifted.getUTCDate())-5*3600000;
 const today=new Date(startUtc); const tomorrow=new Date(startUtc+86400000);
 const [totalAppointments,todayAppointments,pending,confirmed,completed,cancelled,noShow,totalCustomers,newCustomers,activeStaff,totalServices,recent,upcoming,revenue] = await Promise.all([
 prisma.appointment.count(),prisma.appointment.count({where:{startAt:{gte:today,lt:tomorrow}}}),prisma.appointment.count({where:{status:"PENDING"}}),prisma.appointment.count({where:{status:"CONFIRMED"}}),prisma.appointment.count({where:{status:"COMPLETED"}}),prisma.appointment.count({where:{status:"CANCELLED"}}),prisma.appointment.count({where:{status:"NO_SHOW"}}),prisma.customer.count({where:{archived:false}}),prisma.customer.count({where:{archived:false,createdAt:{gte:new Date(Date.now()-30*86400000)}}}),prisma.staff.count({where:{active:true}}),prisma.service.count({where:{active:true}}),prisma.appointment.findMany({take:8,orderBy:{createdAt:"desc"},include:{customer:true,services:true}}),prisma.appointment.findMany({take:8,where:{startAt:{gte:new Date()},status:{in:["PENDING","CONFIRMED"]}},orderBy:{startAt:"asc"},include:{customer:true,services:true}}),prisma.appointment.aggregate({_sum:{totalPrice:true},where:{status:"COMPLETED"}})
 ]);
 return NextResponse.json({data:{totalAppointments,todayAppointments,pending,confirmed,completed,cancelled,noShow,totalCustomers,newCustomers,activeStaff,totalServices,recent,upcoming,recordedRevenue:Number(revenue._sum.totalPrice??0),revenueNote:"Completed appointment totals are recorded service prices, not verified payments."}});
}
