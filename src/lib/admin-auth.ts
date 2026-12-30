import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function getActiveAdmin() {
  const session = await auth();
  const user = session?.user;
  if (!user?.id) return null;

  if (user.role === "SYSTEM_ADMIN") {
    const admin = await prisma.admin.findUnique({
      where: { id: user.id },
      select: { active: true, role: true },
    });
    return admin?.active && admin.role === "SYSTEM_ADMIN" ? user : null;
  }

  if (user.role === "SALON_ADMIN" && user.salonId) {
    const account = await prisma.salonAdmin.findUnique({
      where: { id: user.id },
      select: {
        active: true,
        authVersion: true,
        salonId: true,
        userId: true,
        salon: { select: { active: true, archived: true, status: true } },
      },
    });
    if (!account?.active || account.salonId !== user.salonId
      || account.authVersion !== user.authVersion
      || !account.salon.active || account.salon.archived || account.salon.status !== "APPROVED") return null;

    const linkedUser = await prisma.user.findUnique({
      where: { id: account.userId },
      select: { active: true, role: true, salonId: true },
    });
    return linkedUser?.active && linkedUser.role === "SALON_ADMIN" && linkedUser.salonId === account.salonId
      ? user
      : null;
  }

  return null;
}

export async function getActiveSystemAdmin() {
  const user = await getActiveAdmin();
  return user?.role === "SYSTEM_ADMIN" ? user : null;
}
