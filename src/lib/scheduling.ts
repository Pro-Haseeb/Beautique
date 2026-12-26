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
  if (closure) return [];

  const services = await prisma.service.findMany({ where: { id: { in: [...new Set(serviceIds)] }, active: true } });
  if (!services.length || services.length !== new Set(serviceIds).size) return [];
  const duration = services.reduce((sum, service) => sum + service.durationMin, 0);

  const [year, month, day] = date.split("-").map(Number);
  const weekday = weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  const business = await prisma.businessHours.findUnique({ where: { weekday } });
  if (!business || business.isClosed || !business.openTime || !business.closeTime) return [];

  const staff = await prisma.staff.findMany({
    where: { active: true, services: { some: { serviceId: { in: [...new Set(serviceIds)] } } } },
    include: { services: true, schedules: true, breaks: true, leaves: true, appointments: { where: { id: { not: excludeAppointmentId }, status: { in: [...activeStatuses] } } } },
  });

  const now = Date.now();
  const earliest = now + notice * 60000;
  const latest = now + advance * 86400000;
  const result: Array<{ startAt: string; staffIds: string[] }> = [];

  for (let minutes = timeMinutes(business.openTime); minutes + duration <= timeMinutes(business.closeTime); minutes += interval) {
    const hour = Math.floor(minutes / 60);
    const minute = minutes % 60;
    const start = localDate(date, `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`);
    const end = new Date(start.getTime() + duration * 60000);
    if (start.getTime() < earliest || start.getTime() > latest) continue;

    const eligible = staff.filter((person) => {
      if (![...new Set(serviceIds)].every((id) => person.services.some((link) => link.serviceId === id))) return false;
      const schedule = person.schedules.find((item) => item.weekday === weekday && item.active);
      if (!schedule || start.getTime() < localDate(date, schedule.startTime).getTime() || end.getTime() > localDate(date, schedule.endTime).getTime()) return false;
      if (person.breaks.some((item) => item.weekday === weekday && overlaps(start, end, localDate(date, item.startTime), localDate(date, item.endTime), buffer))) return false;
      if (person.leaves.some((item) => overlaps(start, end, item.startAt, item.endAt, buffer))) return false;
      if (person.appointments.some((item) => overlaps(start, end, item.startAt, item.endAt, buffer))) return false;
      return true;
    });

    if (eligible.length) result.push({ startAt: start.toISOString(), staffIds: eligible.map((person) => person.id) });
  }
  return result;
}

