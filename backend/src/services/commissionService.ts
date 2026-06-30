import prisma from '../config/database';

export const commissionService = {
  
  async recordCommission(data: {
    restaurantId: string;
    orderId: string;
    orderTotal: number;
    commissionRate: number;
    commissionAmount: number;
    restaurantEarning: number;
  }) {
    const now = new Date();
    return prisma.commissionRecord.create({
      data: {
        ...data,
        periodMonth: now.getMonth() + 1,
        periodYear: now.getFullYear(),
        status: 'pending',
      },
    });
  },
  
  async getRestaurantSummary(restaurantId: string, month?: number, year?: number) {
    const where: any = { restaurantId };
    if (month && year) {
      where.periodMonth = month;
      where.periodYear = year;
    }
    
    const records = await prisma.commissionRecord.findMany({ where });
    
    return {
      totalOrderRevenue: records.reduce((s, r) => s + Number(r.orderTotal), 0),
      totalCommission: records.reduce((s, r) => s + Number(r.commissionAmount), 0),
      totalRestaurantEarning: records.reduce((s, r) => s + Number(r.restaurantEarning), 0),
      orderCount: records.length,
      records,
    };
  },
  
  async getPlatformSummary(month?: number, year?: number) {
    const where: any = {};
    if (month && year) {
      where.periodMonth = month;
      where.periodYear = year;
    }
    
    const records = await prisma.commissionRecord.findMany({ where });
    
    return {
      totalRevenue: records.reduce((s, r) => s + Number(r.orderTotal), 0),
      totalCommissionEarned: records.reduce((s, r) => s + Number(r.commissionAmount), 0),
      totalRestaurantPayouts: records.reduce((s, r) => s + Number(r.restaurantEarning), 0),
      orderCount: records.length,
    };
  },
};
