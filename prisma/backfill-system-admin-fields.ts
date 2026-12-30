import { loadEnvConfig } from "@next/env";
import { PrismaClient } from "@prisma/client";

loadEnvConfig(process.cwd());

const prisma = new PrismaClient();

async function backfill() {
  const [salons, accounts] = await Promise.all([
    prisma.$runCommandRaw({
      update: "Salon",
      updates: [{
        q: { archived: { $exists: false } },
        u: { $set: { archived: false } },
        multi: true,
      }],
    }),
    prisma.$runCommandRaw({
      update: "SalonAdmin",
      updates: [{
        q: { authVersion: { $exists: false } },
        u: { $set: { authVersion: 0 } },
        multi: true,
      }],
    }),
  ]);
  console.log(JSON.stringify({ salons, accounts }));
}

backfill()
  .catch((error: unknown) => {
    console.error("System Admin data backfill failed.", error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
