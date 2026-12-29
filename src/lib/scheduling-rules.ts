import type { SalonSettings } from "@prisma/client";

const weekdays = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"] as const;
export const salonWeekdays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"] as const;
export const defaultSalonWorkingDays: readonly string[] = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];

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

export function isDatabaseConflict(error: unknown) {
  return error instanceof Error
    && "code" in error
    && (error.code === "P2034" || error.code === "P2002");
}

export function validDateKey(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(Date.UTC(year, month - 1, day));
  return value.getUTCFullYear() === year && value.getUTCMonth() === month - 1 && value.getUTCDate() === day;
}

export function fitsSalonSchedule(
  date: string,
  start: Date,
  durationMin: number,
  settings?: Pick<SalonSettings, "openTime" | "closeTime" | "workingDays" | "weeklyHolidays" | "specialClosureDates" | "slotIntervalMin"> | null,
) {
  if (!validDateKey(date) || !Number.isInteger(durationMin) || durationMin <= 0) return false;
  if (settings?.specialClosureDates.includes(date)) return false;

  const [year, month, day] = date.split("-").map(Number);
  const weekday = weekdays[new Date(Date.UTC(year, month - 1, day)).getUTCDay()];
  const workingDays = settings?.workingDays.length ? settings.workingDays : defaultSalonWorkingDays;
  if (!workingDays.includes(weekday) || settings?.weeklyHolidays.includes(weekday)) return false;

  const openMinutes = timeMinutes(settings?.openTime || "11:00");
  const closeMinutes = timeMinutes(settings?.closeTime || "23:00");
  const localStart = karachiMinutes(start);
  const startDate = new Date(start.getTime() + 5 * 3600000).toISOString().slice(0, 10);
  const interval = settings?.slotIntervalMin ?? 15;
  if (![15, 30, 60].includes(interval)) return false;
  return startDate === date
    && localStart >= openMinutes
    && localStart + durationMin <= closeMinutes
    && (localStart - openMinutes) % interval === 0;
}
