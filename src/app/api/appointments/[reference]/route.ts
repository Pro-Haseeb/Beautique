import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { phoneLookupValues } from "@/lib/phone";
import { prisma } from "@/lib/prisma";
import { clientKey, consumeRateLimit } from "@/lib/rate-limit";
import { availableSlots, overlaps } from "@/lib/scheduling";

export async function GET(request: NextRequest, { params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const phone = request.nextUrl.searchParams.get("phone")?.trim();
  if (!phone) return NextResponse.json({ error: "Phone verification is required" }, { status: 400 });
  if (!await consumeRateLimit(clientKey(request, "lookup"), 12, 15 * 60 * 1000)) return NextResponse.json({ error: "Too many lookup attempts. Please wait and try again." }, { status: 429 });
  const appointment = await prisma.appointment.findFirst({
    where: { reference, customer: { phone: { in: phoneLookupValues(phone) } } },
    include: { customer: { select: { name: true, phone: true, email: true, publicCode: true } }, services: true, history: { orderBy: { changedAt: "desc" } } },
  });
  if (!appointment) return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
  return NextResponse.json({ data: appointment });
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ reference: string }> }) {
  const { reference } = await params;
  const schema = z.object({ phone: z.string().min(7), action: z.enum(["cancel", "reschedule"]), startAt: z.string().datetime().optional() });
  const parsed = schema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  if (!await consumeRateLimit(clientKey(request, "lookup"), 12, 15 * 60 * 1000)) return NextResponse.json({ error: "Too many lookup attempts. Please wait and try again." }, { status: 429 });
  const appointment = await prisma.appointment.findFirst({
    where: { reference, customer: { phone: { in: phoneLookupValues(parsed.data.phone) } } },
    include: { customer: true, services: true },
  });
  if (!appointment) return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
  if (!["PENDING", "CONFIRMED"].includes(appointment.status)) return NextResponse.json({ error: "Appointment cannot be changed" }, { status: 409 });
  const settings = await prisma.salonSettings.findFirst();
  const noticeHours = settings?.cancellationNoticeHours ?? 24;
  if (appointment.startAt.getTime() - Date.now() < noticeHours * 60 * 60 * 1000) return NextResponse.json({ error: `Changes must be requested at least ${noticeHours} hours before the appointment` }, { status: 409 });
  if (parsed.data.action === "cancel") {
    await prisma.appointment.update({ where: { id: appointment.id }, data: { status: "CANCELLED", history: { create: { status: "CANCELLED" } } } });
    return NextResponse.json({ data: { status: "CANCELLED" } });
  }
  if (!parsed.data.startAt) return NextResponse.json({ error: "New start time is required" }, { status: 400 });
  const start = new Date(parsed.data.startAt);
  const end = new Date(start.getTime() + appointment.totalDurationMin * 60000);
  const karachi = new Date(start.getTime() + 5 * 60 * 60 * 1000).toISOString();
  const serviceIds = appointment.services.map((service) => service.serviceId);
  const slots = await availableSlots(karachi.slice(0, 10), serviceIds, appointment.id);
  if (!slots.some((slot) => slot.startAt === start.toISOString())) return NextResponse.json({ error: "Selected time is unavailable. Please refresh and choose another slot." }, { status: 409 });
  await prisma.salonLock.upsert({ where: { key: "salon" }, update: {}, create: { key: "salon" } });
  try {
    await prisma.$transaction(async (tx) => {
      await tx.salonLock.update({ where: { key: "salon" }, data: { revision: { increment: 1 } } });
      const conflicts = await tx.appointment.findMany({
        where: { id: { not: appointment.id }, status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS"] } },
        select: { startAt: true, endAt: true },
      });
      if (conflicts.some((item) => overlaps(start, end, item.startAt, item.endAt, settings?.bufferMinutes ?? 0))) throw new Error("SALON_CONFLICT");
      await tx.appointment.update({ where: { id: appointment.id }, data: { startAt: start, endAt: end, history: { create: { status: appointment.status } } } });
    });
    return NextResponse.json({ data: { status: appointment.status, startAt: start } });
  } catch {
    return NextResponse.json({ error: "Selected time was just reserved. Please choose another slot." }, { status: 409 });
  }
}
