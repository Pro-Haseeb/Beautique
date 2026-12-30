import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const email = String(credentials.email ?? "").trim().toLowerCase();
        const password = String(credentials.password ?? "");
        if (!email || !password) return null;
        const recentFailures = await prisma.loginAttempt.count({
          where: { email, success: false, createdAt: { gte: new Date(Date.now() - 15 * 60 * 1000) } },
        });
        if (recentFailures >= 5) return null;
        const admin = await prisma.admin.findUnique({ where: { email } });
        if (admin?.active && admin.role === "SYSTEM_ADMIN" && await bcrypt.compare(password, admin.passwordHash)) {
          await prisma.loginAttempt.create({ data: { email, ip: "unknown", success: true } });
          return { id: admin.id, name: admin.name, email: admin.email, role: "SYSTEM_ADMIN", salonId: null, authVersion: 0 };
        }
        const salonAdmin = await prisma.salonAdmin.findUnique({
          where: { email },
          include: { salon: true },
        });
        const linkedUser = salonAdmin
          ? await prisma.user.findUnique({ where: { id: salonAdmin.userId } })
          : null;
        if (!salonAdmin?.active || !(await bcrypt.compare(password, salonAdmin.passwordHash))) {
          await prisma.loginAttempt.create({ data: { email, ip: "unknown", success: false } });
          return null;
        }
        if (!linkedUser?.active || linkedUser.role !== "SALON_ADMIN" || linkedUser.salonId !== salonAdmin.salonId
          || !salonAdmin.salon.active || salonAdmin.salon.archived || salonAdmin.salon.status !== "APPROVED") {
          await prisma.loginAttempt.create({ data: { email, ip: "unknown", success: false } });
          return null;
        }
        await prisma.loginAttempt.create({ data: { email, ip: "unknown", success: true } });
        return { id: salonAdmin.id, name: salonAdmin.name, email: salonAdmin.email, role: "SALON_ADMIN", salonId: salonAdmin.salonId, authVersion: salonAdmin.authVersion };
      },
    }),
  ],
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        const identity = user as typeof user & { role?: string; salonId?: string | null; authVersion?: number };
        token.role = identity.role;
        token.salonId = identity.salonId ?? null;
        token.authVersion = identity.authVersion ?? 0;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.sub ?? "");
        session.user.role = token.role === "SYSTEM_ADMIN" || token.role === "SALON_ADMIN" || token.role === "CUSTOMER"
          ? token.role
          : "CUSTOMER";
        session.user.salonId = typeof token.salonId === "string" ? token.salonId : null;
        session.user.authVersion = typeof token.authVersion === "number" ? token.authVersion : 0;
      }
      return session;
    },
    authorized({ auth: session, request }) {
      if (!request.nextUrl.pathname.startsWith("/admin") || request.nextUrl.pathname === "/admin/login") return true;
      return session?.user?.role === "SYSTEM_ADMIN" || session?.user?.role === "SALON_ADMIN";
    },
  },
  pages: { signIn: "/admin/login" },
});
