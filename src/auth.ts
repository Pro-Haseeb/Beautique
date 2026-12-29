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
        if (admin?.active && await bcrypt.compare(password, admin.passwordHash)) {
          await prisma.loginAttempt.create({ data: { email, ip: "unknown", success: true } });
          return { id: admin.id, name: admin.name, email: admin.email, role: "SYSTEM_ADMIN", salonId: null };
        }
        const salonAdmin = await prisma.salonAdmin.findUnique({
          where: { email },
          include: { salon: true },
        });
        if (!salonAdmin?.active || !(await bcrypt.compare(password, salonAdmin.passwordHash))) {
          await prisma.loginAttempt.create({ data: { email, ip: "unknown", success: false } });
          return null;
        }
        if (!salonAdmin.salon.active || salonAdmin.salon.status !== "APPROVED") {
          await prisma.loginAttempt.create({ data: { email, ip: "unknown", success: false } });
          return null;
        }
        await prisma.loginAttempt.create({ data: { email, ip: "unknown", success: true } });
        return { id: salonAdmin.id, name: salonAdmin.name, email: salonAdmin.email, role: "SALON_ADMIN", salonId: salonAdmin.salonId };
      },
    }),
  ],
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        const identity = user as typeof user & { role?: string; salonId?: string | null };
        token.role = identity.role;
        token.salonId = identity.salonId ?? null;
      }
      return token;
    },
    session({ session, token }) {
      if (session.user) {
        session.user.id = String(token.sub ?? "");
        session.user.role = typeof token.role === "string" ? token.role : "SYSTEM_ADMIN";
        session.user.salonId = typeof token.salonId === "string" ? token.salonId : null;
      }
      return session;
    },
    authorized({ auth: session, request }) {
      if (!request.nextUrl.pathname.startsWith("/admin") || request.nextUrl.pathname === "/admin/login") return true;
      return !!session;
    },
  },
  pages: { signIn: "/admin/login" },
});
