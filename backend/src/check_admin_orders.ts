import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const admins = await prisma.restaurantAdmin.findMany({
    include: { restaurant: true }
  });

  for (const admin of admins) {
    const restaurantId = admin.restaurantId;
    const orders = await prisma.order.findMany({
      where: { restaurantId },
      orderBy: { createdAt: 'desc' },
      take: 5
    });
    
    console.log(`\nOrders for Admin ${admin.email} (Restaurant: ${admin.restaurant.name}, ID: ${restaurantId}):`);
    if (orders.length === 0) {
      console.log("  No orders found.");
    } else {
      orders.forEach(o => {
        console.log(`  - ID: ${o.id}, Number: ${o.orderNumber}, Status: ${o.status}, Created: ${o.createdAt.toISOString()}`);
      });
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
