import { Router } from 'express';
import prisma from '../../config/database';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const { range = 'today' } = req.query;

    const getDateRange = (r: string) => {
      const now = new Date();
      const start = new Date();
      if (r === 'today') start.setHours(0, 0, 0, 0);
      else if (r === 'week') start.setDate(now.getDate() - 7);
      else if (r === 'month') { start.setDate(1); start.setHours(0, 0, 0, 0); }
      return { start, end: now };
    };

    const { start, end } = getDateRange(range as string);

    const [
      totalRestaurants, activeRestaurants, totalCustomers,
      allTimeComm, rangeComm, todayComm,
      totalOrders, todayOrders, rankings,
      recentOrders, orderTypes, pendingComm,
    ] = await Promise.all([
      prisma.restaurant.count(),
      prisma.restaurant.count({ where: { isActive: true } }),
      prisma.customer.count(),
      prisma.commissionRecord.aggregate({
        _sum: { commissionAmount: true, orderTotal: true },
      }),
      prisma.commissionRecord.aggregate({
        where: { createdAt: { gte: start, lte: end } },
        _sum: { commissionAmount: true, orderTotal: true },
        _count: true,
      }),
      prisma.commissionRecord.aggregate({
        where: { createdAt: { gte: new Date(new Date().setHours(0,0,0,0)) } },
        _sum: { commissionAmount: true, orderTotal: true },
        _count: true,
      }),
      prisma.order.count({ where: { status: { not: 'cancelled' } } }),
      prisma.order.count({
        where: {
          createdAt: { gte: new Date(new Date().setHours(0,0,0,0)) },
          status: { not: 'cancelled' },
        },
      }),
      prisma.commissionRecord.groupBy({
        by: ['restaurantId'],
        _sum: { orderTotal: true, commissionAmount: true },
        _count: true,
        orderBy: { _sum: { orderTotal: 'desc' } },
        take: 8,
      }),
      prisma.order.findMany({
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { select: { name: true, phone: true } },
          restaurant: { select: { name: true } },
        },
      }),
      prisma.order.groupBy({
        by: ['orderType'],
        _count: true,
        where: { status: { not: 'cancelled' } },
      }),
      prisma.commissionRecord.aggregate({
        where: { status: 'pending' },
        _sum: { commissionAmount: true },
      }),
    ]);

    // Get restaurant names for rankings
    const rankingsWithNames = await Promise.all(
      rankings.map(async (r) => {
        const rest = await prisma.restaurant.findUnique({
          where: { id: r.restaurantId },
          select: { name: true, rating: true },
        });
        return {
          restaurantId: r.restaurantId,
          restaurantName: rest?.name,
          rating: rest?.rating,
          totalOrders: r._count,
          totalRevenue: r._sum.orderTotal,
          totalCommission: r._sum.commissionAmount,
        };
      })
    );

    // Order trends (last 14 days)
    const fourteenDaysAgo = new Date();
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

    const recentOrdersForTrends = await prisma.order.findMany({
      where: {
        createdAt: { gte: fourteenDaysAgo },
        status: { notIn: ['cancelled', 'rejected'] },
      },
      select: {
        createdAt: true,
        totalAmount: true,
        commissionAmount: true,
      },
    });

    // Group by date in JS
    const trendsMap = recentOrdersForTrends.reduce((acc: any, o) => {
      const date = o.createdAt.toISOString().split('T')[0];
      if (!acc[date]) acc[date] = { date, revenue: 0, commission: 0 };
      acc[date].revenue += Number(o.totalAmount);
      acc[date].commission += Number(o.commissionAmount);
      return acc;
    }, {});

    const trendData = Object.values(trendsMap).sort((a: any, b: any) => 
      a.date.localeCompare(b.date)
    );

    res.json({
      platformStats: {
        totalRevenue: Number(allTimeComm._sum.orderTotal) || 0,
        totalCommissionEarned: Number(allTimeComm._sum.commissionAmount) || 0,
        totalOrders,
        totalRestaurants,
        activeRestaurants,
        totalCustomers,
        todayRevenue: Number(todayComm._sum.orderTotal) || 0,
        todayCommission: Number(todayComm._sum.commissionAmount) || 0,
        todayOrders,
        pendingCommissions: Number(pendingComm._sum.commissionAmount) || 0,
        rangeRevenue: Number(rangeComm._sum.orderTotal) || 0,
        rangeCommission: Number(rangeComm._sum.commissionAmount) || 0,
        rangeOrders: rangeComm._count || 0,
      },
      restaurantRankings: rankingsWithNames,
      recentOrders,
      orderTrends: trendData,
      orderTypeBreakdown: orderTypes.map(o => ({
        type: o.orderType,
        count: o._count,
      })),
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to load dashboard' });
  }
});

export default router;
