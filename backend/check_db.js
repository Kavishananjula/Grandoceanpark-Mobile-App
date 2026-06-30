const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

async function check() {
  try {
    const counts = await prisma.restaurant.count();
    const actives = await prisma.restaurant.findMany({
      where: { isActive: true },
      select: { id: true, name: true, isActive: true }
    });
    console.log('Total Restaurants:', counts);
    console.log('Active Restaurants:', JSON.stringify(actives, null, 2));
  } catch (e) {
    console.error('DB Error:', e);
  } finally {
    await prisma.$disconnect();
  }
}

check();
