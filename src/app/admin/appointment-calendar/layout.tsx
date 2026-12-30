import { redirect } from "next/navigation";
import { getActiveAdmin } from "@/lib/admin-auth";

export default async function SalonAppointmentCalendarLayout({ children }: { children: React.ReactNode }) {
  const user = await getActiveAdmin();
  if (!user || user.role !== "SALON_ADMIN") redirect("/admin");
  return children;
}
