import { Router } from 'express';
import prisma from '../../config/database';

const router = Router();

/**
 * Main analytics route used by the Super Admin dashboard
 */
router.get('/', async (req, res) => {
  try {
    const { range = 'month', startDate, endDate } = req.query;

    const getDate = (r: string) => {
      const now = new Date();
      const start = new Date();
      if (r === 'today') start.setHours(0, 0, 0, 0);
      else if (r === 'week') start.setDate(now.getDate() - 7);
      else if (r === 'month') { start.setDate(1); start.setHours(0, 0, 0, 0); }
      return start;
    };

    const start = startDate ? new Date(startDate as string) : getDate(range as string);
    const end = endDate ? new Date(endDate as string) : new Date();

    const [revenueData, ordersData, typeData] = await Promise.all([
      // Revenue by Day
      prisma.order.findMany({
        where: {
          createdAt: { gte: start, lte: end },
          status: { notIn: ['cancelled', 'rejected'] }
        },
        select: { createdAt: true, totalAmount: true, commissionAmount: true }
      }),
      // Orders by Restaurant
      prisma.order.groupBy({
        by: ['restaurantId'],
        where: { createdAt: { gte: start, lte: end } },
        _count: { id: true },
        take: 10
      }),
      // Revenue by Type
      prisma.order.groupBy({
        by: ['orderType'],
        where: { createdAt: { gte: start, lte: end }, status: { notIn: ['cancelled', 'rejected'] } },
        _sum: { totalAmount: true }
      })
    ]);

    // Format Revenue by Day
    const dayMap = revenueData.reduce((acc: any, o) => {
      const d = o.createdAt.toISOString().split('T')[0];
      if (!acc[d]) acc[d] = { date: d, revenue: 0, commission: 0 };
      acc[d].revenue += Number(o.totalAmount);
      acc[d].commission += Number(o.commissionAmount);
      return acc;
    }, {});

    // Get Restaurant names for ordersData
    const ordersByRestaurant = await Promise.all(ordersData.map(async (d) => {
      const r = await prisma.restaurant.findUnique({ where: { id: d.restaurantId }, select: { name: true } });
      return { name: r?.name || 'Unknown', orders: d._count.id };
    }));

    res.json({
      revenueByDay: Object.values(dayMap).sort((a: any, b: any) => a.date.localeCompare(b.date)),
      ordersByRestaurant,
      revenueByType: typeData.map(t => ({
        type: t.orderType.replace('_', ' ').toUpperCase(),
        revenue: Number(t._sum.totalAmount) || 0
      }))
    });
  } catch (error) {
    console.error('ANALYTICS_ERROR:', error);
    res.status(500).json({ error: 'Failed to load analytics', details: error instanceof Error ? error.message : String(error) });
  }
});

/**
 * Get platform-wide overview stats (legacy/extra)
 */
router.get('/overview', async (req, res) => {
  try {
    const totalRevenue = await prisma.order.aggregate({
      where: { status: 'completed' },
      _sum: { totalAmount: true }
    });

    const totalCommission = await prisma.commissionRecord.aggregate({
      _sum: { commissionAmount: true }
    });

    const [activeR, custC, ordC] = await Promise.all([
      prisma.restaurant.count({ where: { isActive: true } }),
      prisma.customer.count(),
      prisma.order.count()
    ]);

    res.json({
      success: true,
      stats: {
        totalRevenue: totalRevenue._sum.totalAmount || 0,
        totalCommission: totalCommission._sum.commissionAmount || 0,
        activeRestaurants: activeR,
        totalCustomers: custC,
        totalOrders: ordC
      }
    });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
