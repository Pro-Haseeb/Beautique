import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { AppointmentStatus } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { availableSlots, chooseStaff, defaultSalonWorkingDays, ensureSalonLock, fitsSalonSchedule, isDatabaseConflict, karachiMinutes, karachiWeekday, localDate, overlaps, reserveSalonPeriod, salonWeekdays, timeMinutes, validDateKey } from "@/lib/scheduling";
import { resolveBookingCustomer } from "@/lib/customers";
import { normalizePkPhone } from "@/lib/phone";
import { serviceCategoryValues } from "@/lib/service-categories";
import { randomBytes } from "crypto";

const timeSchema=z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const closureDateSchema=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(validDateKey);
const bookingSettingsSchema=z.object({
 openTime:timeSchema,
 closeTime:timeSchema,
 workingDays:z.array(z.enum(salonWeekdays)).min(1),
 specialClosureDates:z.array(closureDateSchema).max(366),
 slotIntervalMin:z.union([z.literal(15),z.literal(30),z.literal(60)]),
 bufferMinutes:z.number().int().min(0).max(180),
}).refine(value=>timeMinutes(value.closeTime)>timeMinutes(value.openTime),{message:"Closing time must be after opening time",path:["closeTime"]});
const settingsSchema=z.object({
 name:z.string().optional(),tagline:z.string().optional(),description:z.string().optional(),
 phone:z.string().optional(),whatsapp:z.string().optional(),email:z.string().email().optional().or(z.literal("")),
 address:z.string().optional(),city:z.string().optional(),
 logoUrl:z.string().url().optional().or(z.literal("")),coverImageUrl:z.string().url().optional().or(z.literal("")),
 instagram:z.string().optional(),facebook:z.string().optional(),youtube:z.string().optional(),
 cancellationPolicy:z.string().optional(),reschedulingPolicy:z.string().optional(),
 cancellationNoticeHours:z.coerce.number().int().nonnegative().optional(),
 autoApproval:z.coerce.boolean().optional(),vipCompletedVisits:z.coerce.number().int().positive().optional(),
 vipSpendPkr:z.coerce.number().int().nonnegative().optional(),inactiveDays:z.coerce.number().int().positive().optional(),
});

async function authorized() {
  const session = await auth();
  if (!session?.user) return null;
  if (session.user.role === "SYSTEM_ADMIN") return session.user;
  if (session.user.role === "SALON_ADMIN" && session.user.salonId) return session.user;
  return null;
}

function tenantId(user: NonNullable<Awaited<ReturnType<typeof authorized>>>) {
  if (user.role === "SYSTEM_ADMIN") return null;
  return user.salonId;
}

export async function GET(request:NextRequest){
 const sessionUser=await authorized();
 if(!sessionUser)return NextResponse.json({error:"Unauthorized"},{status:401});
 const salonId=tenantId(sessionUser);
 if(!salonId)return NextResponse.json({error:"System administrators cannot manage salon tenant resources"},{status:403});
 const entity=request.nextUrl.searchParams.get("entity");
 const search=request.nextUrl.searchParams.get("search")?.trim();
 if(entity==="appointments")return NextResponse.json({data:await prisma.appointment.findMany({where:{salonId},take:100,orderBy:{startAt:"desc"},include:{customer:true,staff:true,services:true}})});
 if(entity==="booking-settings"){
  const settings=await prisma.salonSettings.findFirst({where:{salonId}});
  return NextResponse.json({data:{
   openTime:settings?.openTime??"11:00",
   closeTime:settings?.closeTime??"23:00",
   workingDays:settings?.workingDays.length?settings.workingDays:[...defaultSalonWorkingDays],
   specialClosureDates:settings?.specialClosureDates??[],
   slotIntervalMin:settings?.slotIntervalMin??15,
   bufferMinutes:settings?.bufferMinutes??0,
   timezone:settings?.timezone??"Asia/Karachi",
  }});
 }
 if(entity==="booking-schedule"){
  const date=request.nextUrl.searchParams.get("date");
  if(!date||!validDateKey(date))return NextResponse.json({error:"A valid date is required"},{status:400});
  const serviceId=request.nextUrl.searchParams.get("serviceId");
  const services=await prisma.service.findMany({where:{salonId,active:true},select:{id:true,name:true,durationMin:true},orderBy:{name:"asc"}});
  if(serviceId&&!services.some(service=>service.id===serviceId))return NextResponse.json({error:"Service not found for this salon"},{status:404});
  const start=localDate(date,"00:00");const end=localDate(date,"23:59");
  const [settings,appointments,slots]=await Promise.all([
   prisma.salonSettings.findFirst({where:{salonId}}),
   prisma.appointment.findMany({where:{salonId,startAt:{gte:start,lt:new Date(end.getTime()+60000)}},include:{customer:{select:{name:true,phone:true}},services:true},orderBy:{startAt:"asc"}}),
   serviceId?availableSlots(date,[serviceId],undefined,salonId):Promise.resolve([]),
  ]);
  return NextResponse.json({data:{
   date,
   openTime:settings?.openTime??"11:00",
   closeTime:settings?.closeTime??"23:00",
   timezone:settings?.timezone??"Asia/Karachi",
   serviceId,
   services,
   appointments,
   availableSlots:slots.map(slot=>slot.startAt),
  }});
 }
 if(entity==="services")return NextResponse.json({data:await prisma.service.findMany({where:{salonId, ...(search?{name:{contains:search,mode:"insensitive"}}:{})},include:{category:true,subcategory:true,variations:true},orderBy:{name:"asc"}})});
 if(entity==="staff")return NextResponse.json({data:await prisma.staff.findMany({where:{salonId, ...(search?{name:{contains:search,mode:"insensitive"}}:{})},include:{services:{include:{service:true}}},orderBy:{name:"asc"}})});
 if(entity==="customers"){const settings=await prisma.salonSettings.findFirst({where:{salonId}});const rows=await prisma.customer.findMany({where:{salonId, ...(search?{OR:[{name:{contains:search,mode:"insensitive"}},{phone:{contains:search}},{email:{contains:search,mode:"insensitive"}},{publicCode:{contains:search,mode:"insensitive"}}]}:{})},include:{appointments:{where:{salonId},select:{status:true,startAt:true,totalPrice:true}},notes:{orderBy:{createdAt:"desc"},take:5}},orderBy:{name:"asc"}});const now=Date.now();return NextResponse.json({data:rows.map(customer=>{const completed=customer.appointments.filter(item=>item.status==="COMPLETED");const spend=completed.reduce((sum,item)=>sum+item.totalPrice,0);const last=completed.map(item=>item.startAt).sort((a,b)=>b.getTime()-a.getTime())[0];const upcoming=customer.appointments.some(item=>["PENDING","CONFIRMED"].includes(item.status)&&item.startAt.getTime()>now);let segment="New";if(customer.archived)segment="Archived";else if(completed.length>=(settings?.vipCompletedVisits??5)||spend>=(settings?.vipSpendPkr??50000))segment="VIP";else if(customer.appointments.some(item=>item.status==="NO_SHOW"))segment="No-show history";else if(last&&!upcoming&&now-last.getTime()>(settings?.inactiveDays??180)*86400000)segment="Inactive";else if(completed.length)segment="Returning";return {...customer,segment,completedVisits:completed.length,recordedSpend:spend,lastVisit:last??null};})});}
 if(entity==="customer-notes"){const customerId=request.nextUrl.searchParams.get("customerId");if(!customerId)return NextResponse.json({error:"Customer is required"},{status:400});return NextResponse.json({data:await prisma.customerNote.findMany({where:{customerId},orderBy:{createdAt:"desc"}})});}
 if(entity==="categories")return NextResponse.json({data:await prisma.serviceCategory.findMany({where:{salonId},orderBy:{name:"asc"}})});
 if(entity==="subcategories")return NextResponse.json({data:await prisma.subcategory.findMany({where:{salonId},include:{category:true},orderBy:{name:"asc"}})});
 if(entity==="settings"){const settings=await prisma.salonSettings.findFirst({where:{salonId}});const salon=await prisma.salon.findUnique({where:{id:salonId}});return NextResponse.json({data:{...settings,name:salon?.name??settings?.name,description:salon?.description??settings?.description,phone:salon?.phone??settings?.phone,email:salon?.email??settings?.email,address:salon?.address??settings?.address,city:salon?.city,logoUrl:salon?.logoUrl,coverImageUrl:salon?.coverImageUrl}});}
 if(entity==="schedules")return NextResponse.json({data:await prisma.staffSchedule.findMany({include:{staff:true},orderBy:[{staffId:"asc"},{weekday:"asc"}]})});
 if(entity==="breaks")return NextResponse.json({data:await prisma.staffBreak.findMany({include:{staff:true},orderBy:[{staffId:"asc"},{weekday:"asc"}]})});
 if(entity==="leaves")return NextResponse.json({data:await prisma.staffLeave.findMany({include:{staff:true},orderBy:{startAt:"desc"}})});
 if(entity==="business-hours"){
  const settings=await prisma.salonSettings.findFirst({where:{salonId}});
  const workingDays=settings?.workingDays.length?settings.workingDays:defaultSalonWorkingDays;
  return NextResponse.json({data:salonWeekdays.map(weekday=>({weekday,isClosed:!workingDays.includes(weekday),openTime:settings?.openTime??"11:00",closeTime:settings?.closeTime??"23:00"}))});
 }
 if(entity==="fixed-slots")return NextResponse.json({data:await prisma.fixedSlot.findMany({orderBy:[{dateKey:"asc"},{time:"asc"}]})});
 if(entity==="special-closures")return NextResponse.json({data:(await prisma.salonSettings.findFirst({where:{salonId}}))?.specialClosureDates??[]});
 return NextResponse.json({error:"Unknown entity"},{status:400});
}

export async function POST(request:NextRequest){
 const sessionUser=await authorized();
 if(!sessionUser)return NextResponse.json({error:"Unauthorized"},{status:401});
 const salonId=tenantId(sessionUser);
 if(!salonId)return NextResponse.json({error:"Forbidden"},{status:403});
 const body=await request.json();const entity=request.nextUrl.searchParams.get("entity");
 if(entity==="categories"){const parsed=z.object({name:z.string().min(2),description:z.string().optional(),imageUrl:z.string().url().optional(),sortOrder:z.number().int().optional()}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid category"}, {status:400});return NextResponse.json({data:await prisma.serviceCategory.create({data:{...parsed.data,salonId}})},{status:201});}
 if(entity==="subcategories"){const parsed=z.object({categoryId:z.string(),name:z.string().trim().min(2).max(100),description:z.string().optional(),active:z.boolean().optional()}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid subcategory"},{status:400});const category=await prisma.serviceCategory.findFirst({where:{id:parsed.data.categoryId,salonId}});if(!category)return NextResponse.json({error:"Category not found for this salon"},{status:404});return NextResponse.json({data:await prisma.subcategory.create({data:{...parsed.data,salonId}})},{status:201});}
 if(entity==="service-variations"){const parsed=z.object({serviceId:z.string(),name:z.string().trim().min(2),description:z.string().optional(),price:z.number().int().positive().optional(),durationMin:z.number().int().positive().optional(),active:z.boolean().optional()}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid variation"},{status:400});const service=await prisma.service.findFirst({where:{id:parsed.data.serviceId,salonId}});if(!service)return NextResponse.json({error:"Service not found for this salon"},{status:404});const data=await prisma.serviceVariation.upsert({where:{serviceId_name:{serviceId:parsed.data.serviceId,name:parsed.data.name}},create:{...parsed.data,salonId},update:{description:parsed.data.description,price:parsed.data.price,durationMin:parsed.data.durationMin,active:parsed.data.active!==false}});return NextResponse.json({data},{status:200});}
 if(entity==="services"){
  const parsed=z.object({
   serviceCategory:z.enum(serviceCategoryValues),
   name:z.string().trim().min(2).max(120),
   gender:z.enum(["MALE","FEMALE","UNISEX"]),
   includedDetails:z.array(z.string().trim().min(1).max(200)).max(30).optional(),
   description:z.string().trim().max(3000).optional(),
   shortDescription:z.string().trim().max(500).optional(),
   imageUrl:z.string().url().optional().or(z.literal("")),
   maleImageUrl:z.string().url().optional().or(z.literal("")),
   price:z.number().positive().max(1000000),
   durationMin:z.number().int().positive().max(1440),
   active:z.boolean().optional(),
   isDemo:z.boolean().optional(),
  }).safeParse(body);
  if(!parsed.success)return NextResponse.json({error:"Invalid service",details:parsed.error.flatten()}, {status:400});
  const d=parsed.data;
  const tags=[...new Set((d.includedDetails??[]).map(tag=>tag.trim()).filter(Boolean))];
  return NextResponse.json({data:await prisma.service.create({data:{
   salonId,name:d.name,gender:d.gender,serviceCategory:d.serviceCategory,includedDetails:tags,
   shortDescription:d.shortDescription||null,description:d.description||null,
   imageUrl:d.imageUrl||null,maleImageUrl:d.maleImageUrl||null,price:Math.round(d.price),durationMin:d.durationMin,
   active:d.active!==false,
   isDemo:d.isDemo===true,
  }})},{status:201});
 }
 if(entity==="appointments"){
  const parsed=z.object({name:z.string().trim().min(2),phone:z.string().trim().min(7),startAt:z.string(),serviceIds:z.array(z.string()).min(1).max(10),status:z.enum(["PENDING","CONFIRMED"]).optional()}).safeParse(body);
  if(!parsed.success)return NextResponse.json({error:"Invalid appointment"}, {status:400});
  const phone=normalizePkPhone(parsed.data.phone);if(!phone)return NextResponse.json({error:"Enter a valid Pakistani mobile number."},{status:400});
  const serviceIds=[...new Set(parsed.data.serviceIds)];
  const services=await prisma.service.findMany({where:{id:{in:serviceIds},salonId,active:true}});
  if(services.length!==serviceIds.length)return NextResponse.json({error:"One or more services are unavailable"},{status:400});
  const startValue=parsed.data.startAt.includes("Z")||parsed.data.startAt.includes("+")?parsed.data.startAt:`${parsed.data.startAt}+05:00`;
  const start=new Date(startValue);if(Number.isNaN(start.getTime()))return NextResponse.json({error:"Invalid start time"},{status:400});
  const duration=services.reduce((sum,service)=>sum+service.durationMin,0);
  const end=new Date(start.getTime()+duration*60000);
  const date=new Date(start.getTime()+5*3600000).toISOString().slice(0,10);
  if(!(await availableSlots(date,serviceIds,undefined,salonId)).some(slot=>slot.startAt===start.toISOString()))return NextResponse.json({error:"That time is unavailable. Please choose another slot."},{status:409});
  await ensureSalonLock(salonId);
  try{
   const created=await prisma.$transaction(async tx=>{
    const settings=await reserveSalonPeriod(tx,salonId,date,start,duration);
    const customer=await resolveBookingCustomer(tx,{name:parsed.data.name,phone,email:null,salonId});
    const status=parsed.data.status??(settings?.autoApproval===false?"PENDING":"CONFIRMED");
    return tx.appointment.create({data:{salonId,reference:`BTQ-${randomBytes(5).toString("hex").toUpperCase()}`,customerId:customer.id,startAt:start,endAt:end,status,notes:"Created by administrator",totalDurationMin:duration,totalPrice:services.reduce((sum,service)=>sum+service.price,0),services:{create:services.map(service=>({serviceId:service.id,nameSnapshot:service.name,priceSnapshot:service.price,durationSnapshot:service.durationMin}))},history:{create:{status}}}});
   });
   return NextResponse.json({data:created},{status:201});
  }catch(error){if(error instanceof Error&&error.message==="SALON_CONFLICT")return NextResponse.json({error:"That time conflicts with another appointment."},{status:409});if(error instanceof Error&&error.message==="SLOT_UNAVAILABLE")return NextResponse.json({error:"That time is outside this salon's current booking schedule."},{status:409});if(isDatabaseConflict(error))return NextResponse.json({error:"That time was just reserved. Please refresh the schedule."},{status:409});console.error("Admin appointment creation failed",error instanceof Error?error.name:"UnknownError");return NextResponse.json({error:"Appointment could not be created."},{status:500});}
 }
 if(entity==="staff"){const parsed=z.object({name:z.string().min(2),role:z.string().min(2),email:z.string().email().optional().or(z.literal("")),phone:z.string().optional(),serviceIds:z.array(z.string()).optional()}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid staff"}, {status:400});const {serviceIds,...staff}=parsed.data;const created=await prisma.staff.create({data:{...staff,email:staff.email||null, ...(serviceIds?.length?{services:{create:serviceIds.map(serviceId=>({serviceId}))}}:{})}});return NextResponse.json({data:created},{status:201});}
 if(entity==="settings"){const parsed=settingsSchema.safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid settings"}, {status:400});const {logoUrl,coverImageUrl,city,...settingValues}=parsed.data;const existing=await prisma.salonSettings.findFirst({where:{salonId}});await prisma.salon.update({where:{id:salonId},data:{name:settingValues.name?.trim()||undefined,description:settingValues.description?.trim()||undefined,phone:settingValues.phone?.trim()||undefined,email:settingValues.email?.trim()||undefined,address:settingValues.address?.trim()||undefined,city:city?.trim()||undefined,logoUrl:logoUrl||undefined,coverImageUrl:coverImageUrl||undefined}});if(settingValues.email){await prisma.salonAdmin.updateMany({where:{salonId},data:{email:settingValues.email}});await prisma.user.updateMany({where:{salonId,role:"SALON_ADMIN"},data:{email:settingValues.email}});}const data=existing?await prisma.salonSettings.update({where:{id:existing.id},data:{...settingValues,email:settingValues.email||null}}):await prisma.salonSettings.create({data:{salonId,timezone:"Asia/Karachi",...settingValues,email:settingValues.email||null}});return NextResponse.json({data});}
 if(entity==="customers"){const parsed=z.object({name:z.string().min(2),phone:z.string().min(7),email:z.string().email().optional().or(z.literal("")),preferences:z.string().optional(),preferredTiming:z.string().optional(),tags:z.string().optional()}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid customer"},{status:400});const phone=normalizePkPhone(parsed.data.phone);if(!phone)return NextResponse.json({error:"Enter a valid Pakistani mobile number."},{status:400});return NextResponse.json({data:await prisma.customer.create({data:{salonId,publicCode:`CUS-${randomBytes(4).toString("hex").toUpperCase()}`,name:parsed.data.name.trim(),phone,email:parsed.data.email||null,preferences:parsed.data.preferences,preferredTiming:parsed.data.preferredTiming,tags:parsed.data.tags?parsed.data.tags.split(",").map((tag:string)=>tag.trim()).filter(Boolean):[]}})},{status:201});}
 if(entity==="customer-notes"){const parsed=z.object({customerId:z.string(),body:z.string().min(2).max(2000)}).safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid note"},{status:400});const note=await prisma.customerNote.create({data:parsed.data});await prisma.auditLog.create({data:{actor:"admin",action:"note",entity:"customer",entityId:parsed.data.customerId}});return NextResponse.json({data:note},{status:201});}
 if(entity==="schedules"){const p=z.object({staffId:z.string(),weekday:z.enum(["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"]),startTime:z.string(),endTime:z.string(),active:z.boolean().optional()}).safeParse(body);if(!p.success)return NextResponse.json({error:"Invalid schedule"},{status:400});return NextResponse.json({data:await prisma.staffSchedule.create({data:p.data})},{status:201});}
 if(entity==="breaks"){const p=z.object({staffId:z.string(),weekday:z.enum(["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"]),startTime:z.string(),endTime:z.string()}).safeParse(body);if(!p.success)return NextResponse.json({error:"Invalid break"},{status:400});return NextResponse.json({data:await prisma.staffBreak.create({data:p.data})},{status:201});}
 if(entity==="leaves"){const p=z.object({staffId:z.string(),startAt:z.string().datetime(),endAt:z.string().datetime(),reason:z.string().optional()}).safeParse(body);if(!p.success)return NextResponse.json({error:"Invalid leave"},{status:400});return NextResponse.json({data:await prisma.staffLeave.create({data:{staffId:p.data.staffId,startAt:new Date(p.data.startAt),endAt:new Date(p.data.endAt),reason:p.data.reason}})},{status:201});}
 if(entity==="business-hours"||entity==="special-closures")return NextResponse.json({error:"Update salon hours and closure dates in Booking Settings."},{status:400});
 if(entity==="fixed-slots"){const p=z.object({dateKey:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),time:z.string().regex(/^\d{2}:\d{2}$/),active:z.boolean().optional()}).safeParse(body);if(!p.success)return NextResponse.json({error:"Invalid fixed slot"},{status:400});const slot=await prisma.fixedSlot.upsert({where:{dateKey_time:{dateKey:p.data.dateKey,time:p.data.time}},update:{active:p.data.active??true},create:{dateKey:p.data.dateKey,time:p.data.time,active:p.data.active??true}});return NextResponse.json({data:slot},{status:201});}
 if(entity==="special-closures"){const p=z.object({dateKey:z.string().regex(/^\d{4}-\d{2}-\d{2}$/),reason:z.string().optional()}).safeParse(body);if(!p.success)return NextResponse.json({error:"Invalid closure"},{status:400});return NextResponse.json({data:await prisma.specialClosure.upsert({where:{dateKey:p.data.dateKey},update:{reason:p.data.reason},create:p.data})},{status:201});}
 return NextResponse.json({error:"Unknown entity"},{status:400});
}

export async function PATCH(request:NextRequest){
 const sessionUser=await authorized();
 if(!sessionUser)return NextResponse.json({error:"Unauthorized"},{status:401});
 const salonId=tenantId(sessionUser);
 if(!salonId)return NextResponse.json({error:"Forbidden"},{status:403});
 const body=await request.json();const entity=request.nextUrl.searchParams.get("entity");const id=body.id;
 if(!id&&entity!=="settings"&&entity!=="booking-settings")return NextResponse.json({error:"ID required"}, {status:400});
 if(entity==="booking-settings"){
  const parsed=bookingSettingsSchema.safeParse(body);
  if(!parsed.success)return NextResponse.json({error:"Invalid booking settings",details:parsed.error.flatten()},{status:400});
  const values=parsed.data;
  const weeklyHolidays=salonWeekdays.filter(day=>!values.workingDays.includes(day));
  await ensureSalonLock(salonId);
  const settings=await prisma.$transaction(async tx=>{
   await tx.salonLock.update({where:{key:`salon:${salonId}`},data:{revision:{increment:1}}});
   return tx.salonSettings.upsert({
    where:{salonId},
    update:{...values,weeklyHolidays,timezone:"Asia/Karachi"},
    create:{salonId,...values,weeklyHolidays,timezone:"Asia/Karachi"},
   });
  });
  const upcoming=await prisma.appointment.findMany({
   where:{salonId,status:{in:["PENDING","CONFIRMED","IN_PROGRESS"]},startAt:{gte:new Date()}},
   select:{id:true,reference:true,startAt:true,totalDurationMin:true},
   orderBy:{startAt:"asc"},
  });
  const affected=new Set(upcoming.filter(appointment=>{
   const date=new Date(appointment.startAt.getTime()+5*3600000).toISOString().slice(0,10);
   return !fitsSalonSchedule(date,appointment.startAt,appointment.totalDurationMin,settings);
  }).map(appointment=>appointment.id));
  for(let i=0;i<upcoming.length;i++){
   const first=upcoming[i];
   const firstEnd=new Date(first.startAt.getTime()+first.totalDurationMin*60000);
   for(let j=i+1;j<upcoming.length;j++){
    const second=upcoming[j];
    if(second.startAt.getTime()>=firstEnd.getTime()+settings.bufferMinutes*60000)break;
    const secondEnd=new Date(second.startAt.getTime()+second.totalDurationMin*60000);
    if(overlaps(first.startAt,firstEnd,second.startAt,secondEnd,settings.bufferMinutes)) {
     affected.add(first.id);
     affected.add(second.id);
    }
   }
  }
  const warnings=upcoming.filter(appointment=>affected.has(appointment.id)).map(appointment=>({reference:appointment.reference,startAt:appointment.startAt}));
  return NextResponse.json({data:settings,warnings});
 }
 if(entity==="services"){
  if(request.nextUrl.searchParams.get("action")==="status"){
   const parsed=z.object({active:z.boolean()}).safeParse(body);
   if(!parsed.success)return NextResponse.json({error:"Invalid service status"},{status:400});
   const existing=await prisma.service.findFirst({where:{id,salonId}});
   if(!existing)return NextResponse.json({error:"Service not found for this salon"},{status:404});
   return NextResponse.json({data:await prisma.service.update({where:{id},data:{active:parsed.data.active}})});
  }
  const existing=await prisma.service.findFirst({where:{id,salonId}});
  if(!existing)return NextResponse.json({error:"Service not found for this salon"},{status:404});
  const parsed=z.object({
   serviceCategory:z.enum(serviceCategoryValues),
   name:z.string().trim().min(2).max(120).optional(),
   gender:z.enum(["MALE","FEMALE","UNISEX"]),
   includedDetails:z.array(z.string().trim().min(1).max(200)).max(30).optional(),
   description:z.string().trim().max(3000).optional(),
   shortDescription:z.string().trim().max(500).optional(),
   imageUrl:z.string().url().optional().or(z.literal("")),
   maleImageUrl:z.string().url().optional().or(z.literal("")),
   price:z.number().positive().max(1000000).optional(),
   durationMin:z.number().int().positive().max(1440).optional(),
   active:z.boolean().optional(),
   isDemo:z.boolean().optional(),
  }).safeParse(body);
  if(!parsed.success)return NextResponse.json({error:"Invalid service",details:parsed.error.flatten()},{status:400});
  const d=parsed.data;
  const tags=d.includedDetails?[...new Set(d.includedDetails.map(tag=>tag.trim()).filter(Boolean))]:undefined;
  const data={
   name:d.name||existing.name,
   gender:d.gender,
   serviceCategory:d.serviceCategory,
   includedDetails:tags,
   shortDescription:d.shortDescription,
   description:d.description,
   imageUrl:d.imageUrl ? d.imageUrl : null,
   maleImageUrl:d.maleImageUrl !== undefined ? (d.maleImageUrl || null) : existing.maleImageUrl,
   price:d.price!==undefined?Math.round(d.price):existing.price,
   durationMin:d.durationMin!==undefined?d.durationMin:existing.durationMin,
   active:d.active!==undefined?d.active:existing.active,
   isDemo:d.isDemo!==undefined?d.isDemo:existing.isDemo,
  };
  return NextResponse.json({data:await prisma.service.update({where:{id},data})});
 }
 if(entity==="subcategories"){
  const existing=await prisma.subcategory.findFirst({where:{id,salonId}});
  if(!existing)return NextResponse.json({error:"Subcategory not found for this salon"},{status:404});
  if(body.categoryId){const category=await prisma.serviceCategory.findFirst({where:{id:body.categoryId,salonId}});if(!category)return NextResponse.json({error:"Category not found for this salon"},{status:404});}
  return NextResponse.json({data:await prisma.subcategory.update({where:{id},data:{categoryId:body.categoryId||existing.categoryId,name:body.name||existing.name,description:body.description,active:typeof body.active==="boolean"?body.active:existing.active}})});
 }
 if(entity==="service-variations"){
  const existing=await prisma.serviceVariation.findFirst({where:{id,salonId}});
  if(!existing)return NextResponse.json({error:"Variation not found for this salon"},{status:404});
  return NextResponse.json({data:await prisma.serviceVariation.update({where:{id},data:{name:body.name||existing.name,description:body.description,price:body.price!==undefined?Number(body.price):existing.price,durationMin:body.durationMin!==undefined?Number(body.durationMin):existing.durationMin,active:typeof body.active==="boolean"?body.active:existing.active}})});
 }
 if(entity==="staff"){const staff=await prisma.staff.update({where:{id},data:{name:body.name,role:body.role,active:body.active,email:body.email||null,phone:body.phone||undefined}});if(Array.isArray(body.serviceIds)){await prisma.staffService.deleteMany({where:{staffId:id}});for(const serviceId of body.serviceIds as string[]){await prisma.staffService.create({data:{staffId:id,serviceId}});}}return NextResponse.json({data:staff});}
 if(entity==="categories"){const existing=await prisma.serviceCategory.findFirst({where:{id,salonId}});if(!existing)return NextResponse.json({error:"Category not found for this salon"},{status:404});return NextResponse.json({data:await prisma.serviceCategory.update({where:{id},data:{name:body.name||existing.name,description:body.description,imageUrl:body.imageUrl||undefined,sortOrder:body.sortOrder!==undefined?Number(body.sortOrder):undefined,active:typeof body.active==="boolean"?body.active:existing.active}})});}
 if(entity==="customers"){
  const existing=await prisma.customer.findFirst({where:{id,salonId}});
  if(!existing)return NextResponse.json({error:"Customer not found for this salon"},{status:404});
  if(body.action==="anonymize"){const updated=await prisma.customer.update({where:{id},data:{name:"Anonymised customer",email:null,phone:`+92300${id.slice(-7).padStart(7,"0")}`,preferences:null,preferredTiming:null,tags:[],archived:true}});await prisma.auditLog.create({data:{actor:"admin",action:"anonymize",entity:"customer",entityId:id}});return NextResponse.json({data:updated});}
  const {normalizePkPhone}=await import("@/lib/phone");
  const phone=body.phone?normalizePkPhone(String(body.phone)):undefined;
  if(body.phone&&!phone)return NextResponse.json({error:"Enter a valid Pakistani mobile number."},{status:400});
  return NextResponse.json({data:await prisma.customer.update({where:{id},data:{name:body.name,email:body.email||null,...(phone ? {phone} : {}),preferences:body.preferences,preferredTiming:body.preferredTiming,tags:typeof body.tags==="string"?body.tags.split(",").map((tag:string)=>tag.trim()).filter(Boolean):undefined,archived:body.archived}})});
 }
 if(entity==="appointments"){
  const status=body.status;const allowed=["PENDING","CONFIRMED","IN_PROGRESS","COMPLETED","CANCELLED","NO_SHOW"] as const;
  const validStatus=allowed.find(value=>value===status) as AppointmentStatus|undefined;
  if(body.status!==undefined&&!validStatus)return NextResponse.json({error:"Invalid appointment status"},{status:400});
  const current=await prisma.appointment.findFirst({where:{id,salonId},include:{services:true}});
  if(!current)return NextResponse.json({error:"Appointment not found"},{status:404});
  const requestedStart=body.startAt
   ?new Date(String(body.startAt).includes("Z")||String(body.startAt).includes("+")?String(body.startAt):`${body.startAt}+05:00`)
   :current.startAt;
  if(Number.isNaN(requestedStart.getTime()))return NextResponse.json({error:"Invalid appointment time"},{status:400});
  const requestedEnd=new Date(requestedStart.getTime()+current.totalDurationMin*60000);
  const targetStatus=validStatus??current.status;
  const activeStatuses=["PENDING","CONFIRMED","IN_PROGRESS"];
  const shouldReserve=activeStatuses.includes(targetStatus)&&(
   Boolean(body.startAt)||!activeStatuses.includes(current.status)
  );
  if(body.startAt&&!activeStatuses.includes(targetStatus))return NextResponse.json({error:"Only active appointments can be rescheduled."},{status:409});
  const requestedDate=new Date(requestedStart.getTime()+5*3600000).toISOString().slice(0,10);
  if(shouldReserve&&!(await availableSlots(requestedDate,[...new Set(current.services.map(item=>item.serviceId))],current.id,salonId)).some(slot=>slot.startAt===requestedStart.toISOString())){
   return NextResponse.json({error:"That time is unavailable or conflicts with another appointment."},{status:409});
  }
  let updatedAppointment:typeof current=current;
  try{
   await ensureSalonLock(salonId);
   updatedAppointment=await prisma.$transaction(async tx=>{
    const locked=await tx.appointment.findFirst({where:{id,salonId}});
    if(!locked)throw new Error("APPOINTMENT_NOT_FOUND");
    if(shouldReserve)await reserveSalonPeriod(tx,salonId,requestedDate,requestedStart,current.totalDurationMin,id);
    else await tx.salonLock.update({where:{key:`salon:${salonId}`},data:{revision:{increment:1}}});
    return tx.appointment.update({where:{id},data:{
     ...(validStatus?{status:validStatus,history:{create:{status:validStatus}}}:{}),
     ...(body.startAt?{startAt:requestedStart,endAt:requestedEnd}:{}),
    },include:{services:true}});
   });
  }catch(error){
   if(error instanceof Error&&error.message==="APPOINTMENT_NOT_FOUND")return NextResponse.json({error:"Appointment not found"},{status:404});
   if(error instanceof Error&&error.message==="SLOT_UNAVAILABLE")return NextResponse.json({error:"The selected time no longer fits the salon's booking schedule."},{status:409});
   if(error instanceof Error&&error.message==="SALON_CONFLICT")return NextResponse.json({error:"That time was just reserved. Please choose another slot."},{status:409});
   if(isDatabaseConflict(error))return NextResponse.json({error:"That time was just reserved. Please choose another slot."},{status:409});
   console.error("Admin appointment update failed",error instanceof Error?error.name:"UnknownError");
   return NextResponse.json({error:"Appointment could not be updated."},{status:500});
  }
  let staffId=current.staffId;
  if(body.staffId && body.staffId!==current.staffId && !["CANCELLED","COMPLETED","NO_SHOW"].includes(validStatus??current.status)){
   const staff=await prisma.staff.findFirst({where:{id:body.staffId,salonId}});
   if(!staff)return NextResponse.json({error:"Staff member not found for this salon."},{status:404});
   const serviceIds=[...new Set(current.services.map(service=>service.serviceId))];
   const links=await prisma.staffService.count({where:{staffId:body.staffId,serviceId:{in:serviceIds}}});
   if(links!==serviceIds.length)return NextResponse.json({error:"That staff member is not qualified for every booked service."},{status:409});
   const settings=await prisma.salonSettings.findFirst({where:{salonId}});
   await prisma.staffLock.upsert({where:{staffId:body.staffId},update:{},create:{staffId:body.staffId}});
   const assigned=await prisma.$transaction(async tx=>{await tx.staffLock.update({where:{staffId:body.staffId},data:{revision:{increment:1}}});return chooseStaff(tx,[body.staffId],requestedStart,requestedEnd,settings?.bufferMinutes??0,current.id);});
   if(!assigned)return NextResponse.json({error:"That staff member is not available for this appointment."},{status:409});
   staffId=assigned;
  }
  if(staffId!==current.staffId){
   await prisma.appointment.update({where:{id},data:{staffId}});
   updatedAppointment=await prisma.appointment.findFirstOrThrow({where:{id,salonId},include:{services:true}});
  }
  if(validStatus||body.startAt||staffId!==current.staffId)return NextResponse.json({data:updatedAppointment});
 }
 if(entity==="schedules"){const updated=await prisma.staffSchedule.update({where:{id},data:{startTime:body.startTime,endTime:body.endTime,active:body.active}});const future=await prisma.appointment.findMany({where:{staffId:updated.staffId,status:{in:["PENDING","CONFIRMED","IN_PROGRESS"]},startAt:{gte:new Date()}},select:{reference:true,startAt:true,endAt:true}});const warnings=future.filter(item=>karachiWeekday(item.startAt)===updated.weekday&&(karachiMinutes(item.startAt)<timeMinutes(updated.startTime)||karachiMinutes(item.endAt)>timeMinutes(updated.endTime))).map(item=>item.reference);return NextResponse.json({data:updated,warnings});}
 if(entity==="breaks")return NextResponse.json({data:await prisma.staffBreak.update({where:{id},data:{startTime:body.startTime,endTime:body.endTime,weekday:body.weekday}})});
 if(entity==="leaves")return NextResponse.json({data:await prisma.staffLeave.update({where:{id},data:{startAt:body.startAt?new Date(body.startAt):undefined,endAt:body.endAt?new Date(body.endAt):undefined,reason:body.reason}})});
 if(entity==="business-hours"||entity==="special-closures")return NextResponse.json({error:"Update salon hours and closure dates in Booking Settings."},{status:400});
 if(entity==="fixed-slots")return NextResponse.json({data:await prisma.fixedSlot.update({where:{id},data:{dateKey:body.dateKey,time:body.time,active:body.active}})});
 if(entity==="settings"){const parsed=settingsSchema.safeParse(body);if(!parsed.success)return NextResponse.json({error:"Invalid settings"},{status:400});const {logoUrl,coverImageUrl,city,...settingValues}=parsed.data;const existing=await prisma.salonSettings.findFirst({where:{salonId}});await prisma.salon.update({where:{id:salonId},data:{name:settingValues.name?.trim()||undefined,description:settingValues.description?.trim()||undefined,phone:settingValues.phone?.trim()||undefined,email:settingValues.email?.trim()||undefined,address:settingValues.address?.trim()||undefined,city:city?.trim()||undefined,logoUrl:logoUrl||undefined,coverImageUrl:coverImageUrl||undefined}});if(settingValues.email){await prisma.salonAdmin.updateMany({where:{salonId},data:{email:settingValues.email}});await prisma.user.updateMany({where:{salonId,role:"SALON_ADMIN"},data:{email:settingValues.email}});}if(!existing){const created=await prisma.salonSettings.create({data:{salonId,timezone:"Asia/Karachi",...settingValues,email:settingValues.email||null}});return NextResponse.json({data:created});}return NextResponse.json({data:await prisma.salonSettings.update({where:{id:existing.id},data:{...settingValues,email:settingValues.email||null}})}); }
 return NextResponse.json({error:"Unknown entity"},{status:400});
}

export async function DELETE(request:NextRequest){
 const sessionUser=await authorized();
 if(!sessionUser)return NextResponse.json({error:"Unauthorized"},{status:401});
 const salonId=tenantId(sessionUser);
 if(!salonId)return NextResponse.json({error:"Forbidden"},{status:403});
 const entity=request.nextUrl.searchParams.get("entity");const id=request.nextUrl.searchParams.get("id");
 if(!entity||!id)return NextResponse.json({error:"Entity and ID required"},{status:400});
 if(request.nextUrl.searchParams.get("action")==="delete"&&entity==="services"){
  const service=await prisma.service.findFirst({where:{id,salonId}});
  if(!service)return NextResponse.json({error:"Service not found for this salon"},{status:404});
  const historicalBookings=await prisma.appointmentService.count({where:{serviceId:id}});
  if(historicalBookings>0)return NextResponse.json({error:"This service has appointment history and cannot be deleted. Deactivate it instead."},{status:409});
  await prisma.staffService.deleteMany({where:{serviceId:id}});
  await prisma.service.delete({where:{id}});
  return NextResponse.json({data:{deleted:true}});
 }
 if(entity==="schedules")await prisma.staffSchedule.delete({where:{id}});
 else if(entity==="breaks")await prisma.staffBreak.delete({where:{id}});
 else if(entity==="leaves")await prisma.staffLeave.delete({where:{id}});
 else if(entity==="services"){const service=await prisma.service.findFirst({where:{id,salonId}});if(!service)return NextResponse.json({error:"Service not found for this salon"},{status:404});await prisma.service.update({where:{id},data:{active:false}});}
 else if(entity==="subcategories"){
  const subcategory=await prisma.subcategory.findFirst({where:{id,salonId}});
  if(!subcategory)return NextResponse.json({error:"Subcategory not found for this salon"},{status:404});
  const linked=await prisma.service.count({where:{subcategoryId:id}});
  if(linked>0)await prisma.subcategory.update({where:{id},data:{active:false}});
  else await prisma.subcategory.delete({where:{id}});
 }
 else if(entity==="categories"){
  const category=await prisma.serviceCategory.findFirst({where:{id,salonId}});
  if(!category)return NextResponse.json({error:"Category not found for this salon"},{status:404});
  const linked=await prisma.service.count({where:{categoryId:id}});
  if(linked>0)await prisma.serviceCategory.update({where:{id},data:{active:false}});
  else await prisma.serviceCategory.delete({where:{id}});
 }
 else if(entity==="service-variations"){
  const variation=await prisma.serviceVariation.findFirst({where:{id,salonId}});
  if(!variation)return NextResponse.json({error:"Variation not found for this salon"},{status:404});
  await prisma.serviceVariation.delete({where:{id}});
 }
 else if(entity==="staff")await prisma.staff.update({where:{id},data:{active:false}});
 else if(entity==="customers")await prisma.customer.update({where:{id},data:{archived:true}});
 else if(entity==="fixed-slots")await prisma.fixedSlot.update({where:{id},data:{active:false}});
 else if(entity==="business-hours"||entity==="special-closures")return NextResponse.json({error:"Update salon hours and closure dates in Booking Settings."},{status:400});
 else return NextResponse.json({error:"Unknown entity"},{status:400});
 return NextResponse.json({data:{deleted:true}});
}
