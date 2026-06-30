import { Router } from 'express';
import prisma from '../../config/database';

const router = Router();

router.get('/', async (req, res) => {
  try {
    const { range, startDate, endDate, status, type, restaurantId, limit = '200' } = req.query;

    const getDate = (r: string) => {
      const now = new Date(); const start = new Date();
      if (r === 'today') start.setHours(0, 0, 0, 0);
      else if (r === 'week') start.setDate(now.getDate() - 7);
      else if (r === 'month') { start.setDate(1); start.setHours(0, 0, 0, 0); }
      return start;
    };

    const where: any = {
      createdAt: {
        gte: startDate ? new Date(startDate as string) : getDate(range as string || 'today'),
        lte: endDate ? new Date(endDate as string) : new Date(),
      },
    };
    if (status && status !== 'all') where.status = status;
    if (type && type !== 'all') where.orderType = type;
    if (restaurantId && restaurantId !== 'all') where.restaurantId = restaurantId;

    const orders = await prisma.order.findMany({
      where,
      include: {
        customer: { select: { name: true, phone: true } },
        restaurant: { select: { name: true } },
        items: true,
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string),
    });

    res.json({ orders });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get orders' });
  }
});

router.get('/stats', async (req, res) => {
  try {
    const { range, startDate, endDate } = req.query;

    const getDate = (r: string) => {
      const now = new Date(); const start = new Date();
      if (r === 'today') start.setHours(0, 0, 0, 0);
      else if (r === 'week') start.setDate(now.getDate() - 7);
      else if (r === 'month') { start.setDate(1); start.setHours(0, 0, 0, 0); }
      return start;
    };

    const where: any = {
      createdAt: {
        gte: startDate ? new Date(startDate as string) : getDate(range as string || 'today'),
        lte: endDate ? new Date(endDate as string) : new Date(),
      },
    };

    const [total, completed, cancelled, revenue] = await Promise.all([
      prisma.order.count({ where }),
      prisma.order.count({ where: { ...where, status: { in: ['completed', 'delivered', 'served'] } } }),
      prisma.order.count({ where: { ...where, status: { in: ['cancelled', 'rejected'] } } }),
      prisma.order.aggregate({
        where: { ...where, status: { notIn: ['cancelled', 'rejected'] } },
        _sum: { totalAmount: true, commissionAmount: true },
      }),
    ]);

    res.json({
      total,
      completed,
      cancelled,
      totalRevenue: Number(revenue._sum.totalAmount) || 0,
      totalCommission: Number(revenue._sum.commissionAmount) || 0,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

export default router;
