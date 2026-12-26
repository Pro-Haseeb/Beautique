import "dotenv/config";

async function main(){
  const { PrismaClient }=await import("@prisma/client");
  const prisma=new PrismaClient();
  const counts={
    admins:await prisma.admin.count(),
    categories:await prisma.serviceCategory.count(),
    services:await prisma.service.count(),
    staff:await prisma.staff.count(),
  };
  console.log(JSON.stringify(counts));
  await prisma.$disconnect();
}
main();
