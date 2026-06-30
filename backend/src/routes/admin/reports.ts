import { Router } from 'express';
import prisma from '../../config/database';

const router = Router();

// GET daily report
router.get('/daily', async (req, res) => {
  try {
    const restaurantId = (req as any).restaurant.id;
    const date = req.query.date ? new Date(req.query.date as string) : new Date();
    date.setHours(0, 0, 0, 0);
    const nextDay = new Date(date);
    nextDay.setDate(nextDay.getDate() + 1);

    const [summary, topItems] = await Promise.all([
      prisma.order.aggregate({
        where: { restaurantId, createdAt: { gte: date, lt: nextDay }, status: { not: 'cancelled' } },
        _sum: { totalAmount: true, restaurantEarning: true },
        _count: true,
      }),
      prisma.orderItem.groupBy({
        by: ['dishName'],
        where: { order: { restaurantId, createdAt: { gte: date, lt: nextDay } } },
        _sum: { quantity: true, lineTotal: true },
        orderBy: { _sum: { quantity: 'desc' } },
        take: 5,
      }),
    ]);

    res.json({ date, summary, topItems });
  } catch (error) {
    res.status(500).json({ error: 'Daily report failed' });
  }
});

// GET monthly report
router.get('/monthly', async (req, res) => {
  try {
    const restaurantId = (req as any).restaurant.id;
    const month = parseInt(req.query.month as string) || new Date().getMonth() + 1;
    const year = parseInt(req.query.year as string) || new Date().getFullYear();

    const summary = await prisma.commissionRecord.aggregate({
      where: { restaurantId, periodMonth: month, periodYear: year },
      _sum: { orderTotal: true, restaurantEarning: true, commissionAmount: true },
      _count: true,
    });

    res.json({ month, year, summary });
  } catch (error) {
    res.status(500).json({ error: 'Monthly report failed' });
  }
});

export default router;
