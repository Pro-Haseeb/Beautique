import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getActiveSystemAdmin } from "@/lib/admin-auth";

const salonIdSchema = z.string().regex(/^[a-f\d]{24}$/i);
const actionSchema = z.object({
  id: salonIdSchema,
  action: z.enum(["approve", "reject", "suspend", "reactivate", "archive", "unarchive"]),
  reason: z.string().trim().max(500).optional(),
}).superRefine((value, context) => {
  if ((value.action === "reject" || value.action === "suspend") && (!value.reason || value.reason.length < 3)) {
    context.addIssue({ code: "custom", path: ["reason"], message: "A reason of at least 3 characters is required." });
  }
});

export async function GET(request: NextRequest) {
  if (!await getActiveSystemAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const search = request.nextUrl.searchParams.get("search")?.trim();
  const status = request.nextUrl.searchParams.get("status")?.trim();
  const id = request.nextUrl.searchParams.get("id");
  if (status && !["PENDING", "APPROVED", "REJECTED", "SUSPENDED"].includes(status)) {
    return NextResponse.json({ error: "Invalid salon status" }, { status: 400 });
  }
  if (id) {
    if (!salonIdSchema.safeParse(id).success) return NextResponse.json({ error: "Invalid salon ID" }, { status: 400 });
    const salon = await prisma.salon.findUnique({
      where: { id },
      include: {
        settings: true,
        services: { include: { variations: true, category: { select: { name: true } } }, orderBy: { name: "asc" } },
        salonAdmins: { select: { id: true, name: true, email: true, active: true, createdAt: true } },
        registrationDecisions: {
          include: { admin: { select: { name: true, email: true } } },
          orderBy: { createdAt: "desc" },
        },
      },
    });
    return salon
      ? NextResponse.json({ data: salon }, { headers: { "Cache-Control": "private, no-store" } })
      : NextResponse.json({ error: "Salon not found" }, { status: 404 });
  }

  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || "1") || 1);
  const pageSize = 20;
  const archived = request.nextUrl.searchParams.get("archived") ?? "false";
  if (!["true", "false", "all"].includes(archived)) return NextResponse.json({ error: "Invalid archive filter" }, { status: 400 });
  const where: Prisma.SalonWhereInput = {
    ...( ["PENDING", "APPROVED", "REJECTED", "SUSPENDED"].includes(status ?? "")
      ? { status: status as "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED" }
      : {}),
    ...(archived === "true" ? { archived: true } : archived === "false" ? { archived: false } : {}),
    ...(search ? {
      OR: [
        { name: { contains: search, mode: "insensitive" } },
        { ownerName: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { phone: { contains: search } },
        { city: { contains: search, mode: "insensitive" } },
      ],
    } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.salon.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { _count: { select: { services: true, salonAdmins: true, appointments: true } } },
    }),
    prisma.salon.count({ where }),
  ]);
  return NextResponse.json({ data: items, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } }, { headers: { "Cache-Control": "private, no-store" } });
}

export async function PATCH(request: NextRequest) {
  const actor = await getActiveSystemAdmin();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid salon action" }, { status: 400 });
  }
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid salon action", details: parsed.error.flatten() }, { status: 400 });

  const existing = await prisma.salon.findUnique({ where: { id: parsed.data.id } });
  if (!existing) return NextResponse.json({ error: "Salon not found" }, { status: 404 });
  const { action, reason } = parsed.data;
  if ((action === "approve" || action === "reject") && existing.status !== "PENDING") {
    return NextResponse.json({ error: "Only pending registrations can receive an approval decision." }, { status: 409 });
  }
  if (existing.archived && !["unarchive"].includes(action)) {
    return NextResponse.json({ error: "Unarchive this salon before changing its status." }, { status: 409 });
  }
  if (action === "suspend" && existing.status !== "APPROVED") {
    return NextResponse.json({ error: "Only approved salons can be suspended." }, { status: 409 });
  }
  if (action === "reactivate" && existing.status !== "SUSPENDED") {
    return NextResponse.json({ error: "Only suspended salons can be reactivated." }, { status: 409 });
  }
  if (action === "archive" && existing.archived) {
    return NextResponse.json({ error: "Salon is already archived." }, { status: 409 });
  }
  if (action === "unarchive" && !existing.archived) {
    return NextResponse.json({ error: "Salon is not archived." }, { status: 409 });
  }

  const accountActive = action === "approve" || action === "reactivate"
    || (action === "unarchive" && existing.status === "APPROVED");
  const data: Prisma.SalonUpdateInput = action === "approve"
    ? { status: "APPROVED", active: true, rejectionReason: null, suspensionReason: null }
    : action === "reject"
      ? { status: "REJECTED", active: false, rejectionReason: reason || null }
      : action === "suspend"
        ? { status: "SUSPENDED", active: false, suspensionReason: reason || null }
        : action === "reactivate"
          ? { status: "APPROVED", active: true, suspensionReason: null }
          : action === "archive"
            ? { archived: true, archivedAt: new Date(), active: false }
            : { archived: false, archivedAt: null, active: accountActive };

  const salon = await prisma.$transaction(async (transaction) => {
    const updated = await transaction.salon.update({ where: { id: parsed.data.id }, data });
    await transaction.salonAdmin.updateMany({
      where: { salonId: updated.id },
      data: { active: accountActive, authVersion: { increment: 1 } },
    });
    await transaction.user.updateMany({ where: { salonId: updated.id, role: "SALON_ADMIN" }, data: { active: accountActive } });
    if (action === "approve" || action === "reject") {
      await transaction.registrationDecision.create({
        data: { salonId: updated.id, adminId: actor.id, decision: action === "approve" ? "APPROVED" : "REJECTED", reason: reason || null },
      });
    }
    await transaction.auditLog.create({
      data: { actor: actor.id, action: `SALON_${action.toUpperCase()}`, entity: "salon", entityId: updated.id },
    });
    return updated;
  });
  return NextResponse.json({ data: salon }, { headers: { "Cache-Control": "private, no-store" } });
}
