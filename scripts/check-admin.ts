async function main(){
  await import("dotenv/config");
  const { PrismaClient } = await import("@prisma/client");
  const prisma = new PrismaClient();
  console.log("activeAdmins=" + await prisma.admin.count({ where: { active: true } }));
  await prisma.$disconnect();
}
main();
