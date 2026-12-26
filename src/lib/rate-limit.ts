import { prisma } from "@/lib/prisma";

export async function consumeRateLimit(key: string, limit: number, windowMs: number) {
  const count = await prisma.aIUsage.count({
    where: { key, createdAt: { gte: new Date(Date.now() - windowMs) } },
  });
  if (count >= limit) return false;
  await prisma.aIUsage.create({ data: { key } });
  return true;
}

export function clientKey(request: Request, prefix: string) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  return `${prefix}:${ip}`;
}
