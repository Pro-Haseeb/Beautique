import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  if (!(await auth())?.user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const customers = await prisma.customer.findMany({ orderBy: { name: "asc" }, include: { appointments: { select: { status: true, totalPrice: true } } } });
  const lines = ["publicCode,name,phone,email,archived,completedVisits,recordedSpendPkr"];
  for (const customer of customers) {
    const completed = customer.appointments.filter((item) => item.status === "COMPLETED");
    const spend = completed.reduce((sum, item) => sum + item.totalPrice, 0);
    lines.push([customer.publicCode ?? "", customer.name, customer.phone, customer.email ?? "", customer.archived, completed.length, spend].map((value) => `"${String(value).replaceAll('"', '""')}"`).join(","));
  }
  return new NextResponse(lines.join("\n"), { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=beautique-customers.csv" } });
}
