import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const [settings, hours] = await Promise.all([
    prisma.salonSettings.findFirst(),
    prisma.businessHours.findMany({ orderBy: { weekday: "asc" } }),
  ]);
  return NextResponse.json({
    data: {
      name: settings?.name ?? "Beautique",
      tagline: settings?.tagline ?? "Your Beauty, Your Way",
      description: settings?.description ?? "Beautique is a single-location salon with online appointment booking.",
      phone: settings?.phone ?? "",
      whatsapp: settings?.whatsapp ?? "",
      email: settings?.email ?? "",
      address: settings?.address ?? "",
      instagram: settings?.instagram ?? "",
      facebook: settings?.facebook ?? "",
      youtube: settings?.youtube ?? "",
      timezone: settings?.timezone ?? "Asia/Karachi",
      cancellationPolicy: settings?.cancellationPolicy ?? "Appointments can be cancelled before the configured notice period.",
      reschedulingPolicy: settings?.reschedulingPolicy ?? "Appointments can be rescheduled before the configured notice period when another time is available.",
      cancellationNoticeHours: settings?.cancellationNoticeHours ?? 24,
      autoApproval: settings?.autoApproval ?? true,
      hours,
    },
  });
}
