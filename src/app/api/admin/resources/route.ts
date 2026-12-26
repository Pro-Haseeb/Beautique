import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { AppointmentStatus } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

async function authorized(){return !!(await auth())?.user;}

export async function GET(request:NextRequest){
 if(!await authorized())return NextResponse.json({error:"Unauthorized"},{status:401});
 const entity=request.nextUrl.searchParams.get("entity");
 const search=request.nextUrl.searchParams.get("search")?.trim();
 if(entity==="appointments")return NextResponse.json({data:await prisma.appointment.findMany({take:100,orderBy:{startAt:"desc"},include:{customer:true,staff:true,services:true}})});
 if(entity==="services")return NextResponse.json({data:await prisma.service.findMany({where:search?{name:{contains:search,mode:"insensitive"}}:{},include:{category:true},orderBy:{name:"asc"}})});
 if(entity==="staff")return NextResponse.json({data:await prisma.staff.findMany({where:search?{name:{contains:search,mode:"insensitive"}}:{},include:{services:{include:{service:true}}},orderBy:{name:"asc"}})});
 if(entity==="customers")return NextResponse.json({data:await prisma.customer.findMany({where:search?{OR:[{name:{contains:search,mode:"insensitive"}},{phone:{contains:search}},{email:{contains:search,mode:"insensitive"}}]}:{},include:{appointments:{take:10,orderBy:{startAt:"desc"}}},orderBy:{name:"asc"}})});
 if(entity==="categories")return NextResponse.json({data:await prisma.serviceCategory.findMany({orderBy:{name:"asc"}})});
 if(entity==="settings")return NextResponse.json({data:await prisma.salonSettings.findFirst()});
 if(entity==="schedules")return NextResponse.json({data:await prisma.staffSchedule.findMany({include:{staff:true},orderBy:[{staffId:"asc"},{weekday:"asc"}]})});
 if(entity==="breaks")return NextResponse.json({data:await prisma.staffBreak.findMany({include:{staff:true},orderBy:[{staffId:"asc"},{weekday:"asc"}]})});
 if(entity==="leaves")return NextResponse.json({data:await prisma.staffLeave.findMany({include:{staff:true},orderBy:{startAt:"desc"}})});
 if(entity==="business-hours")return NextResponse.json({data:await prisma.businessHours.findMany({orderBy:{weekday:"asc"}})});
 if(entity==="fixed-slots")return NextResponse.json({data:await prisma.fixedSlot.findMany({orderBy:[{dateKey:"asc"},{time:"asc"}]})});
 if(entity==="special-closures")return NextResponse.json({data:await prisma.specialClosure.findMany({orderBy:{dateKey:"asc"}})});
 return NextResponse.json({error:"Unknown entity"},{status:400});
}

export async function POST(request:NextRequest){
 if(!await authorized())return NextResponse.json({error:"Unauthorized"},{status:401});
 const body=await request.json();const entity=request.nextUrl.searchParams.get("entity");
 if(entity==="categories"){const parsed=z.object({name:z.string().min(2)}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid category"}, {status:400});return NextResponse.json({data:await prisma.serviceCategory.create({data:parsed.data})},{status:201});}
 if(entity==="services"){const parsed=z.object({categoryId:z.string(),name:z.string().min(2),description:z.string().optional(),imageUrl:z.string().url().optional(),price:z.number().positive(),durationMin:z.number().int().positive(),active:z.boolean().optional()}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid service"}, {status:400});const d=parsed.data;return NextResponse.json({data:await prisma.service.create({data:{...d,price:Math.round(d.price)}})},{status:201});}
 if(entity==="staff"){const parsed=z.object({name:z.string().min(2),role:z.string().min(2),email:z.string().email().optional().or(z.literal("")),phone:z.string().optional(),serviceIds:z.array(z.string()).optional()}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid staff"}, {status:400});const {serviceIds,...staff}=parsed.data;const created=await prisma.staff.create({data:{...staff,email:staff.email||null, ...(serviceIds?.length?{services:{create:serviceIds.map(serviceId=>({serviceId}))}}:{})}});return NextResponse.json({data:created},{status:201});}
 if(entity==="settings"){const parsed=z.object({name:z.string().optional(),tagline:z.string().optional(),phone:z.string().optional(),email:z.string().email().optional(),address:z.string().optional(),cancellationPolicy:z.string().optional(),reschedulingPolicy:z.string().optional(),slotIntervalMin:z.coerce.number().int().positive().optional(),bufferMinutes:z.coerce.number().int().nonnegative().optional(),minimumNoticeMinutes:z.coerce.number().int().nonnegative().optional(),maxAdvanceBookingDays:z.coerce.number().int().positive().optional(),autoApproval:z.coerce.boolean().optional()}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid settings"}, {status:400});const existing=await prisma.salonSettings.findFirst();return NextResponse.json({data:existing?await prisma.salonSettings.update({where:{id:existing.id},data:parsed.data}):await prisma.salonSettings.create({data:{timezone:"Asia/Karachi",...parsed.data}})});}
 if(entity==="schedules"){const p=z.object({staffId:z.string(),weekday:z.enum(["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"]),startTime:z.string(),endTime:z.string(),active:z.boolean().optional()}).safeParse(body);if(!p.success)return NextResponse.json({error:"Invalid schedule"},{status:400});return NextResponse.json({data:await prisma.staffSchedule.create({data:p.data})},{status:201});}
 if(entity==="breaks"){const p=z.object({staffId:z.string(),weekday:z.enum(["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"]),startTime:z.string(),endTime:z.string()}).safeParse(body);if(!p.success)return NextResponse.json({error:"Invalid break"},{status:400});return NextResponse.json({data:await prisma.staffBreak.create({data:p.data})},{status:201});}
 if(entity==="leaves"){const p=z.object({staffId:z.string(),startAt:z.string().datetime(),endAt:z.string().datetime(),reason:z.string().optional()}).safeParse(body);if(!p.success)return NextResponse.json({error:"Invalid leave"},{status:400});return NextResponse.json({data:await prisma.staffLeave.create({data:{staffId:p.data.staffId,startAt:new Date(p.data.startAt),endAt:new Date(p.data.endAt),reason:p.data.reason}})},{status:201});}
 if(entity==="business-hours"){const p=z.object({weekday:z.enum(["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"]),isClosed:z.boolean(),openTime:z.string().nullable().optional(),closeTime:z.string().nullable().optional()}).safeParse(body);if(!p.success)return NextResponse.json({error:"Invalid business hours"},{status:400});return NextResponse.json({data:await prisma.businessHours.upsert({where:{weekday:p.data.weekday},update:p.data,create:p.data})});}
 if(entity==="fixed-slots"){const p=z.object({dateKey:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),time:z.string().regex(/^\d{2}:\d{2}$/),active:z.boolean().optional()}).safeParse(body);if(!p.success)return NextResponse.json({error:"Invalid fixed slot"},{status:400});const slot=await prisma.fixedSlot.upsert({where:{dateKey_time:{dateKey:p.data.dateKey,time:p.data.time}},update:{active:p.data.active??true},create:{dateKey:p.data.dateKey,time:p.data.time,active:p.data.active??true}});return NextResponse.json({data:slot},{status:201});}
 if(entity==="special-closures"){const p=z.object({dateKey:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),reason:z.string().optional()}).safeParse(body);if(!p.success)return NextResponse.json({error:"Invalid closure"},{status:400});return NextResponse.json({data:await prisma.specialClosure.upsert({where:{dateKey:p.data.dateKey},update:{reason:p.data.reason},create:p.data})},{status:201});}
 return NextResponse.json({error:"Unknown entity"},{status:400});
}

export async function PATCH(request:NextRequest){
 if(!await authorized())return NextResponse.json({error:"Unauthorized"},{status:401});
 const body=await request.json();const entity=request.nextUrl.searchParams.get("entity");const id=body.id;
 if(!id)return NextResponse.json({error:"ID required"}, {status:400});
 if(entity==="services"){return NextResponse.json({data:await prisma.service.update({where:{id},data:{categoryId:body.categoryId||undefined,name:body.name,description:body.description,imageUrl:body.imageUrl||undefined,price:body.price!==undefined?Number(body.price):undefined,durationMin:body.durationMin,active:body.active}})});}
 if(entity==="staff"){const staff=await prisma.staff.update({where:{id},data:{name:body.name,role:body.role,active:body.active,email:body.email||null,phone:body.phone||null}});if(Array.isArray(body.serviceIds)){await prisma.staffService.deleteMany({where:{staffId:id}});for(const serviceId of body.serviceIds as string[]){await prisma.staffService.create({data:{staffId:id,serviceId}});}}return NextResponse.json({data:staff});}
 if(entity==="categories"){return NextResponse.json({data:await prisma.serviceCategory.update({where:{id},data:{name:body.name,active:body.active}})});}
 if(entity==="appointments"){
  const status=body.status;const allowed=["PENDING","CONFIRMED","IN_PROGRESS","COMPLETED","CANCELLED","NO_SHOW"] as const;
  const validStatus=allowed.find(value=>value===status) as AppointmentStatus|undefined;
  if(validStatus)return NextResponse.json({data:await prisma.appointment.update({where:{id},data:{status:validStatus,history:{create:{status:validStatus}}}})});
 }
 if(entity==="schedules")return NextResponse.json({data:await prisma.staffSchedule.update({where:{id},data:{startTime:body.startTime,endTime:body.endTime,active:body.active}})});
 if(entity==="breaks")return NextResponse.json({data:await prisma.staffBreak.update({where:{id},data:{startTime:body.startTime,endTime:body.endTime,weekday:body.weekday}})});
 if(entity==="leaves")return NextResponse.json({data:await prisma.staffLeave.update({where:{id},data:{startAt:body.startAt?new Date(body.startAt):undefined,endAt:body.endAt?new Date(body.endAt):undefined,reason:body.reason}})});
 if(entity==="business-hours")return NextResponse.json({data:await prisma.businessHours.update({where:{id},data:{isClosed:body.isClosed,openTime:body.openTime,closeTime:body.closeTime}})});
 if(entity==="fixed-slots")return NextResponse.json({data:await prisma.fixedSlot.update({where:{id},data:{dateKey:body.dateKey,time:body.time,active:body.active}})});
 if(entity==="settings"){const existing=await prisma.salonSettings.findFirst();if(!existing)return NextResponse.json({error:"Settings not found"},{status:404});return NextResponse.json({data:await prisma.salonSettings.update({where:{id:existing.id},data:{name:body.name,tagline:body.tagline,phone:body.phone,email:body.email||null,address:body.address,cancellationPolicy:body.cancellationPolicy,reschedulingPolicy:body.reschedulingPolicy,slotIntervalMin:Number(body.slotIntervalMin),bufferMinutes:Number(body.bufferMinutes),minimumNoticeMinutes:Number(body.minimumNoticeMinutes),maxAdvanceBookingDays:Number(body.maxAdvanceBookingDays),autoApproval:body.autoApproval}})});}
 return NextResponse.json({error:"Unknown entity"},{status:400});
}

export async function DELETE(request:NextRequest){
 if(!await authorized())return NextResponse.json({error:"Unauthorized"},{status:401});
 const entity=request.nextUrl.searchParams.get("entity");const id=request.nextUrl.searchParams.get("id");
 if(!entity||!id)return NextResponse.json({error:"Entity and ID required"},{status:400});
 if(entity==="schedules")await prisma.staffSchedule.delete({where:{id}});
 else if(entity==="breaks")await prisma.staffBreak.delete({where:{id}});
 else if(entity==="leaves")await prisma.staffLeave.delete({where:{id}});
 else if(entity==="services")await prisma.service.update({where:{id},data:{active:false}});
 else if(entity==="staff")await prisma.staff.update({where:{id},data:{active:false}});
 else if(entity==="categories")await prisma.serviceCategory.update({where:{id},data:{active:false}});
 else if(entity==="fixed-slots")await prisma.fixedSlot.update({where:{id},data:{active:false}});
 else if(entity==="special-closures")await prisma.specialClosure.delete({where:{id}});
 else return NextResponse.json({error:"Unknown entity"},{status:400});
 return NextResponse.json({data:{deleted:true}});
}
