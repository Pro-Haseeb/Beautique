import { prisma } from "@/lib/prisma";

export const defaultPlatformSettings = {
  key: "platform",
  platformName: "Beautique",
  logoUrl: null,
  tagline: "Your Beauty, Your Way",
  contactEmail: null,
  contactNumber: null,
  description: "A trusted platform for salon discovery and appointment booking.",
  termsAndConditions: "",
  privacyPolicy: "",
  salonRegistrationsEnabled: true,
};

export async function getPlatformSettings() {
  const settings = await prisma.platformSettings.findUnique({ where: { key: "platform" } });
  return settings ?? defaultPlatformSettings;
}
