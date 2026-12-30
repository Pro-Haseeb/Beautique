import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getActiveSystemAdmin } from "@/lib/admin-auth";

export async function GET(request: NextRequest) {
  if (!await getActiveSystemAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || "1") || 1);
  const pageSize = 20;
  const [data, total] = await Promise.all([
    prisma.registrationDecision.findMany({
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: {
        salon: { select: { id: true, name: true, email: true, status: true } },
        admin: { select: { name: true, email: true } },
      },
    }),
    prisma.registrationDecision.count(),
  ]);
  return NextResponse.json({ data, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
}
