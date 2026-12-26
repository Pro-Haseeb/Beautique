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
        if (!admin?.active || !(await bcrypt.compare(password, admin.passwordHash))) {
          await prisma.loginAttempt.create({ data: { email, ip: "unknown", success: false } });
          return null;
        }
        await prisma.loginAttempt.create({ data: { email, ip: "unknown", success: true } });
        return { id: admin.id, name: admin.name, email: admin.email };
      },
    }),
  ],
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  callbacks: {
    authorized({ auth: session, request }) {
      if (!request.nextUrl.pathname.startsWith("/admin") || request.nextUrl.pathname === "/admin/login") return true;
      return !!session;
    },
  },
  pages: { signIn: "/admin/login" },
});
