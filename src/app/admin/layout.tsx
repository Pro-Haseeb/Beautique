import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AdminShell } from "@/components/admin-sidebar";
import { getActiveAdmin } from "@/lib/admin-auth";

async function AuthorizedAdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getActiveAdmin();
  if (!user) redirect("/admin/login");
  return <AdminShell isSystemAdmin={user.role === "SYSTEM_ADMIN"}>{children}</AdminShell>;
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<main className="p-8 text-sm text-muted">Checking administrator access…</main>}><AuthorizedAdminLayout>{children}</AuthorizedAdminLayout></Suspense>;
}
