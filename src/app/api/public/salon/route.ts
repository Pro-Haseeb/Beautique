import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { defaultSalonWorkingDays } from "@/lib/scheduling";

const weekdays = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"];

export async function GET(request: NextRequest) {
  const requestedSalonId = request.nextUrl.searchParams.get("salonId");
  if (requestedSalonId && !/^[a-f\d]{24}$/i.test(requestedSalonId)) {
    return NextResponse.json({ error: "Invalid salon" }, { status: 400 });
  }
  const salon = requestedSalonId
    ? await prisma.salon.findFirst({ where: { id: requestedSalonId, status: "APPROVED", active: true }, include: { settings: true } })
    : await prisma.salon.findFirst({ where: { slug: "beautique", status: "APPROVED", active: true }, include: { settings: true } });
  if (requestedSalonId && !salon) return NextResponse.json({ error: "Salon not found" }, { status: 404 });

  const settings = salon?.settings[0] ?? await prisma.salonSettings.findFirst();
  const workingDays = settings?.workingDays.length ? settings.workingDays : defaultSalonWorkingDays;
  const hours = weekdays.map((weekday) => ({
    weekday,
    isClosed: !workingDays.includes(weekday) || settings?.weeklyHolidays.includes(weekday) === true,
    openTime: settings?.openTime ?? "11:00",
    closeTime: settings?.closeTime ?? "23:00",
  }));
  return NextResponse.json({
    data: {
      id: salon?.id ?? settings?.salonId ?? null,
      name: salon?.name ?? settings?.name ?? "Beautique",
      tagline: settings?.tagline ?? "Your Beauty, Your Way",
      description: salon?.description ?? settings?.description ?? "Beautique is a salon with online appointment booking.",
      phone: salon?.phone ?? settings?.phone ?? "",
      whatsapp: settings?.whatsapp ?? "",
      email: salon?.email ?? settings?.email ?? "",
      address: salon?.address ?? settings?.address ?? "",
      instagram: settings?.instagram ?? "",
      facebook: settings?.facebook ?? "",
      youtube: settings?.youtube ?? "",
      timezone: settings?.timezone ?? "Asia/Karachi",
      cancellationPolicy: settings?.cancellationPolicy ?? "Appointments can be cancelled before the configured notice period.",
      reschedulingPolicy: settings?.reschedulingPolicy ?? "Appointments can be rescheduled before the configured notice period when another time is available.",
      cancellationNoticeHours: settings?.cancellationNoticeHours ?? 24,
      autoApproval: settings?.autoApproval ?? true,
      hours,
      openTime: settings?.openTime ?? "11:00",
      closeTime: settings?.closeTime ?? "23:00",
    },
  });
}
