import "next-auth";
import "next-auth/jwt";

declare module "next-auth" {
  interface User {
    role?: "SYSTEM_ADMIN" | "SALON_ADMIN" | "CUSTOMER";
    salonId?: string | null;
    authVersion?: number;
  }

  interface Session {
    user: {
      id: string;
      role: "SYSTEM_ADMIN" | "SALON_ADMIN" | "CUSTOMER";
      salonId: string | null;
      authVersion: number;
      name?: string | null;
      email?: string | null;
      image?: string | null;
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    role?: "SYSTEM_ADMIN" | "SALON_ADMIN" | "CUSTOMER";
    salonId?: string | null;
    authVersion?: number;
  }
}
