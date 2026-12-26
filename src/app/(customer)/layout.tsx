import { CustomerAssistantFab } from "@/components/customer-assistant-fab";
import { CustomerFooter } from "@/components/customer-footer";
import { CustomerNav } from "@/components/customer-nav";

export default function CustomerLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <><CustomerNav /><main>{children}</main><CustomerFooter /><CustomerAssistantFab /></>;
}
