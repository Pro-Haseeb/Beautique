import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { AppointmentStatus } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { chooseStaff, karachiMinutes, karachiWeekday, timeMinutes, availableSlots, overlaps } from "@/lib/scheduling";
import { resolveBookingCustomer } from "@/lib/customers";
import { normalizePkPhone } from "@/lib/phone";
import { randomBytes } from "crypto";

const settingsSchema=z.object({name:z.string().optional(),tagline:z.string().optional(),description:z.string().optional(),phone:z.string().optional(),whatsapp:z.string().optional(),email:z.string().email().optional().or(z.literal("")),address:z.string().optional(),instagram:z.string().optional(),facebook:z.string().optional(),youtube:z.string().optional(),cancellationPolicy:z.string().optional(),reschedulingPolicy:z.string().optional(),openTime:z.string().regex(/^\d{2}:\d{2}$/).optional(),closeTime:z.string().regex(/^\d{2}:\d{2}$/).optional(),weeklyHolidays:z.array(z.string()).optional(),specialClosureDates:z.array(z.string()).optional(),slotIntervalMin:z.coerce.number().int().positive().optional(),bufferMinutes:z.coerce.number().int().nonnegative().optional(),minimumNoticeMinutes:z.coerce.number().int().nonnegative().optional(),maxAdvanceBookingDays:z.coerce.number().int().positive().optional(),cancellationNoticeHours:z.coerce.number().int().nonnegative().optional(),autoApproval:z.coerce.boolean().optional(),vipCompletedVisits:z.coerce.number().int().positive().optional(),vipSpendPkr:z.coerce.number().int().nonnegative().optional(),inactiveDays:z.coerce.number().int().positive().optional()});

async function authorized(){return !!(await auth())?.user;}

export async function GET(request:NextRequest){
 if(!await authorized())return NextResponse.json({error:"Unauthorized"},{status:401});
 const entity=request.nextUrl.searchParams.get("entity");
 const search=request.nextUrl.searchParams.get("search")?.trim();
 if(entity==="appointments")return NextResponse.json({data:await prisma.appointment.findMany({take:100,orderBy:{startAt:"desc"},include:{customer:true,staff:true,services:true}})});
 if(entity==="services")return NextResponse.json({data:await prisma.service.findMany({where:search?{name:{contains:search,mode:"insensitive"}}:{},include:{category:true},orderBy:{name:"asc"}})});
 if(entity==="staff")return NextResponse.json({data:await prisma.staff.findMany({where:search?{name:{contains:search,mode:"insensitive"}}:{},include:{services:{include:{service:true}}},orderBy:{name:"asc"}})});
 if(entity==="customers"){const settings=await prisma.salonSettings.findFirst();const rows=await prisma.customer.findMany({where:search?{OR:[{name:{contains:search,mode:"insensitive"}},{phone:{contains:search}},{email:{contains:search,mode:"insensitive"}},{publicCode:{contains:search,mode:"insensitive"}}]}:{},include:{appointments:{select:{status:true,startAt:true,totalPrice:true}},notes:{orderBy:{createdAt:"desc"},take:5}},orderBy:{name:"asc"}});const now=Date.now();return NextResponse.json({data:rows.map(customer=>{const completed=customer.appointments.filter(item=>item.status==="COMPLETED");const spend=completed.reduce((sum,item)=>sum+item.totalPrice,0);const last=completed.map(item=>item.startAt).sort((a,b)=>b.getTime()-a.getTime())[0];const upcoming=customer.appointments.some(item=>["PENDING","CONFIRMED"].includes(item.status)&&item.startAt.getTime()>now);let segment="New";if(customer.archived)segment="Archived";else if(completed.length>=(settings?.vipCompletedVisits??5)||spend>=(settings?.vipSpendPkr??50000))segment="VIP";else if(customer.appointments.some(item=>item.status==="NO_SHOW"))segment="No-show history";else if(last&&!upcoming&&now-last.getTime()>(settings?.inactiveDays??180)*86400000)segment="Inactive";else if(completed.length)segment="Returning";return {...customer,segment,completedVisits:completed.length,recordedSpend:spend,lastVisit:last??null};})});}
 if(entity==="customer-notes"){const customerId=request.nextUrl.searchParams.get("customerId");if(!customerId)return NextResponse.json({error:"Customer is required"},{status:400});return NextResponse.json({data:await prisma.customerNote.findMany({where:{customerId},orderBy:{createdAt:"desc"}})});}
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
 if(entity==="categories"){const parsed=z.object({name:z.string().min(2),description:z.string().optional(),imageUrl:z.string().url().optional(),sortOrder:z.number().int().optional()}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid category"}, {status:400});return NextResponse.json({data:await prisma.serviceCategory.create({data:parsed.data})},{status:201});}
 if(entity==="services"){const parsed=z.object({categoryId:z.string(),name:z.string().min(2),description:z.string().optional(),imageUrl:z.string().url().optional(),price:z.number().positive(),durationMin:z.number().int().positive(),active:z.boolean().optional(),featured:z.boolean().optional()}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid service"}, {status:400});const d=parsed.data;return NextResponse.json({data:await prisma.service.create({data:{...d,price:Math.round(d.price)}})},{status:201});}
 if(entity==="appointments"){
  const parsed=z.object({name:z.string().trim().min(2),phone:z.string().trim().min(7),startAt:z.string(),serviceIds:z.array(z.string()).length(1),status:z.enum(["PENDING","CONFIRMED","IN_PROGRESS","COMPLETED","CANCELLED","NO_SHOW"]).optional()}).safeParse(body);
  if(!parsed.success)return NextResponse.json({error:"Invalid appointment"}, {status:400});
  const phone=normalizePkPhone(parsed.data.phone);if(!phone)return NextResponse.json({error:"Enter a valid Pakistani mobile number."},{status:400});
  const serviceIds=[...new Set(parsed.data.serviceIds)];
  const services=await prisma.service.findMany({where:{id:{in:serviceIds},active:true}});
  if(services.length!==serviceIds.length)return NextResponse.json({error:"One or more services are unavailable"},{status:400});
  const startValue=parsed.data.startAt.includes("Z")||parsed.data.startAt.includes("+")?parsed.data.startAt:`${parsed.data.startAt}+05:00`;
  const start=new Date(startValue);if(Number.isNaN(start.getTime()))return NextResponse.json({error:"Invalid start time"},{status:400});
  const duration=services.reduce((sum,service)=>sum+service.durationMin,0);
  const end=new Date(start.getTime()+duration*60000);
  const date=new Date(start.getTime()+5*3600000).toISOString().slice(0,10);
  if(!(await availableSlots(date,serviceIds)).some(slot=>slot.startAt===start.toISOString()))return NextResponse.json({error:"That time is unavailable. Please choose another slot."},{status:409});
  await prisma.salonLock.upsert({where:{key:"salon"},update:{},create:{key:"salon"}});
  try{
   const created=await prisma.$transaction(async tx=>{
    await tx.salonLock.update({where:{key:"salon"},data:{revision:{increment:1}}});
    const settings=await tx.salonSettings.findFirst();
    const conflicts=await tx.appointment.findMany({where:{status:{in:["PENDING","CONFIRMED","IN_PROGRESS"]}},select:{startAt:true,endAt:true}});
    if(conflicts.some(item=>overlaps(start,end,item.startAt,item.endAt,settings?.bufferMinutes??0)))throw new Error("SALON_CONFLICT");
    const customer=await resolveBookingCustomer(tx,{name:parsed.data.name,phone,email:null});
    const status=parsed.data.status??(settings?.autoApproval===false?"PENDING":"CONFIRMED");
    return tx.appointment.create({data:{reference:`BTQ-${randomBytes(5).toString("hex").toUpperCase()}`,customerId:customer.id,startAt:start,endAt:end,status,notes:"Created by administrator",totalDurationMin:duration,totalPrice:services.reduce((sum,service)=>sum+service.price,0),services:{create:services.map(service=>({serviceId:service.id,nameSnapshot:service.name,priceSnapshot:service.price,durationSnapshot:service.durationMin}))},history:{create:{status}}}});
   });
   return NextResponse.json({data:created},{status:201});
  }catch(error){if(error instanceof Error&&error.message==="SALON_CONFLICT")return NextResponse.json({error:"That time conflicts with another appointment."},{status:409});return NextResponse.json({error:"Appointment could not be created."},{status:409});}
 }
 if(entity==="staff"){const parsed=z.object({name:z.string().min(2),role:z.string().min(2),email:z.string().email().optional().or(z.literal("")),phone:z.string().optional(),serviceIds:z.array(z.string()).optional()}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid staff"}, {status:400});const {serviceIds,...staff}=parsed.data;const created=await prisma.staff.create({data:{...staff,email:staff.email||null, ...(serviceIds?.length?{services:{create:serviceIds.map(serviceId=>({serviceId}))}}:{})}});return NextResponse.json({data:created},{status:201});}
 if(entity==="settings"){const parsed=settingsSchema.safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid settings"}, {status:400});const existing=await prisma.salonSettings.findFirst();return NextResponse.json({data:existing?await prisma.salonSettings.update({where:{id:existing.id},data:parsed.data}):await prisma.salonSettings.create({data:{timezone:"Asia/Karachi",...parsed.data}})});}
 if(entity==="customers"){const parsed=z.object({name:z.string().min(2),phone:z.string().min(7),email:z.string().email().optional().or(z.literal("")),preferences:z.string().optional(),preferredTiming:z.string().optional(),tags:z.string().optional()}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid customer"},{status:400});const {normalizePkPhone}=await import("@/lib/phone");const phone=normalizePkPhone(parsed.data.phone);if(!phone)return NextResponse.json({error:"Enter a valid Pakistani mobile number."},{status:400});const {randomBytes}=await import("crypto");return NextResponse.json({data:await prisma.customer.create({data:{publicCode:`CUS-${randomBytes(4).toString("hex").toUpperCase()}`,name:parsed.data.name.trim(),phone,email:parsed.data.email||null,preferences:parsed.data.preferences,preferredTiming:parsed.data.preferredTiming,tags:parsed.data.tags?parsed.data.tags.split(",").map((tag:string)=>tag.trim()).filter(Boolean):[]}})},{status:201});}
 if(entity==="customer-notes"){const parsed=z.object({customerId:z.string(),body:z.string().min(2).max(2000)}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid note"},{status:400});const note=await prisma.customerNote.create({data:parsed.data});await prisma.auditLog.create({data:{actor:"admin",action:"note",entity:"customer",entityId:parsed.data.customerId}});return NextResponse.json({data:note},{status:201});}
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
 if(entity==="services"){return NextResponse.json({data:await prisma.service.update({where:{id},data:{categoryId:body.categoryId||undefined,name:body.name,description:body.description,imageUrl:body.imageUrl||undefined,price:body.price!==undefined?Number(body.price):undefined,durationMin:body.durationMin,active:body.active,featured:body.featured}})});}
 if(entity==="staff"){const staff=await prisma.staff.update({where:{id},data:{name:body.name,role:body.role,active:body.active,email:body.email||null,phone:body.phone||undefined}});if(Array.isArray(body.serviceIds)){await prisma.staffService.deleteMany({where:{staffId:id}});for(const serviceId of body.serviceIds as string[]){await prisma.staffService.create({data:{staffId:id,serviceId}});}}return NextResponse.json({data:staff});}
 if(entity==="categories"){return NextResponse.json({data:await prisma.serviceCategory.update({where:{id},data:{name:body.name,description:body.description,imageUrl:body.imageUrl||undefined,sortOrder:body.sortOrder!==undefined?Number(body.sortOrder):undefined,active:body.active}})});}
 if(entity==="customers"){
  if(body.action==="anonymize"){const updated=await prisma.customer.update({where:{id},data:{name:"Anonymised customer",email:null,phone:`+92300${id.slice(-7).padStart(7,"0")}`,preferences:null,preferredTiming:null,tags:[],archived:true}});await prisma.auditLog.create({data:{actor:"admin",action:"anonymize",entity:"customer",entityId:id}});return NextResponse.json({data:updated});}
  const {normalizePkPhone}=await import("@/lib/phone");
  const phone=body.phone?normalizePkPhone(String(body.phone)):undefined;
  if(body.phone&&!phone)return NextResponse.json({error:"Enter a valid Pakistani mobile number."},{status:400});
  return NextResponse.json({data:await prisma.customer.update({where:{id},data:{name:body.name,email:body.email||null,...(phone ? {phone} : {}),preferences:body.preferences,preferredTiming:body.preferredTiming,tags:typeof body.tags==="string"?body.tags.split(",").map((tag:string)=>tag.trim()).filter(Boolean):undefined,archived:body.archived}})});
 }
 if(entity==="appointments"){
  const status=body.status;const allowed=["PENDING","CONFIRMED","IN_PROGRESS","COMPLETED","CANCELLED","NO_SHOW"] as const;
  const validStatus=allowed.find(value=>value===status) as AppointmentStatus|undefined;
  const current=await prisma.appointment.findUnique({where:{id},include:{services:true}});
  if(!current)return NextResponse.json({error:"Appointment not found"},{status:404});
  let staffId=current.staffId;
  if(body.staffId && body.staffId!==current.staffId && !["CANCELLED","COMPLETED","NO_SHOW"].includes(validStatus??current.status)){
   const serviceIds=[...new Set(current.services.map(service=>service.serviceId))];
   const links=await prisma.staffService.count({where:{staffId:body.staffId,serviceId:{in:serviceIds}}});
   if(links!==serviceIds.length)return NextResponse.json({error:"That staff member is not qualified for every booked service."},{status:409});
   const settings=await prisma.salonSettings.findFirst();
   await prisma.staffLock.upsert({where:{staffId:body.staffId},update:{},create:{staffId:body.staffId}});
   const assigned=await prisma.$transaction(async tx=>{await tx.staffLock.update({where:{staffId:body.staffId},data:{revision:{increment:1}}});return chooseStaff(tx,[body.staffId],current.startAt,current.endAt,settings?.bufferMinutes??0,current.id);});
   if(!assigned)return NextResponse.json({error:"That staff member is not available for this appointment."},{status:409});
   staffId=assigned;
  }
  if(validStatus||staffId!==current.staffId)return NextResponse.json({data:await prisma.appointment.update({where:{id},data:{status:validStatus,staffId,history:validStatus?{create:{status:validStatus}}:undefined}})});
 }
 if(entity==="schedules"){const updated=await prisma.staffSchedule.update({where:{id},data:{startTime:body.startTime,endTime:body.endTime,active:body.active}});const future=await prisma.appointment.findMany({where:{staffId:updated.staffId,status:{in:["PENDING","CONFIRMED","IN_PROGRESS"]},startAt:{gte:new Date()}},select:{reference:true,startAt:true,endAt:true}});const warnings=future.filter(item=>karachiWeekday(item.startAt)===updated.weekday&&(karachiMinutes(item.startAt)<timeMinutes(updated.startTime)||karachiMinutes(item.endAt)>timeMinutes(updated.endTime))).map(item=>item.reference);return NextResponse.json({data:updated,warnings});}
 if(entity==="breaks")return NextResponse.json({data:await prisma.staffBreak.update({where:{id},data:{startTime:body.startTime,endTime:body.endTime,weekday:body.weekday}})});
 if(entity==="leaves")return NextResponse.json({data:await prisma.staffLeave.update({where:{id},data:{startAt:body.startAt?new Date(body.startAt):undefined,endAt:body.endAt?new Date(body.endAt):undefined,reason:body.reason}})});
 if(entity==="business-hours")return NextResponse.json({data:await prisma.businessHours.update({where:{id},data:{isClosed:body.isClosed,openTime:body.openTime,closeTime:body.closeTime}})});
 if(entity==="fixed-slots")return NextResponse.json({data:await prisma.fixedSlot.update({where:{id},data:{dateKey:body.dateKey,time:body.time,active:body.active}})});
 if(entity==="settings"){const parsed=settingsSchema.safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid settings"},{status:400});const existing=await prisma.salonSettings.findFirst();if(!existing)return NextResponse.json({error:"Settings not found"},{status:404});return NextResponse.json({data:await prisma.salonSettings.update({where:{id:existing.id},data:{...parsed.data,email:parsed.data.email||null}})}); }
 return NextResponse.json({error:"Unknown entity"},{status:400});
}

export async function DELETE(request:NextRequest){
 if(!await authorized())return NextResponse.json({error:"Unauthorized"},{status:401});
 const entity=request.nextUrl.searchParams.get("entity");const id=request.nextUrl.searchParams.get("id");
 if(!entity||!id)return NextResponse.json({error:"Entity and ID required"},{status:400});
 if(request.nextUrl.searchParams.get("action")==="delete"&&entity==="services"){
  const historicalBookings=await prisma.appointmentService.count({where:{serviceId:id}});
  if(historicalBookings>0)return NextResponse.json({error:"This service has appointment history and cannot be deleted. Deactivate it instead."},{status:409});
  await prisma.staffService.deleteMany({where:{serviceId:id}});
  await prisma.service.delete({where:{id}});
  return NextResponse.json({data:{deleted:true}});
 }
 if(entity==="schedules")await prisma.staffSchedule.delete({where:{id}});
 else if(entity==="breaks")await prisma.staffBreak.delete({where:{id}});
 else if(entity==="leaves")await prisma.staffLeave.delete({where:{id}});
 else if(entity==="services")await prisma.service.update({where:{id},data:{active:false}});
 else if(entity==="staff")await prisma.staff.update({where:{id},data:{active:false}});
 else if(entity==="categories")await prisma.serviceCategory.update({where:{id},data:{active:false}});
 else if(entity==="customers")await prisma.customer.update({where:{id},data:{archived:true}});
 else if(entity==="fixed-slots")await prisma.fixedSlot.update({where:{id},data:{active:false}});
 else if(entity==="special-closures")await prisma.specialClosure.delete({where:{id}});
 else return NextResponse.json({error:"Unknown entity"},{status:400});
 return NextResponse.json({data:{deleted:true}});
}
