import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const demoImages = [
  "https://images.unsplash.com/photo-1560066984-138dadb4c035?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1487412947147-5cebf100ffc2?auto=format&fit=crop&w=900&q=80",
  "https://images.unsplash.com/photo-1604654894610-df63bc536371?auto=format&fit=crop&w=900&q=80",
];

export async function GET() {
  const services = await prisma.service.findMany({
    where: { active: true, category: { active: true } },
    include: { category: true },
    orderBy: { name: "asc" },
  });
  return NextResponse.json({
    data: services.map((service, index) => ({
      ...service,
      imageUrl: service.imageUrl || demoImages[index % demoImages.length],
    })),
  });
}
