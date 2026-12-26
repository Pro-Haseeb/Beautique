import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const activeStatuses = ["PENDING", "CONFIRMED", "IN_PROGRESS"] as const;
const weekdays = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;

export function localDate(date: string, time: string) {
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour - 5, minute));
}

export function timeMinutes(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

export function karachiWeekday(date: Date) {
  return weekdays[new Date(date.getTime() + 5 * 3600000).getUTCDay()];
}

export function karachiMinutes(date: Date) {
  const shifted = new Date(date.getTime() + 5 * 3600000);
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
}

export function overlaps(start: Date, end: Date, otherStart: Date, otherEnd: Date, bufferMinutes = 0) {
  const requestedEnd = end.getTime() + bufferMinutes * 60000;
  const requestedStart = start.getTime() - bufferMinutes * 60000;
  return otherStart.getTime() < requestedEnd && otherEnd.getTime() > requestedStart;
}

export async function availableSlots(date: string, serviceIds: string[], excludeAppointmentId?: string) {
  const settings = await prisma.salonSettings.findFirst();
  const interval = settings?.slotIntervalMin ?? 15;
  const buffer = settings?.bufferMinutes ?? 0;
  const notice = settings?.minimumNoticeMinutes ?? 60;
  const advance = settings?.maxAdvanceBookingDays ?? 90;
  const closure = await prisma.specialClosure.findUnique({ where: { dateKey: date } });
  if (closure || settings?.specialClosureDates.includes(date)) return [];

  const services = await prisma.service.findMany({ where: { id: { in: [...new Set(serviceIds)] }, active: true } });
  if (!services.length || services.length !== new Set(serviceIds).size) return [];
  const duration = services.reduce((sum, service) => sum + service.durationMin, 0);

  const [year, month, day] = date.split("-").map(Number);
  const weekday = weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  if (settings?.weeklyHolidays.includes(weekday)) return [];
  const business = await prisma.businessHours.findUnique({ where: { weekday } });
  const openTime = settings?.openTime || business?.openTime || "10:00";
  const closeTime = settings?.closeTime || business?.closeTime || "21:00";
  if (business?.isClosed) return [];
  if (!openTime || !closeTime) return [];

  const appointments = await prisma.appointment.findMany({
    where: {
      ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
      status: { in: [...activeStatuses] },
      startAt: { gte: localDate(date, openTime), lt: localDate(date, closeTime) },
    },
    select: { startAt: true, endAt: true },
  });

  const now = Date.now();
  const earliest = now + notice * 60000;
  const latest = now + advance * 86400000;
  const result: Array<{ startAt: string; staffIds: string[] }> = [];

  for (let minutes = timeMinutes(openTime); minutes + duration <= timeMinutes(closeTime); minutes += interval) {
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;
    const start = localDate(date, `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
    const end = new Date(start.getTime() + duration * 60000);
    if (start.getTime() < earliest || start.getTime() > latest) continue;

    const occupied = appointments.some((item) => overlaps(start, end, item.startAt, item.endAt, buffer));
    if (!occupied) result.push({ startAt: start.toISOString(), staffIds: ["salon"] });
  }
  return result;
}

export async function chooseStaff(
  tx: Prisma.TransactionClient,
  candidateIds: string[],
  start: Date,
  end: Date,
  buffer: number,
  excludeAppointmentId?: string,
) {
  const free: string[] = [];
  for (const staffId of candidateIds) {
    const conflicts = await tx.appointment.findMany({
      where: {
        staffId,
        ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
        status: { in: [...activeStatuses] },
      },
      select: { startAt: true, endAt: true },
    });
    if (!conflicts.some((item) => overlaps(start, end, item.startAt, item.endAt, buffer))) free.push(staffId);
  }
  if (!free.length) return null;
  const workload = await Promise.all(free.map(async (staffId) => ({
    staffId,
    count: await tx.appointment.count({
      where: {
        staffId,
        status: { in: [...activeStatuses] },
        ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
      },
    }),
  })));
  workload.sort((a, b) => a.count - b.count || a.staffId.localeCompare(b.staffId));
  return workload[0].staffId;
}

