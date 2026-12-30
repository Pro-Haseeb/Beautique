import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { consumeRateLimit } from "@/lib/rate-limit";

const schema = z.object({
  token: z.string().min(40).max(128),
  password: z.string().min(10).max(128),
  confirmPassword: z.string().min(10).max(128),
}).refine((value) => value.password === value.confirmPassword, { path: ["confirmPassword"], message: "Passwords do not match." });

class ResetLinkUnavailableError extends Error {}

export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || request.headers.get("x-real-ip")?.trim()
    || "unknown";
  if (!await consumeRateLimit(`password-reset:${ip}`, 5, 15 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many reset attempts. Try again later." }, { status: 429 });
  }
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid reset request." }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message || "Invalid reset request." }, { status: 400 });
  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
  const reset = await prisma.salonAdminPasswordReset.findFirst({
    where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
    select: { id: true, salonAdminId: true },
  });
  if (!reset) return NextResponse.json({ error: "This password reset link is invalid or expired." }, { status: 400 });
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  const usedAt = new Date();
  try {
    await prisma.$transaction(async (transaction) => {
      const claimed = await transaction.salonAdminPasswordReset.updateMany({
        where: { id: reset.id, usedAt: null, expiresAt: { gt: usedAt } },
        data: { usedAt },
      });
      if (claimed.count !== 1) throw new ResetLinkUnavailableError();
      const account = await transaction.salonAdmin.update({
        where: { id: reset.salonAdminId },
        data: { passwordHash, authVersion: { increment: 1 } },
        select: { userId: true },
      });
      await transaction.user.update({ where: { id: account.userId }, data: { passwordHash } });
      await transaction.salonAdminPasswordReset.updateMany({
        where: { salonAdminId: reset.salonAdminId, id: { not: reset.id }, usedAt: null },
        data: { usedAt },
      });
      await transaction.auditLog.create({
        data: { actor: reset.salonAdminId, action: "SALON_ADMIN_PASSWORD_RESET_COMPLETED", entity: "salonAdmin", entityId: reset.salonAdminId },
      });
    });
  } catch (error) {
    if (error instanceof ResetLinkUnavailableError) {
      return NextResponse.json({ error: "This password reset link is invalid or expired." }, { status: 400 });
    }
    throw error;
  }
  return NextResponse.json({ message: "Password reset complete. You can now sign in." });
}
