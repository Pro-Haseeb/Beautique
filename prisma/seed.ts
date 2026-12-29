import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const defaultSalon = await prisma.salon.upsert({
    where: { email: "beautique@demo.local" },
    update: { status: "APPROVED", active: true },
    create: {
      name: "Beautique",
      slug: "beautique",
      ownerName: "Beautique Administrator",
      email: "beautique@demo.local",
      phone: "03000000000",
      address: "Beautique",
      city: "Karachi",
      description: "Your Beauty, Your Way",
      status: "APPROVED",
      active: true,
    },
  });
  await Promise.all([
    prisma.salonSettings.updateMany({ where: { salonId: null }, data: { salonId: defaultSalon.id } }),
    prisma.serviceCategory.updateMany({ where: { salonId: null }, data: { salonId: defaultSalon.id } }),
    prisma.service.updateMany({ where: { salonId: null }, data: { salonId: defaultSalon.id } }),
    prisma.customer.updateMany({ where: { salonId: null }, data: { salonId: defaultSalon.id } }),
    prisma.appointment.updateMany({ where: { salonId: null }, data: { salonId: defaultSalon.id } }),
    prisma.staff.updateMany({ where: { salonId: null }, data: { salonId: defaultSalon.id } }),
  ]);
  const existingSettings = await prisma.salonSettings.findFirst({ where: { salonId: defaultSalon.id } });
  const settings = existingSettings
    ? await prisma.salonSettings.update({ where: { id: existingSettings.id }, data: { timezone: "Asia/Karachi", openTime: "11:00", closeTime: "23:00", slotIntervalMin: 15 } })
    : await prisma.salonSettings.create({ data: { salonId: defaultSalon.id, name: "Beautique", tagline: "Your Beauty, Your Way", timezone: "Asia/Karachi", openTime: "11:00", closeTime: "23:00", slotIntervalMin: 15 } });

  for (const weekday of ["MONDAY","TUESDAY","WEDNESDAY","THURSDAY","FRIDAY","SATURDAY","SUNDAY"] as const) {
    await prisma.businessHours.upsert({
      where: { weekday },
      update: {},
      create: { weekday, isClosed: weekday === "SUNDAY", openTime: weekday === "SUNDAY" ? null : "10:00", closeTime: weekday === "SUNDAY" ? null : "19:00" },
    });
  }

  const skin = await prisma.serviceCategory.upsert({ where: { salonId_name: { salonId: defaultSalon.id, name: "Skin" } }, update: {}, create: { salonId: defaultSalon.id, name: "Skin" } });
  const hair = await prisma.serviceCategory.upsert({ where: { salonId_name: { salonId: defaultSalon.id, name: "Hair" } }, update: {}, create: { salonId: defaultSalon.id, name: "Hair" } });
  const bridal = await prisma.serviceCategory.upsert({ where: { salonId_name: { salonId: defaultSalon.id, name: "Bridal" } }, update: {}, create: { salonId: defaultSalon.id, name: "Bridal" } });
  const nails = await prisma.serviceCategory.upsert({ where: { salonId_name: { salonId: defaultSalon.id, name: "Nails" } }, update: {}, create: { salonId: defaultSalon.id, name: "Nails" } });

  const dummyServices = [
    {
      name: "Signature Facial",
      serviceCategory: "SKIN_CARE",
      gender: "FEMALE",
      description: "A restorative facial tailored to your skin concerns, suitable for regular skin refresh and special occasions.",
      includedDetails: ["Skin Consultation", "Deep Cleansing", "Face Massage", "Hydrating Mask"],
      imageUrl: "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?auto=format&fit=crop&w=900&q=80",
      price: 6500,
      durationMin: 75,
    },
    {
      name: "Luxury Hair Ritual",
      serviceCategory: "HAIR_CARE",
      gender: "UNISEX",
      description: "A complete hair care experience with nourishing treatment, styling and a finishing consultation.",
      includedDetails: ["Hair Analysis", "Hair Wash", "Deep Conditioning", "Blow Dry"],
      imageUrl: "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=900&q=80",
      price: 8500,
      durationMin: 120,
    },
    {
      name: "Bridal Glow Package",
      serviceCategory: "BEAUTY_PACKAGES",
      gender: "FEMALE",
      description: "A complete bridal beauty appointment for a polished, long-lasting occasion-ready look.",
      includedDetails: ["Skin Preparation", "Bridal Makeup", "Hair Styling", "Final Touch-up"],
      imageUrl: "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&q=80",
      price: 18000,
      durationMin: 180,
    },
    {
      name: "Classic Manicure",
      serviceCategory: "NAIL_CARE",
      gender: "UNISEX",
      description: "Detailed nail care for clean, shaped and neatly finished nails.",
      includedDetails: ["Nail Cleaning", "Nail Shaping", "Cuticle Care", "Polish Application"],
      imageUrl: "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=900&q=80",
      price: 3200,
      durationMin: 60,
    },
    {
      name: "Classic Pedicure",
      serviceCategory: "NAIL_CARE",
      gender: "UNISEX",
      description: "A refreshing foot and nail treatment for soft feet and neatly finished toenails.",
      includedDetails: ["Nail Cleaning", "Nail Shaping", "Foot Scrubbing", "Foot Massage"],
      imageUrl: "https://images.unsplash.com/photo-1519415387722-a1c3bbef716c?auto=format&fit=crop&w=900&q=80",
      price: 3800,
      durationMin: 75,
    },
    {
      name: "Hair Coloring",
      serviceCategory: "HAIR_CARE",
      gender: "UNISEX",
      description: "Professional hair coloring service with conditioning care and a polished finish.",
      includedDetails: ["Color Consultation", "Global Color", "Hair Wash", "Blow Dry"],
      imageUrl: "https://images.unsplash.com/photo-1562322140-8baeececf3df?auto=format&fit=crop&w=900&q=80",
      price: 7500,
      durationMin: 150,
    },
  ] as const;

  for (const service of dummyServices) {
    const existing = await prisma.service.findFirst({ where: { salonId: defaultSalon.id, name: service.name } });
    if (existing) {
      await prisma.service.update({
        where: { id: existing.id },
        data: {
          serviceCategory: existing.serviceCategory ?? service.serviceCategory,
          gender: service.gender,
          description: service.description,
          includedDetails: [...service.includedDetails],
          imageUrl: service.imageUrl,
          price: service.price,
          durationMin: service.durationMin,
          active: true,
        },
      });
    } else {
      await prisma.service.create({
        data: {
          salonId: defaultSalon.id,
          name: service.name,
          serviceCategory: service.serviceCategory,
          gender: service.gender,
          description: service.description,
          includedDetails: [...service.includedDetails],
          imageUrl: service.imageUrl,
          price: service.price,
          durationMin: service.durationMin,
          active: true,
        },
      });
    }
  }

  const staffDefinitions = [["Sana Malik", "Senior Hair Artist", "Luxury Hair Ritual"], ["Hira Khan", "Skin & Facial Specialist", "Signature Facial"], ["Ayesha Noor", "Bridal Beauty Expert", "Bridal Glow"]] as const;
  for (const [name, role, serviceName] of staffDefinitions) {
    const person = await prisma.staff.upsert({ where: { email: `${name.toLowerCase().replaceAll(" ", ".")}@demo.beautique.local` }, update: { salonId: defaultSalon.id }, create: { salonId: defaultSalon.id, name, role, email: `${name.toLowerCase().replaceAll(" ", ".")}@demo.beautique.local` } });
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
