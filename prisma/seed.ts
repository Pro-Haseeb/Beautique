import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const existingSettings = await prisma.salonSettings.findFirst();
  const settings = existingSettings
    ? await prisma.salonSettings.update({ where: { id: existingSettings.id }, data: { timezone: "Asia/Karachi" } })
    : await prisma.salonSettings.create({ data: { name: "Beautique", tagline: "Your Beauty, Your Way", timezone: "Asia/Karachi" } });

  for (const weekday of ["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"] as const) {
    await prisma.businessHours.upsert({
      where: { weekday },
      update: {},
      create: { weekday, isClosed: weekday === "SUNDAY", openTime: weekday === "SUNDAY" ? null : "10:00", closeTime: weekday === "SUNDAY" ? null : "19:00" },
    });
  }

  const skin = await prisma.serviceCategory.upsert({ where: { name: "Skin" }, update: {}, create: { name: "Skin" } });
  const hair = await prisma.serviceCategory.upsert({ where: { name: "Hair" }, update: {}, create: { name: "Hair" } });
  const bridal = await prisma.serviceCategory.upsert({ where: { name: "Bridal" }, update: {}, create: { name: "Bridal" } });
  const nails = await prisma.serviceCategory.upsert({ where: { name: "Nails" }, update: {}, create: { name: "Nails" } });

  await Promise.all([
    prisma.service.upsert({ where: { categoryId_name: { categoryId: skin.id, name: "Signature Facial" } }, update: { imageUrl: "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?auto=format&fit=crop&w=900&q=80" }, create: { categoryId: skin.id, name: "Signature Facial", description: "A restorative facial tailored to individual needs.", imageUrl: "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?auto=format&fit=crop&w=900&q=80", price: 6500, durationMin: 75 } }),
    prisma.service.upsert({ where: { categoryId_name: { categoryId: hair.id, name: "Luxury Hair Ritual" } }, update: { imageUrl: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=900&q=80" }, create: { categoryId: hair.id, name: "Luxury Hair Ritual", description: "Cut, nourish and style in one considered experience.", imageUrl: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=900&q=80", price: 8500, durationMin: 120 } }),
    prisma.service.upsert({ where: { categoryId_name: { categoryId: bridal.id, name: "Bridal Glow" } }, update: { imageUrl: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&q=80" }, create: { categoryId: bridal.id, name: "Bridal Glow", description: "A polished bridal look for an occasion.", imageUrl: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&q=80", price: 18000, durationMin: 180 } }),
    prisma.service.upsert({ where: { categoryId_name: { categoryId: nails.id, name: "Classic Manicure" } }, update: { imageUrl: "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=900&q=80" }, create: { categoryId: nails.id, name: "Classic Manicure", description: "Detailed shaping and cuticle care.", imageUrl: "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=900&q=80", price: 3200, durationMin: 60 } }),
  ]);

  const staffDefinitions = [["Sana Malik", "Senior Hair Artist", "Luxury Hair Ritual"], ["Hira Khan", "Skin & Facial Specialist", "Signature Facial"], ["Ayesha Noor", "Bridal Beauty Expert", "Bridal Glow"]] as const;
  for (const [name, role, serviceName] of staffDefinitions) {
    const person = await prisma.staff.upsert({ where: { email: `${name.toLowerCase().replaceAll(" ", ".")}@demo.beautique.local` }, update: {}, create: { name, role, email: `${name.toLowerCase().replaceAll(" ", ".")}@demo.beautique.local` } });
    const service = await prisma.service.findFirst({ where: { name: serviceName } });
    if (service) await prisma.staffService.upsert({ where: { staffId_serviceId: { staffId: person.id, serviceId: service.id } }, update: {}, create: { staffId: person.id, serviceId: service.id } });
    for (const weekday of ["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY"] as const) {
      await prisma.staffSchedule.upsert({ where: { staffId_weekday: { staffId: person.id, weekday } }, update: {}, create: { staffId: person.id, weekday, startTime: "10:00", endTime: "19:00" } });
    }
  }

  const initialEmail = process.env.INITIAL_ADMIN_EMAIL;
  const initialPassword = process.env.INITIAL_ADMIN_PASSWORD;
  if (initialEmail && initialPassword) {
    await prisma.admin.upsert({
      where: { email: initialEmail.toLowerCase() },
      update: {},
      create: { email: initialEmail.toLowerCase(), name: "Initial Administrator", passwordHash: await bcrypt.hash(initialPassword, 12) },
    });
  }
  console.log(`Seeded demonstration salon data. Settings ID: ${settings.id}`);
}

main().finally(() => prisma.$disconnect());
