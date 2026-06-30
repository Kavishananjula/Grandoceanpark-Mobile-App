import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: 'desc' },
    take: 10,
    include: { restaurant: true }
  });
  
  console.log("Recent Orders:");
  orders.forEach(o => {
    console.log(`- ID: ${o.id}, Number: ${o.orderNumber}, Restaurant: ${o.restaurant.name} (${o.restaurantId}), CreatedAt: ${o.createdAt.toISOString()}`);
  });

  const admins = await prisma.restaurantAdmin.findMany({
    include: { restaurant: true }
  });
  console.log("\nAdmins:");
  admins.forEach(a => {
    console.log(`- ${a.email} -> ${a.restaurant.name} (${a.restaurantId})`);
  });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
