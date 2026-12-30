import { randomBytes, createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getActiveSystemAdmin } from "@/lib/admin-auth";

const updateSchema = z.object({
  id: z.string().regex(/^[a-f\d]{24}$/i),
  action: z.enum(["activate", "deactivate", "initiate-reset"]),
});
const privateHeaders = { headers: { "Cache-Control": "private, no-store" } };

export async function GET(request: NextRequest) {
  if (!await getActiveSystemAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const search = request.nextUrl.searchParams.get("search")?.trim();
  const status = request.nextUrl.searchParams.get("status") ?? "ALL";
  if (!["ALL", "ACTIVE", "INACTIVE"].includes(status)) return NextResponse.json({ error: "Invalid account status" }, { status: 400 });
  if (search && search.length > 200) return NextResponse.json({ error: "Search text is too long" }, { status: 400 });
  const page = Math.max(1, Number(request.nextUrl.searchParams.get("page") || "1") || 1);
  const pageSize = 20;
  const where = {
    ...(status === "ACTIVE" ? { active: true } : status === "INACTIVE" ? { active: false } : {}),
    ...(search ? {
      OR: [
        { name: { contains: search, mode: "insensitive" as const } },
        { email: { contains: search, mode: "insensitive" as const } },
        { salon: { is: { name: { contains: search, mode: "insensitive" as const } } } },
      ],
    } : {}),
  };
  const [data, total] = await Promise.all([
    prisma.salonAdmin.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
      select: {
        id: true,
        salonId: true,
        name: true,
        email: true,
        active: true,
        createdAt: true,
        updatedAt: true,
        salon: { select: { id: true, name: true, slug: true, status: true, active: true, archived: true } },
      },
    }),
    prisma.salonAdmin.count({ where }),
  ]);
  return NextResponse.json({ data, pagination: { page, pageSize, total, pages: Math.ceil(total / pageSize) } }, privateHeaders);
}

export async function PATCH(request: NextRequest) {
  const actor = await getActiveSystemAdmin();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid account action" }, { status: 400 });
  }
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid account action", details: parsed.error.flatten() }, { status: 400 });
  const account = await prisma.salonAdmin.findUnique({
    where: { id: parsed.data.id },
    select: { id: true, userId: true, salonId: true, active: true, email: true, salon: { select: { active: true, archived: true, status: true } } },
  });
  if (!account) return NextResponse.json({ error: "Salon account not found" }, { status: 404 });

  if (parsed.data.action === "initiate-reset") {
    const rawToken = randomBytes(32).toString("base64url");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
    await prisma.$transaction([
      prisma.salonAdminPasswordReset.updateMany({
        where: { salonAdminId: account.id, usedAt: null },
        data: { usedAt: new Date() },
      }),
      prisma.salonAdminPasswordReset.create({ data: { salonAdminId: account.id, tokenHash, expiresAt } }),
      prisma.auditLog.create({ data: { actor: actor.id, action: "SALON_ADMIN_PASSWORD_RESET_INITIATED", entity: "salonAdmin", entityId: account.id } }),
    ]);
    const resetUrl = new URL("/salon-account-password-reset", request.nextUrl.origin);
    resetUrl.searchParams.set("token", rawToken);
    return NextResponse.json({ data: { resetUrl: resetUrl.toString(), expiresAt } }, privateHeaders);
  }

  const active = parsed.data.action === "activate";
  if (active && (!account.salon.active || account.salon.archived || account.salon.status !== "APPROVED")) {
    return NextResponse.json({ error: "Approve and activate the salon before activating its account." }, { status: 409 });
  }
  await prisma.$transaction([
    prisma.salonAdmin.update({ where: { id: account.id }, data: { active, authVersion: { increment: 1 } } }),
    prisma.user.update({ where: { id: account.userId }, data: { active } }),
    prisma.auditLog.create({
      data: {
        actor: actor.id,
        action: active ? "SALON_ADMIN_ACTIVATED" : "SALON_ADMIN_DEACTIVATED",
        entity: "salonAdmin",
        entityId: account.id,
      },
    }),
  ]);
  return NextResponse.json({ data: { id: account.id, email: account.email, active } }, privateHeaders);
}
