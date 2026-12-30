import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getActiveSystemAdmin } from "@/lib/admin-auth";
import { defaultPlatformSettings } from "@/lib/platform-settings";

const settingsSchema = z.object({
  platformName: z.string().trim().min(2).max(80),
  logoUrl: z.string().trim().url().max(2048).refine((value) => /^https?:\/\//i.test(value)).optional().or(z.literal("")),
  tagline: z.string().trim().max(160),
  contactEmail: z.string().trim().email().max(254).optional().or(z.literal("")),
  contactNumber: z.string().trim().max(30).optional().or(z.literal("")),
  description: z.string().trim().max(2000),
  termsAndConditions: z.string().max(20000),
  privacyPolicy: z.string().max(20000),
  salonRegistrationsEnabled: z.boolean(),
});

export async function GET() {
  if (!await getActiveSystemAdmin()) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const data = await prisma.platformSettings.findUnique({ where: { key: "platform" } }) ?? defaultPlatformSettings;
  return NextResponse.json({ data });
}

export async function PATCH(request: NextRequest) {
  const actor = await getActiveSystemAdmin();
  if (!actor) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid platform settings" }, { status: 400 });
  }
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid platform settings", details: parsed.error.flatten() }, { status: 400 });
  const values = {
    ...parsed.data,
    logoUrl: parsed.data.logoUrl || null,
    contactEmail: parsed.data.contactEmail?.toLowerCase() || null,
    contactNumber: parsed.data.contactNumber || null,
  };
  const data = await prisma.platformSettings.upsert({
    where: { key: "platform" },
    create: { ...defaultPlatformSettings, ...values },
    update: values,
  });
  await prisma.auditLog.create({
    data: { actor: actor.id, action: "PLATFORM_SETTINGS_UPDATED", entity: "platformSettings", entityId: data.id },
  });
  return NextResponse.json({ data });
}
