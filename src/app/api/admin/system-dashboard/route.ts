import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveSystemAdmin } from "@/lib/admin-auth";

export async function GET() {
  if (!await getActiveSystemAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const [totalSalons, activeSalons, pendingRegistrations, rejectedRegistrations, suspendedSalons,
    totalComplaints, pendingComplaints, unresolvedComplaints, recentSalons, recentComplaints] = await Promise.all([
    prisma.salon.count(),
    prisma.salon.count({ where: { status: "APPROVED", active: true, archived: false } }),
    prisma.salon.count({ where: { status: "PENDING", archived: false } }),
    prisma.salon.count({ where: { status: "REJECTED", archived: false } }),
    prisma.salon.count({ where: { status: "SUSPENDED", archived: false } }),
    prisma.complaint.count(),
    prisma.complaint.count({ where: { archived: false, status: "NEW" } }),
    prisma.complaint.count({ where: { archived: false, status: { in: ["NEW", "UNDER_REVIEW"] } } }),
    prisma.salon.findMany({
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, ownerName: true, email: true, status: true, createdAt: true },
    }),
    prisma.complaint.findMany({
      where: { archived: false },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, reference: true, name: true, email: true, subject: true, status: true, isRead: true, createdAt: true },
    }),
  ]);
  return NextResponse.json({
    data: {
      totalSalons,
      activeSalons,
      pendingRegistrations,
      rejectedRegistrations,
      suspendedSalons,
      totalComplaints,
      pendingComplaints,
      unresolvedComplaints,
      recentSalons,
      recentComplaints,
    },
  }, { headers: { "Cache-Control": "private, no-store" } });
}
