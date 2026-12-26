import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { resolveBookingCustomer } from "@/lib/customers";
import { normalizePkPhone, phoneLookupValues } from "@/lib/phone";
import { prisma } from "@/lib/prisma";
import { clientKey, consumeRateLimit } from "@/lib/rate-limit";
import { availableSlots, overlaps } from "@/lib/scheduling";

const schema = z.object({
  serviceIds: z.array(z.string()).length(1),
  startAt: z.string().datetime(),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(30),
  email: z.string().email().optional().or(z.literal("")),
  notes: z.string().max(1000).optional(),
  acceptedPolicy: z.literal(true),
  idempotencyKey: z.string().trim().min(8).max(100).optional(),
});

export async function GET(request: NextRequest) {
  const phone = request.nextUrl.searchParams.get("phone")?.trim();
  if (!phone) return NextResponse.json({ error: "Phone number is required" }, { status: 400 });
  if (!normalizePkPhone(phone)) return NextResponse.json({ error: "Enter a valid Pakistani mobile number." }, { status: 400 });
  if (!await consumeRateLimit(clientKey(request, "lookup"), 12, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many lookup attempts. Please wait and try again." }, { status: 429 });
  }
  const appointments = await prisma.appointment.findMany({
    where: { customer: { phone: { in: phoneLookupValues(phone) } } },
    include: { customer: { select: { name: true, phone: true } }, services: true },
    orderBy: { startAt: "desc" },
  });
  return NextResponse.json({ data: appointments });
}

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid booking information", details: parsed.error.flatten() }, { status: 400 });
  const phone = normalizePkPhone(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: "Enter a valid Pakistani mobile number, for example 03001234567." }, { status: 400 });

  const idempotencyKey = parsed.data.idempotencyKey || request.headers.get("Idempotency-Key") || undefined;
  if (idempotencyKey) {
    const existing = await prisma.idempotencyKey.findUnique({ where: { key: idempotencyKey } });
    if (existing) {
      const appointment = await prisma.appointment.findUnique({ where: { id: existing.appointmentId }, include: { customer: true, services: true } });
      if (appointment) return NextResponse.json({ data: appointment }, { status: 201 });
    }
  }

  const serviceIds = [...new Set(parsed.data.serviceIds)];
  const services = await prisma.service.findMany({ where: { id: { in: serviceIds }, active: true } });
  if (services.length !== serviceIds.length) return NextResponse.json({ error: "One or more services are unavailable" }, { status: 400 });
  const duration = services.reduce((sum, service) => sum + service.durationMin, 0);
  const start = new Date(parsed.data.startAt);
  const end = new Date(start.getTime() + duration * 60000);
  const karachi = new Date(start.getTime() + 5 * 3600000).toISOString();
  const slots = await availableSlots(karachi.slice(0, 10), serviceIds);
  if (!slots.some((slot) => slot.startAt === start.toISOString())) {
    return NextResponse.json({ error: "That time is no longer available. Please refresh slots and choose another time.", code: "STALE_AVAILABILITY" }, { status: 409 });
  }

  await prisma.salonLock.upsert({ where: { key: "salon" }, update: {}, create: { key: "salon" } });
  const settings = await prisma.salonSettings.findFirst();
  try {
    const appointment = await prisma.$transaction(async (tx) => {
      await tx.salonLock.update({ where: { key: "salon" }, data: { revision: { increment: 1 } } });
      const buffer = settings?.bufferMinutes ?? 0;
      const conflicts = await tx.appointment.findMany({
        where: { status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS"] } },
        select: { startAt: true, endAt: true },
      });
      if (conflicts.some((item) => overlaps(start, end, item.startAt, item.endAt, buffer))) throw new Error("SALON_CONFLICT");

      const customer = await resolveBookingCustomer(tx, { name: parsed.data.name, phone, email: parsed.data.email || null });
      const reference = `BTQ-${randomBytes(5).toString("hex").toUpperCase()}`;
      const status = settings?.autoApproval === false ? "PENDING" : "CONFIRMED";
      const created = await tx.appointment.create({
        data: {
          reference,
          idempotencyKey,
          customerId: customer.id,
          startAt: start,
          endAt: end,
          status,
          notes: parsed.data.notes,
          totalDurationMin: duration,
          totalPrice: services.reduce((sum, service) => sum + Number(service.price), 0),
          services: { create: services.map((service) => ({ serviceId: service.id, nameSnapshot: service.name, priceSnapshot: service.price, durationSnapshot: service.durationMin })) },
          history: { create: { status } },
        },
        include: { customer: true, services: true },
      });
      if (idempotencyKey) await tx.idempotencyKey.create({ data: { key: idempotencyKey, appointmentId: created.id } });
      return created;
    });
    return NextResponse.json({ data: appointment }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "INVALID_PHONE") {
      return NextResponse.json({ error: "Enter a valid Pakistani mobile number." }, { status: 400 });
    }
    if (error instanceof Error && error.message === "SALON_CONFLICT") {
      return NextResponse.json({ error: "That time was just reserved. Please refresh slots and choose another time.", code: "STALE_AVAILABILITY" }, { status: 409 });
    }
    return NextResponse.json({ error: "That time could not be reserved. Please refresh slots and try again.", code: "BOOKING_CONFLICT" }, { status: 409 });
  }
}
