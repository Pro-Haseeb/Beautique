import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveAdmin } from "@/lib/admin-auth";

export async function GET(){
 const user=await getActiveAdmin();
 if(!user)return NextResponse.json({error:"Unauthorized"}, {status:401});
 if(user.role==="SYSTEM_ADMIN")return NextResponse.json({error:"System administrators use the platform salon management dashboard."},{status:403});
 const salonId=user.salonId;
 if(!salonId)return NextResponse.json({error:"Salon context is required"},{status:403});
 const shifted=new Date(Date.now()+5*3600000);
 const startUtc=Date.UTC(shifted.getUTCFullYear(),shifted.getUTCMonth(),shifted.getUTCDate())-5*3600000;
 const today=new Date(startUtc); const tomorrow=new Date(startUtc+86400000);
 const [totalAppointments,todayAppointments,pending,confirmed,completed,cancelled,noShow,totalCustomers,newCustomers,activeStaff,totalServices,activeServices,inactiveServices,recent,upcoming,revenue] = await Promise.all([
 prisma.appointment.count({where:{salonId}}),prisma.appointment.count({where:{salonId,startAt:{gte:today,lt:tomorrow}}}),prisma.appointment.count({where:{salonId,status:"PENDING"}}),prisma.appointment.count({where:{salonId,status:"CONFIRMED"}}),prisma.appointment.count({where:{salonId,status:"COMPLETED"}}),prisma.appointment.count({where:{salonId,status:"CANCELLED"}}),prisma.appointment.count({where:{salonId,status:"NO_SHOW"}}),prisma.customer.count({where:{salonId,archived:false}}),prisma.customer.count({where:{salonId,archived:false,createdAt:{gte:new Date(Date.now()-30*86400000)}}}),prisma.staff.count({where:{salonId,active:true}}),prisma.service.count({where:{salonId}}),prisma.service.count({where:{salonId,active:true}}),prisma.service.count({where:{salonId,active:false}}),prisma.appointment.findMany({where:{salonId},take:8,orderBy:{createdAt:"desc"},include:{customer:true,services:true}}),prisma.appointment.findMany({where:{salonId,startAt:{gte:new Date()},status:{in:["PENDING","CONFIRMED"]}},take:8,orderBy:{startAt:"asc"},include:{customer:true,services:true}}),prisma.appointment.aggregate({_sum:{totalPrice:true},where:{salonId,status:"COMPLETED"}})
 ]);
 return NextResponse.json({data:{totalAppointments,todayAppointments,pending,confirmed,completed,cancelled,noShow,totalCustomers,newCustomers,activeStaff,totalServices,activeServices,inactiveServices,recent,upcoming,recordedRevenue:Number(revenue._sum.totalPrice??0),revenueNote:"Completed appointment totals are recorded service prices, not verified payments."}});
}
