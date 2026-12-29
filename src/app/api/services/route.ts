import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const salonId = request.nextUrl.searchParams.get("salonId");
  if (salonId && !/^[a-f\d]{24}$/i.test(salonId)) {
    return NextResponse.json({ error: "Invalid salon" }, { status: 400 });
  }
  const services = await prisma.service.findMany({
    where: {
      active: true,
      salon: { status: "APPROVED", active: true },
      ...(salonId ? { salonId } : {}),
    },
    include: { category: true, salon: { select: { id: true, name: true, slug: true } } },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({
    data: services,
  });
}
