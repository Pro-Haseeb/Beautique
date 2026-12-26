import { AdminShell } from "@/components/admin-sidebar";

export default function AdminLayout({children}:{children:React.ReactNode}) {
 return <AdminShell>{children}</AdminShell>;
}
