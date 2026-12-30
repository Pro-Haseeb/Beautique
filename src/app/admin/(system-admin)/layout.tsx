import { redirect } from "next/navigation";
import { getActiveSystemAdmin } from "@/lib/admin-auth";

export default async function SystemAdminOnlyLayout({ children }: { children: React.ReactNode }) {
  if (!await getActiveSystemAdmin()) redirect("/admin");
  return children;
}
