import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { defaultSalonWorkingDays } from "@/lib/scheduling";
import { serviceCategories } from "@/lib/service-categories";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const search = url.searchParams.get("search")?.trim();
  const city = url.searchParams.get("city")?.trim();

  const salons = await prisma.salon.findMany({
    where: {
      status: "APPROVED",
      active: true,
      ...(search ? { OR: [{ name: { contains: search, mode: "insensitive" } }, { address: { contains: search, mode: "insensitive" } }] } : {}),
      ...(city ? { city: { contains: city, mode: "insensitive" } } : {}),
    },
    include: {
      services: { where: { active: true }, select: { serviceCategory: true } },
      settings: true,
    },
    orderBy: { name: "asc" },
  });

  return NextResponse.json({
    data: salons.map((salon) => ({
      id: salon.id,
      name: salon.name,
      slug: salon.slug,
      address: salon.address,
      city: salon.city,
      phone: salon.phone,
      description: salon.description,
      logoUrl: salon.logoUrl,
      coverImageUrl: salon.coverImageUrl,
      openTime: salon.settings[0]?.openTime ?? "11:00",
      closeTime: salon.settings[0]?.closeTime ?? "23:00",
      workingDays: salon.settings[0]?.workingDays.length ? salon.settings[0].workingDays : defaultSalonWorkingDays,
      categories: serviceCategories
        .filter((category) => salon.services.some((service) => service.serviceCategory === category.value))
        .map((category) => ({ id: category.value, name: category.label })),
    })),
  });
}
