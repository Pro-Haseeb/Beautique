import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

const schema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(10).max(128),
  confirmPassword: z.string().min(10).max(128),
}).refine((value) => value.newPassword === value.confirmPassword, {
  path: ["confirmPassword"],
  message: "New passwords do not match.",
});

export async function POST(request: Request) {
  const session = await auth();
  if (session?.user?.role !== "SALON_ADMIN" || !session.user.id || !session.user.salonId) {
    return NextResponse.json({ error: "Salon admin authentication required." }, { status: 401 });
  }

  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return NextResponse.json({ error: "Enter a valid current and new password." }, { status: 400 });
  }
  const parsed = schema.safeParse(requestBody);
  if (!parsed.success) {
    return NextResponse.json({ error: "Enter a valid current and new password." }, { status: 400 });
  }
  if (parsed.data.currentPassword === parsed.data.newPassword) {
    return NextResponse.json({ error: "Choose a new password different from your current one." }, { status: 400 });
  }

  const admin = await prisma.salonAdmin.findFirst({
    where: { id: session.user.id, salonId: session.user.salonId, active: true },
    select: { id: true, userId: true, passwordHash: true },
  });
  if (!admin) {
    return NextResponse.json({ error: "Salon admin account is unavailable." }, { status: 401 });
  }
  if (!await bcrypt.compare(parsed.data.currentPassword, admin.passwordHash)) {
    return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await prisma.$transaction(async (transaction) => {
    await transaction.salonAdmin.update({
      where: { id: admin.id },
      data: { passwordHash },
    });
    await transaction.user.update({
      where: { id: admin.userId },
      data: { passwordHash },
    });
  });

  return NextResponse.json({ message: "Password updated successfully." });
}
