import { Router } from 'express';
import prisma from '../../config/database';

const router = Router();

// GET commission summary
router.get('/summary', async (req, res) => {
  try {
    const { range, startDate, endDate, restaurantId } = req.query;

    const getDateRange = (r: string) => {
      const now = new Date();
      const start = new Date();
      if (r === 'today') start.setHours(0, 0, 0, 0);
      else if (r === 'week') start.setDate(now.getDate() - 7);
      else if (r === 'month') { start.setDate(1); start.setHours(0, 0, 0, 0); }
      return { start, end: now };
    };

    const { start, end } = getDateRange(range as string || 'month');
    const where: any = {
      createdAt: { gte: startDate ? new Date(startDate as string) : start, lte: endDate ? new Date(endDate as string) : end },
    };
    if (restaurantId && restaurantId !== 'all') where.restaurantId = restaurantId;

    const [all, paid, pending] = await Promise.all([
      prisma.commissionRecord.aggregate({
        where,
        _sum: { commissionAmount: true, orderTotal: true, restaurantEarning: true },
        _count: true,
      }),
      prisma.commissionRecord.aggregate({
        where: { ...where, status: 'paid' },
        _sum: { commissionAmount: true },
        _count: true,
      }),
      prisma.commissionRecord.aggregate({
        where: { ...where, status: 'pending' },
        _sum: { commissionAmount: true },
        _count: true,
      }),
    ]);

    res.json({
      summary: {
        totalCommission: Number(all._sum.commissionAmount) || 0,
        totalRevenue: Number(all._sum.orderTotal) || 0,
        totalOrders: all._count || 0,
        paidCommission: Number(paid._sum.commissionAmount) || 0,
        paidCount: paid._count || 0,
        pendingCommission: Number(pending._sum.commissionAmount) || 0,
        pendingCount: pending._count || 0,
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get summary' });
  }
});

// GET all commission records
router.get('/', async (req, res) => {
  try {
    const { range, startDate, endDate, restaurantId, limit = '100' } = req.query;

    const getDate = (r: string) => {
      const now = new Date(); const start = new Date();
      if (r === 'today') start.setHours(0, 0, 0, 0);
      else if (r === 'week') start.setDate(now.getDate() - 7);
      else if (r === 'month') { start.setDate(1); start.setHours(0, 0, 0, 0); }
      return start;
    };

    const where: any = {
      createdAt: {
        gte: startDate ? new Date(startDate as string) : getDate(range as string || 'month'),
        lte: endDate ? new Date(endDate as string) : new Date(),
      },
    };
    if (restaurantId && restaurantId !== 'all') where.restaurantId = restaurantId;

    const records = await prisma.commissionRecord.findMany({
      where,
      include: {
        restaurant: { select: { name: true } },
        order: { select: { orderNumber: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit as string),
    });

    res.json({ records });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get records' });
  }
});

// PUT mark as paid
router.put('/:id/mark-paid', async (req, res) => {
  try {
    const record = await prisma.commissionRecord.update({
      where: { id: req.params.id },
      data: { status: 'paid', paidAt: new Date() },
    });
    res.json({ success: true, record });
  } catch (error) {
    res.status(500).json({ error: 'Failed to mark paid' });
  }
});

export default router;
