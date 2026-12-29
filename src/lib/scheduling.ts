import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  defaultSalonWorkingDays,
  fitsSalonSchedule,
  localDate,
  overlaps,
  timeMinutes,
  validDateKey,
} from "./scheduling-rules";

const activeStatuses = ["PENDING", "CONFIRMED", "IN_PROGRESS"] as const;
export { defaultSalonWorkingDays, fitsSalonSchedule, isDatabaseConflict, karachiMinutes, karachiWeekday, localDate, overlaps, salonWeekdays, timeMinutes, validDateKey } from "./scheduling-rules";
const weekdays = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;

export async function ensureSalonLock(salonId: string) {
  await prisma.salonLock.upsert({
    where: { key: `salon:${salonId}` },
    update: {},
    create: { key: `salon:${salonId}` },
  });
}

export async function reserveSalonPeriod(
  tx: Prisma.TransactionClient,
  salonId: string,
  date: string,
  start: Date,
  durationMin: number,
  excludeAppointmentId?: string,
) {
  await tx.salonLock.update({
    where: { key: `salon:${salonId}` },
    data: { revision: { increment: 1 } },
  });
  const settings = await tx.salonSettings.findFirst({ where: { salonId } });
  if (!fitsSalonSchedule(date, start, durationMin, settings)) throw new Error("SLOT_UNAVAILABLE");
  const earliest = Date.now() + (settings?.minimumNoticeMinutes ?? 60) * 60000;
  const latest = Date.now() + (settings?.maxAdvanceBookingDays ?? 90) * 86400000;
  if (start.getTime() < earliest || start.getTime() > latest) throw new Error("SLOT_UNAVAILABLE");

  const buffer = settings?.bufferMinutes ?? 0;
  const end = new Date(start.getTime() + durationMin * 60000);
  const conflict = await tx.appointment.findFirst({
    where: {
      salonId,
      ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
      status: { in: [...activeStatuses] },
      startAt: { lt: new Date(end.getTime() + buffer * 60000) },
      endAt: { gt: new Date(start.getTime() - buffer * 60000) },
    },
    select: { id: true },
  });
  if (conflict) throw new Error("SALON_CONFLICT");
  return settings;
}

export async function availableSlots(date: string, serviceIds: string[], excludeAppointmentId: string | undefined, salonId: string) {
  if (!validDateKey(date) || !serviceIds.length) return [];
  const settings = await prisma.salonSettings.findFirst({ where: { salonId } });
  const interval = settings?.slotIntervalMin ?? 15;
  if (![15, 30, 60].includes(interval)) return [];
  const buffer = settings?.bufferMinutes ?? 0;
  const notice = settings?.minimumNoticeMinutes ?? 60;
  const advance = settings?.maxAdvanceBookingDays ?? 90;
  const [year, month, day] = date.split("-").map(Number);
  const weekday = weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  const workingDays = settings?.workingDays.length ? settings.workingDays : defaultSalonWorkingDays;
  if (settings?.specialClosureDates.includes(date)
    || !workingDays.includes(weekday)
    || settings?.weeklyHolidays.includes(weekday)) return [];

  const uniqueServiceIds = [...new Set(serviceIds)];
  const services = await prisma.service.findMany({ where: { id: { in: uniqueServiceIds }, salonId, active: true } });
  if (!services.length || services.length !== uniqueServiceIds.length) return [];
  const duration = services.reduce((sum, service) => sum + service.durationMin, 0);

  const openTime = settings?.openTime || "11:00";
  const closeTime = settings?.closeTime || "23:00";
  if (!openTime || !closeTime) return [];
  const openAt = localDate(date, openTime);
  const closeAt = localDate(date, closeTime);

  const appointments = await prisma.appointment.findMany({
    where: {
      salonId,
      ...(excludeAppointmentId ? { id: { not: excludeAppointmentId } } : {}),
      status: { in: [...activeStatuses] },
      startAt: { lt: new Date(closeAt.getTime() + buffer * 60000) },
      endAt: { gt: new Date(openAt.getTime() - buffer * 60000) },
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

