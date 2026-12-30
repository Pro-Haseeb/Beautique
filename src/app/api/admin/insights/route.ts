import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveAdmin } from "@/lib/admin-auth";

export async function GET() {
  const user = await getActiveAdmin();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "SALON_ADMIN" || !user.salonId) return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  const since = new Date(Date.now() - 30 * 86400000);
  const appointments = await prisma.appointment.findMany({
    where: { salonId: user.salonId, startAt: { gte: since } },
    include: { services: true },
  });
  const completed = appointments.filter((item) => item.status === "COMPLETED");
  const cancelled = appointments.filter((item) => item.status === "CANCELLED").length;
  const serviceCounts = new Map<string, number>();
  for (const appointment of appointments) {
    for (const service of appointment.services) serviceCounts.set(service.nameSnapshot, (serviceCounts.get(service.nameSnapshot) ?? 0) + 1);
  }
  const popular = [...serviceCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([name, count]) => ({ name, count }));
  const lowDemand = [...serviceCounts.entries()].sort((a, b) => a[1] - b[1]).slice(0, 3).map(([name, count]) => ({ name, count }));
  const hours = new Map<number, number>();
  for (const appointment of appointments) {
    const hour = new Date(appointment.startAt.getTime() + 5 * 3600000).getUTCHours();
    hours.set(hour, (hours.get(hour) ?? 0) + 1);
  }
  const peakHours = [...hours.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([hour, count]) => ({ hour, count }));
  const staffLoads = await prisma.appointment.groupBy({
    by: ["staffId"],
    where: { salonId: user.salonId, startAt: { gte: since }, status: { in: ["PENDING", "CONFIRMED", "IN_PROGRESS", "COMPLETED"] } },
    _count: { _all: true },
  });
  const statistics = {
    window: "Last 30 days",
    appointments: appointments.length,
    completed: completed.length,
    cancelled,
    cancellationRate: appointments.length ? Math.round((cancelled / appointments.length) * 100) : 0,
    recordedRevenuePkr: completed.reduce((sum, item) => sum + item.totalPrice, 0),
    popular,
    lowDemand,
    peakHours,
    staffBookingCounts: staffLoads.map((item, index) => ({ label: `Staff ${index + 1}`, bookings: item._count._all })),
  };

  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    return NextResponse.json({ data: { statistics, narrative: null, label: "Database calculation. AI narrative is unavailable until OpenRouter is configured." } });
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.OPENROUTER_MODEL?.trim() || "prime-intellect/intellect-4:free",
        temperature: 0.3,
        max_tokens: 500,
        messages: [{
          role: "system",
          content: "You interpret anonymised salon statistics. Do not invent numbers. Label every recommendation as a suggestion. Do not request or infer personal data.",
        }, {
          role: "user",
          content: JSON.stringify(statistics),
        }],
      }),
      signal: controller.signal,
    });
    if (!response.ok) return NextResponse.json({ data: { statistics, narrative: null, label: "Statistics are calculated from the database. The AI narrative could not be generated." } });
    const payload = await response.json();
    const narrative = typeof payload?.choices?.[0]?.message?.content === "string" ? payload.choices[0].message.content : null;
    return NextResponse.json({ data: { statistics, narrative, label: "AI suggestion based only on the calculated statistics above." } });
  } catch {
    return NextResponse.json({ data: { statistics, narrative: null, label: "Statistics are calculated from the database. The AI narrative timed out." } });
  } finally {
    clearTimeout(timeout);
  }
}
