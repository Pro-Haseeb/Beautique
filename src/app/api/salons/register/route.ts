import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { normalizePkPhone } from "@/lib/phone";
import { clientKey, consumeRateLimit } from "@/lib/rate-limit";

const schema = z.object({
  salonName: z.string().trim().min(2).max(120),
  ownerName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().toLowerCase(),
  phone: z.string().trim().min(7).max(30),
  address: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(100),
  password: z.string().min(10).max(128),
  confirmPassword: z.string(),
  description: z.string().trim().max(1000).optional(),
  logoUrl: z.string().url().optional().or(z.literal("")),
  coverImageUrl: z.string().url().optional().or(z.literal("")),
}).refine((value) => value.password === value.confirmPassword, {
  path: ["confirmPassword"],
  message: "Passwords do not match",
});

function slugify(value: string) {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export async function POST(request: NextRequest) {
  const platformSettings = await prisma.platformSettings.findUnique({
    where: { key: "platform" },
    select: { salonRegistrationsEnabled: true },
  });
  if (platformSettings?.salonRegistrationsEnabled === false) {
    return NextResponse.json({ error: "New salon registrations are currently closed." }, { status: 403 });
  }
  if (!await consumeRateLimit(clientKey(request, "salon-register"), 5, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many registration attempts. Please try again later." }, { status: 429 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid registration information" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid registration information", details: parsed.error.flatten() }, { status: 400 });
  const phone = normalizePkPhone(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: "Enter a valid Pakistani mobile number." }, { status: 400 });

  const existingSalon = await prisma.salon.findFirst({
    where: { OR: [{ email: parsed.data.email }, { phone }] },
  });
  if (existingSalon) return NextResponse.json({ error: "A salon is already registered with this email or phone number." }, { status: 409 });

  const baseSlug = slugify(parsed.data.salonName);
  let slug = baseSlug;
  let suffix = 2;
  while (await prisma.salon.findUnique({ where: { slug } })) slug = `${baseSlug}-${suffix++}`;

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const created = await prisma.$transaction(async (tx) => {
    const salon = await tx.salon.create({
      data: {
        name: parsed.data.salonName,
        slug,
        ownerName: parsed.data.ownerName,
        email: parsed.data.email,
        phone,
        address: parsed.data.address,
        city: parsed.data.city,
        description: parsed.data.description || null,
        logoUrl: parsed.data.logoUrl || null,
        coverImageUrl: parsed.data.coverImageUrl || null,
        status: "PENDING",
        active: false,
      },
    });
    const user = await tx.user.create({
      data: {
        email: parsed.data.email,
        passwordHash,
        name: parsed.data.ownerName,
        role: "SALON_ADMIN",
        active: true,
        salonId: salon.id,
      },
    });
    const admin = await tx.salonAdmin.create({
      data: {
        userId: user.id,
        salonId: salon.id,
        name: parsed.data.ownerName,
        email: parsed.data.email,
        passwordHash,
      },
    });
    await tx.salonSettings.create({
      data: {
        salonId: salon.id,
        name: parsed.data.salonName,
        tagline: "Your Beauty, Your Way",
        phone,
        email: parsed.data.email,
        address: parsed.data.address,
        timezone: "Asia/Karachi",
        openTime: "11:00",
        closeTime: "23:00",
        slotIntervalMin: 15,
      },
    });
    await tx.auditLog.create({
      data: { actor: admin.id, action: "SALON_REGISTERED", entity: "salon", entityId: salon.id },
    });
    return salon;
  });

  return NextResponse.json({ data: { id: created.id, name: created.name, status: created.status } }, { status: 201 });
}
