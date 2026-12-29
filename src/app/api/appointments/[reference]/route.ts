import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { phoneLookupValues } from "@/lib/phone";
import { prisma } from "@/lib/prisma";
import { clientKey, consumeRateLimit } from "@/lib/rate-limit";
import { availableSlots, ensureSalonLock, isDatabaseConflict, reserveSalonPeriod } from "@/lib/scheduling";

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
  if (!appointment.salonId) return NextResponse.json({ error: "This appointment is not linked to a salon." }, { status: 409 });
  const salonId = appointment.salonId;
  if (!["PENDING", "CONFIRMED"].includes(appointment.status)) return NextResponse.json({ error: "Appointment cannot be changed" }, { status: 409 });
  const settings = await prisma.salonSettings.findFirst({ where: { salonId } });
  const noticeHours = settings?.cancellationNoticeHours ?? 24;
  if (appointment.startAt.getTime() - Date.now() < noticeHours * 60 * 60 * 1000) return NextResponse.json({ error: `Changes must be requested at least ${noticeHours} hours before the appointment` }, { status: 409 });
  if (parsed.data.action === "cancel") {
    await ensureSalonLock(salonId);
    try {
      const cancelled = await prisma.$transaction(async (tx) => {
        await tx.salonLock.update({ where: { key: `salon:${salonId}` }, data: { revision: { increment: 1 } } });
        const current = await tx.appointment.findFirst({ where: { id: appointment.id, salonId, status: { in: ["PENDING", "CONFIRMED"] } } });
        if (!current) throw new Error("APPOINTMENT_NOT_CHANGEABLE");
        return tx.appointment.update({ where: { id: appointment.id }, data: { status: "CANCELLED", history: { create: { status: "CANCELLED" } } } });
      });
      return NextResponse.json({ data: { status: cancelled.status } });
    } catch (error) {
      if (error instanceof Error && error.message === "APPOINTMENT_NOT_CHANGEABLE") return NextResponse.json({ error: "Appointment cannot be changed" }, { status: 409 });
      if (isDatabaseConflict(error)) return NextResponse.json({ error: "The booking changed just now. Refresh and try again." }, { status: 409 });
      console.error("Customer cancellation failed", error instanceof Error ? error.name : "UnknownError");
      return NextResponse.json({ error: "Cancellation could not be completed. Please try again." }, { status: 500 });
    }
  }
  if (!parsed.data.startAt) return NextResponse.json({ error: "New start time is required" }, { status: 400 });
  const start = new Date(parsed.data.startAt);
  const karachi = new Date(start.getTime() + 5 * 60 * 60 * 1000).toISOString();
  const serviceIds = appointment.services.map((service) => service.serviceId);
  const slots = await availableSlots(karachi.slice(0, 10), serviceIds, appointment.id, salonId);
  if (!slots.some((slot) => slot.startAt === start.toISOString())) return NextResponse.json({ error: "Selected time is unavailable. Please refresh and choose another slot." }, { status: 409 });
  await ensureSalonLock(salonId);
  try {
    await prisma.$transaction(async (tx) => {
      const current = await tx.appointment.findFirst({ where: { id: appointment.id, salonId, status: { in: ["PENDING", "CONFIRMED"] } } });
      if (!current) throw new Error("APPOINTMENT_NOT_CHANGEABLE");
      await reserveSalonPeriod(tx, salonId, karachi.slice(0, 10), start, current.totalDurationMin, current.id);
      await tx.appointment.update({ where: { id: appointment.id }, data: { startAt: start, endAt: new Date(start.getTime() + current.totalDurationMin * 60000), history: { create: { status: current.status } } } });
    });
    return NextResponse.json({ data: { status: appointment.status, startAt: start } });
  } catch (error) {
    if (error instanceof Error && error.message === "APPOINTMENT_NOT_CHANGEABLE") return NextResponse.json({ error: "Appointment cannot be changed" }, { status: 409 });
    if (error instanceof Error && error.message === "SLOT_UNAVAILABLE") return NextResponse.json({ error: "The selected time no longer fits the salon's booking schedule." }, { status: 409 });
    if ((error instanceof Error && error.message === "SALON_CONFLICT") || isDatabaseConflict(error)) return NextResponse.json({ error: "Selected time was just reserved. Please refresh and choose another slot." }, { status: 409 });
    console.error("Customer rescheduling failed", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ error: "Rescheduling could not be completed. Please try again." }, { status: 500 });
  }
}
