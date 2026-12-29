import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

async function requireSystemAdmin() {
  const session = await auth();
  if (session?.user?.role !== "SYSTEM_ADMIN") return null;
  return session.user;
}

export async function GET(request: NextRequest) {
  const actor = await requireSystemAdmin();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const status = request.nextUrl.searchParams.get("status")?.trim();
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || "1"));
  const pageSize = 20;
  const allowedStatus = ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"].includes(status ?? "");
  const where = {
    ...(allowedStatus ? { status: status as "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED" } : {}),
    ...(search ? { OR: [{ name: { contains: search, mode: "insensitive" as const } }, { email: { contains: search, mode: "insensitive" as const } }, { city: { contains: search, mode: "insensitive" as const } }] } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.salon.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.salon.count({ where }),
  ]);
  return NextResponse.json({ data: items, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } });
}

const actionSchema = z.object({
  id: z.string(),
  action: z.enum(["approve", "reject", "suspend", "reactivate"]),
  reason: z.string().trim().max(500).optional(),
});

export async function PATCH(request: NextRequest) {
  const actor = await requireSystemAdmin();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const parsed = actionSchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ error: "Invalid salon action" }, { status: 400 });

  const data = parsed.data.action === "approve"
    ? { status: "APPROVED" as const, active: true, rejectionReason: null, suspensionReason: null }
    : parsed.data.action === "reject"
      ? { status: "REJECTED" as const, active: false, rejectionReason: parsed.data.reason || null }
      : parsed.data.action === "suspend"
        ? { status: "SUSPENDED" as const, active: false, suspensionReason: parsed.data.reason || null }
        : { status: "APPROVED" as const, active: true, suspensionReason: null };

  const salon = await prisma.$transaction(async (tx) => {
    const updated = await tx.salon.update({ where: { id: parsed.data.id }, data });
    await tx.salonAdmin.updateMany({ where: { salonId: updated.id }, data: { active: data.active } });
    await tx.user.updateMany({ where: { salonId: updated.id, role: "SALON_ADMIN" }, data: { active: data.active } });
    await tx.auditLog.create({
      data: { actor: actor.id, action: `SALON_${parsed.data.action.toUpperCase()}`, entity: "salon", entityId: updated.id },
    });
    return updated;
  });
  return NextResponse.json({ data: salon });
}
