import { randomBytes } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { availableSlots, overlaps } from "@/lib/scheduling";

const schema = z.object({
  serviceIds: z.array(z.string()).min(1).max(10),
  startAt: z.string().datetime(),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().min(7).max(30),
  email: z.string().email().optional().or(z.literal("")),
  notes: z.string().max(1000).optional(),
  idempotencyKey: z.string().trim().min(8).max(100).optional(),
});

export async function POST(request: NextRequest) {
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid booking information", details: parsed.error.flatten() }, { status: 400 });
  const { serviceIds, startAt, name, phone, email, notes } = parsed.data;
  const idempotencyKey = parsed.data.idempotencyKey || request.headers.get("Idempotency-Key") || undefined;

  if (idempotencyKey) {
    const existing = await prisma.idempotencyKey.findUnique({ where: { key: idempotencyKey } });
    if (existing) {
      const appointment = await prisma.appointment.findUnique({ where: { id: existing.appointmentId } });
      if (appointment) return NextResponse.json({ data: appointment }, { status: 201 });
    }
  }

  const services = await prisma.service.findMany({ where: { id: { in: [...new Set(serviceIds)] }, active: true } });
  if (services.length !== new Set(serviceIds).size) return NextResponse.json({ error: "One or more services are unavailable" }, { status: 400 });
  const duration = services.reduce((sum, service) => sum + service.durationMin, 0);
  const start = new Date(startAt);
  const end = new Date(start.getTime() + duration * 60000);
  const karachi = new Date(start.getTime() + 5 * 3600000).toISOString();
  const date = karachi.slice(0, 10);
  const slots = await availableSlots(date, [...new Set(serviceIds)]);
  const slot = slots.find((item) => item.startAt === start.toISOString());
  if (!slot) return NextResponse.json({ error: "That time is no longer available. Please refresh slots and choose another time.", code: "STALE_AVAILABILITY" }, { status: 409 });

  const settings = await prisma.salonSettings.findFirst();
  const buffer = settings?.bufferMinutes ?? 0;
  const candidateIds = slot.staffIds;
  await Promise.all(candidateIds.map((staffId) => prisma.staffLock.upsert({ where: { staffId }, update: {}, create: { staffId } })));

  try {
    const appointment = await prisma.$transaction(async (tx) => {
      await Promise.all(candidateIds.map((staffId) => tx.staffLock.update({ where: { staffId }, data: { revision: { increment: 1 } } })));

      for (const staffId of candidateIds) {
        const conflicts = await tx.appointment.findMany({
          where: { staffId, status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS"] } },
          select: { startAt: true, endAt: true },
        });
        if (conflicts.some((item) => overlaps(start, end, item.startAt, item.endAt, buffer))) throw new Error("STAFF_CONFLICT");
      }

      const workload = await Promise.all(candidateIds.map(async (staffId) => ({ staffId, count: await tx.appointment.count({ where: { staffId, status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS"] } } }) })));
      workload.sort((a, b) => a.count - b.count);
      const staffId = workload[0]?.staffId;
      if (!staffId) throw new Error("STAFF_CONFLICT");

      const customer = await tx.customer.findFirst({ where: { phone } }) ?? await tx.customer.create({ data: { name, phone, email: email || null } });
      if (customer.name !== name || customer.email !== (email || null)) await tx.customer.update({ where: { id: customer.id }, data: { name, email: email || null } });
      const reference = `BTQ-${randomBytes(5).toString("hex").toUpperCase()}`;

      const created = await tx.appointment.create({
        data: {
          reference,
          idempotencyKey,
          customerId: customer.id,
          staffId,
          startAt: start,
          endAt: end,
          status: settings?.autoApproval === false ? "PENDING" : "CONFIRMED",
          notes,
          totalDurationMin: duration,
          totalPrice: services.reduce((sum, service) => sum + Number(service.price), 0),
          services: { create: services.map((service) => ({ serviceId: service.id, nameSnapshot: service.name, priceSnapshot: service.price, durationSnapshot: service.durationMin })) },
          history: { create: { status: settings?.autoApproval === false ? "PENDING" : "CONFIRMED" } },
        },
        include: { customer: true, staff: true, services: true },
      });
      if (idempotencyKey) await tx.idempotencyKey.create({ data: { key: idempotencyKey, appointmentId: created.id } });
      return created;
    });
    return NextResponse.json({ data: appointment }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "STAFF_CONFLICT") {
      return NextResponse.json({ error: "That time was just reserved. Please refresh slots and choose another time.", code: "STALE_AVAILABILITY" }, { status: 409 });
    }
    return NextResponse.json({ error: "The appointment could not be reserved. Please try again.", code: "BOOKING_CONFLICT" }, { status: 409 });
  }
}
