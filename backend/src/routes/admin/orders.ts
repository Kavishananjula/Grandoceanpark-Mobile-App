import { Router } from 'express';
import prisma from '../../config/database';
import { buildPosReceiptHtml } from '../../templates/posReceiptHtml';
import {
  maybeReleaseTableAfterDineOrderStatus,
  releaseDineInTableAfterMobileBillPaid,
} from '../../services/tableOccupancy';

const router = Router();
const SINGLE_RESTAURANT_SLUG = 'grand-oceanpark-restaurant';

async function resolveAdminRestaurantId(req: any): Promise<string> {
  const authRestaurantId = String(req.restaurant?.id || '').trim();
  const single = await prisma.restaurant.findFirst({
    where: { slug: SINGLE_RESTAURANT_SLUG, isActive: true },
    select: { id: true },
  });
  return single?.id || authRestaurantId;
}

// GET all orders (with filters)
router.get('/', async (req, res) => {
  try {
    const restaurantId = await resolveAdminRestaurantId(req as any);
    const {
      status, type, date, page = '1', limit = '20',
    } = req.query;

    const where: any = { restaurantId };
    if (status) where.status = status;
    if (type) where.orderType = type;
    if (date) {
      const start = new Date(date as string);
      const end = new Date(date as string);
      end.setDate(end.getDate() + 1);
      where.createdAt = { gte: start, lt: end };
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          items: { include: { addons: true } },
          customer: { select: { name: true, phone: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (parseInt(page as string) - 1) * parseInt(limit as string),
        take: parseInt(limit as string),
      }),
      prisma.order.count({ where }),
    ]);

    res.json({ orders, total, page: parseInt(page as string) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch orders' });
  }
});

// GET live orders (SSE)
router.get('/live', async (req, res) => {
  const restaurantId = await resolveAdminRestaurantId(req as any);

  // Server-Sent Events setup
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const sendOrders = async () => {
    const orders = await prisma.order.findMany({
      where: {
        restaurantId,
        status: { in: ['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery'] },
      },
      include: {
        items: { include: { addons: true } },
        customer: { select: { name: true, phone: true } },
      },
      orderBy: { createdAt: 'asc' },
    });

    res.write(`data: ${JSON.stringify(orders)}\n\n`);
  };

  await sendOrders();
  const interval = setInterval(sendOrders, 5000); // 5 sec heartbeat

  req.on('close', () => {
    clearInterval(interval);
    res.end();
  });
});

// GET printable receipt (kitchen / POS — opens in browser for ESC/POS or system print)
router.get('/:id/receipt', async (req, res) => {
  try {
    const restaurantId = await resolveAdminRestaurantId(req as any);
    const { id } = req.params;

    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        items: { include: { addons: true } },
        customer: { select: { name: true, phone: true } },
        restaurant: {
          select: {
            name: true,
            address: true,
            phone: true,
            email: true,
            description: true,
            slug: true,
          },
        },
        placedByAdmin: { select: { name: true } },
        session: { select: { paxCount: true } },
      },
    });

    if (!order || order.restaurantId !== restaurantId) {
      return res.status(404).send('Order not found');
    }

    const tenderQ = req.query.tender;
    const changeQ = req.query.change;
    let cashTender: number | undefined;
    let cashChange: number | undefined;
    if (tenderQ != null && String(tenderQ).trim() !== '') {
      const t = Number(tenderQ);
      if (Number.isFinite(t) && t >= 0) cashTender = Math.round(t * 100) / 100;
    }
    if (changeQ != null && String(changeQ).trim() !== '') {
      const c = Number(changeQ);
      if (Number.isFinite(c) && c >= 0) cashChange = Math.round(c * 100) / 100;
    }

    const html = buildPosReceiptHtml(order, { cashTender, cashChange });

    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.send(html);
  } catch (e) {
    console.error(e);
    res.status(500).send('Failed to render receipt');
  }
});

// GET today stats
router.get('/stats/today', async (req, res) => {
  try {
    const restaurantId = await resolveAdminRestaurantId(req as any);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [
      totalOrders,
      pendingOrders,
      preparingOrders,
      completedOrders,
      revenue,
    ] = await Promise.all([
      prisma.order.count({
        where: { restaurantId, createdAt: { gte: today } },
      }),
      prisma.order.count({
        where: { restaurantId, status: 'pending', createdAt: { gte: today } },
      }),
      prisma.order.count({
        where: { restaurantId, status: 'preparing', createdAt: { gte: today } },
      }),
      prisma.order.count({
        where: {
          restaurantId,
          createdAt: { gte: today },
          OR: [
            { status: { in: ['completed', 'delivered', 'served'] } },
            {
              orderSource: 'pos',
              paymentStatus: 'paid',
              status: 'accepted',
            },
          ],
        },
      }),
      prisma.order.aggregate({
        where: {
          restaurantId,
          status: { not: 'cancelled' },
          createdAt: { gte: today },
        },
        _sum: { totalAmount: true, restaurantEarning: true },
      }),
    ]);

    res.json({
      totalOrders,
      pendingOrders,
      preparingOrders,
      completedOrders,
      todayRevenue: Number(revenue._sum.totalAmount) || 0,
      todayEarning: Number(revenue._sum.restaurantEarning) || 0,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to get stats' });
  }
});

// PATCH update order status
router.patch('/:id/status', async (req, res) => {
  try {
    const restaurantId = await resolveAdminRestaurantId(req as any);
    const { id } = req.params;
    const { status } = req.body;
    const reasonText =
      req.body.cancelReason ?? req.body.reason ?? req.body.rejectionReason;

    const order = await prisma.order.findUnique({ where: { id } });
    if (!order || order.restaurantId !== restaurantId) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const updateData: any = { status };
    if (status === 'accepted') updateData.acceptedAt = new Date();
    if (status === 'preparing') updateData.preparingAt = new Date();
    if (status === 'ready') updateData.readyAt = new Date();
    if (status === 'delivered') updateData.deliveredAt = new Date();
    if (status === 'completed') updateData.completedAt = new Date();
    if (status === 'rejected' || status === 'cancelled') {
      updateData.cancelledAt = new Date();
      if (reasonText) updateData.cancelReason = String(reasonText);
    }

    const updated = await prisma.order.update({
      where: { id },
      data: updateData,
      include: {
        items: true,
        customer: { select: { name: true, phone: true } },
      },
    });

    const io = req.app.get('io');
    await maybeReleaseTableAfterDineOrderStatus(prisma, io, {
      id: order.id,
      restaurantId: order.restaurantId,
      orderType: order.orderType,
      orderSource: order.orderSource,
      tableId: order.tableId,
      tableNumber: order.tableNumber,
      sessionId: order.sessionId,
    }, status);

    if (io) {
      // Customer mobile app (Track screen listens for 'order_status')
      io.to(`order:${id}`).emit('order_status', { orderId: id, status });

      // Restaurant admin dashboard (Dashboard + LiveOrders listen for 'order_updated')
      io.to(`restaurant:${restaurantId}`).emit('order_updated', updated);

      // Super admin dashboard
      io.to('super_admin').emit('platform_order_updated', { orderId: id, status });
    }

    res.json(updated);

    // The cashier only acknowledges takeaway mobile orders. Dine-in orders
    // stay manual so admin Ready/Complete controls drive the customer's live status.
    if (
      status === 'accepted' &&
      order.orderSource === 'mobile' &&
      order.orderType === 'takeaway'
    ) {
      setTimeout(async () => {
        try {
          const acceptedOrder = await prisma.order.findUnique({ where: { id } });
          if (!acceptedOrder || acceptedOrder.status !== 'accepted') return;

          const readyOrder = await prisma.order.update({
            where: { id },
            data: { status: 'ready', readyAt: new Date() },
            include: {
              items: true,
              customer: { select: { name: true, phone: true } },
            },
          });

          const liveIo = req.app.get('io');
          if (liveIo) {
            liveIo.to(`order:${id}`).emit('order_status', {
              orderId: id,
              status: 'ready',
            });
            liveIo.to(`restaurant:${restaurantId}`).emit('order_updated', readyOrder);
          }

          setTimeout(async () => {
            try {
              const current = await prisma.order.findUnique({ where: { id } });
              if (!current || current.status !== 'ready') return;

              const completedOrder = await prisma.order.update({
                where: { id },
                data: { status: 'completed', completedAt: new Date() },
                include: {
                  items: true,
                  customer: { select: { name: true, phone: true } },
                },
              });

              const completionIo = req.app.get('io');
              if (completionIo) {
                completionIo.to(`order:${id}`).emit('order_status', {
                  orderId: id,
                  status: 'completed',
                });
                completionIo
                  .to(`restaurant:${restaurantId}`)
                  .emit('order_updated', completedOrder);
                completionIo.to('super_admin').emit('platform_order_updated', {
                  orderId: id,
                  status: 'completed',
                });
              }
            } catch (completeError) {
              console.error('Failed to auto-complete mobile order', completeError);
            }
          }, 5000);
        } catch (readyError) {
          console.error('Failed to mark mobile order ready', readyError);
        }
      }, 2000);
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update status' });
  }
});

/** Record payment (cash/card). For mobile dine-in, marks bill paid and frees the table. */
router.patch('/:id/payment', async (req, res) => {
  try {
    const restaurantId = await resolveAdminRestaurantId(req as any);
    const { id } = req.params;
    const raw = String(req.body?.paymentStatus ?? '').toLowerCase().trim();
    const paymentStatus = raw === 'paid' ? 'paid' : raw === 'pending' ? 'pending' : null;
    if (!paymentStatus) {
      return res.status(400).json({ error: 'paymentStatus must be "paid" or "pending"' });
    }

    const order = await prisma.order.findUnique({ where: { id } });
    if (!order || order.restaurantId !== restaurantId) {
      return res.status(404).json({ error: 'Order not found' });
    }

    const updated = await prisma.order.update({
      where: { id },
      data: { paymentStatus },
      include: {
        items: true,
        customer: { select: { name: true, phone: true } },
      },
    });

    const io = req.app.get('io');
    await releaseDineInTableAfterMobileBillPaid(prisma, io, {
      id: updated.id,
      restaurantId: updated.restaurantId,
      orderType: updated.orderType,
      orderSource: updated.orderSource,
      paymentStatus: updated.paymentStatus,
      tableId: updated.tableId,
      tableNumber: updated.tableNumber,
      sessionId: updated.sessionId,
    });

    if (io) {
      io.to(`restaurant:${restaurantId}`).emit('order_updated', updated);
      io.to('super_admin').emit('platform_order_updated', { orderId: id, paymentStatus });
    }

    res.json(updated);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to update payment' });
  }
});

export default router;
