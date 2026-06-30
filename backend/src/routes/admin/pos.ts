import { Router } from 'express';
import prisma from '../../config/database';

const router = Router();

/** Matches GET /tables include so Table Management merges nested session data */
const TABLE_INCLUDE = {
  tableSessions: {
    where: { status: 'active' as const },
    include: {
      orders: {
        where: { status: { not: 'completed' } },
        select: { id: true, status: true, totalAmount: true },
      },
    },
  },
} as const;

async function loadTableForEmit(tableId: string) {
  return prisma.restaurantTable.findUnique({
    where: { id: tableId },
    include: TABLE_INCLUDE,
  });
}

async function emitTableUpdated(io: any, restaurantId: string, tableId: string) {
  if (!io) return;
  const table = await loadTableForEmit(tableId);
  if (table) {
    io.to(`restaurant:${restaurantId}`).emit('table_updated', table);
  }
}

router.get('/settings', async (req, res) => {
  try {
    const admin = (req as any).admin;
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: admin.restaurantId },
      select: {
        name: true,
        address: true,
        phone: true,
        serviceChargePercent: true,
        deliveryFee: true,
      },
    });
    if (!restaurant) return res.status(404).json({ error: 'Restaurant not found' });
    res.json({ restaurant });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to load POS settings' });
  }
});

// POST place order via POS
router.post('/order', async (req, res) => {
  try {
    const admin = (req as any).admin;
    const restaurantId = admin.restaurantId;
    const io = req.app.get('io');

    const {
      items,
      orderType,
      tableNumber,
      tableId,
      sessionId,
      paymentMethod,
      customerName,
      note,
      discountPercent: rawDiscount,
    } = req.body;

    // Calculate subtotal
    const subtotal = items.reduce(
      (sum: number, item: any) =>
        sum + (item.unitPrice * item.quantity) + (item.addonsTotal || 0),
      0
    );

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    const discountPercent = Math.min(100, Math.max(0, Number(rawDiscount) || 0));
    const discountAmount = Math.round(subtotal * (discountPercent / 100));
    const isDelivery = String(orderType || '').includes('delivery');
    const deliveryFee = isDelivery ? Math.round(Number(restaurant!.deliveryFee)) : 0;

    const serviceCharge = Math.round(
      subtotal * (Number(restaurant!.serviceChargePercent) / 100)
    );
    const totalAmount = Math.max(0, subtotal + serviceCharge + deliveryFee - discountAmount);
    const commissionAmount = Math.round(
      totalAmount * (Number(restaurant!.commissionRate) / 100)
    );
    const restaurantEarning = totalAmount - commissionAmount;

    const orderNumber = `IS-POS-${Date.now().toString().slice(-8)}`;

    const noteParts = [customerName && `Customer: ${customerName}`, note].filter(Boolean);
    const customerNote = noteParts.length ? noteParts.join(' · ') : undefined;

    const isDineIn = String(orderType || '').includes('dine');
    let finalSessionId = sessionId;

    // Handle session logic for Dine-In
    if (isDineIn && tableId) {
      const tbl = await prisma.restaurantTable.findUnique({
        where: { id: tableId },
        include: { tableSessions: { where: { status: 'active' }, take: 1 } }
      });

      if (tbl) {
        if (tbl.tableSessions.length > 0) {
          // Join existing session (could be mobile or previous POS order)
          finalSessionId = tbl.tableSessions[0].id;
        } else {
          // Create new POS-initiated session for walk-in
          const newSession = await prisma.tableSession.create({
            data: {
              restaurantId,
              tableId,
              tableNumber: tbl.tableNumber,
              customerId: 'pos-guest',
              customerName: customerName || 'POS Guest',
              paxCount: 1,
              status: 'active',
            }
          });
          finalSessionId = newSession.id;
          
          // Update table status
          await prisma.restaurantTable.update({
            where: { id: tableId },
            data: { status: 'occupied', currentSessionId: finalSessionId }
          });
        }
      }
    }

    const now = new Date();
    const order = await prisma.order.create({
      data: {
        orderNumber,
        restaurantId,
        orderType: orderType || (isDineIn ? 'dine_in' : 'pos_order'),
        status: isDineIn ? 'accepted' : 'completed', // Keep open if dine-in, complete if other
        tableId,
        tableNumber,
        sessionId: finalSessionId,
        subtotal,
        serviceCharge,
        deliveryFee,
        discountAmount,
        totalAmount,
        commissionRate: restaurant!.commissionRate,
        commissionAmount,
        restaurantEarning,
        paymentMethod: paymentMethod || 'cash',
        paymentStatus: isDineIn ? 'pending' : 'paid',
        customerNote,
        orderSource: 'pos',
        placedByAdminId: admin.id,
        acceptedAt: now,
        completedAt: isDineIn ? null : now,
        items: {
          create: items.map((item: any) => ({
            dishId: item.dishId,
            dishName: item.name,
            dishEmoji: item.emoji,
            portionType: item.portion || 'full',
            quantity: item.quantity,
            unitPrice: item.unitPrice,
            addonsTotal: item.addonsTotal || 0,
            lineTotal: (item.unitPrice * item.quantity) + (item.addonsTotal || 0),
            specialInstructions: item.specialInstructions,
          })),
        },
      },
      include: { items: true },
    });

    // Commission record tracking
    await prisma.commissionRecord.create({
      data: {
        restaurantId,
        orderId: order.id,
        orderTotal: totalAmount,
        commissionRate: restaurant!.commissionRate,
        commissionAmount,
        restaurantEarning,
        periodMonth: new Date().getMonth() + 1,
        periodYear: new Date().getFullYear(),
      },
    });

    const fullOrder = await prisma.order.findUnique({
      where: { id: order.id },
      include: {
        items: { include: { addons: true } },
        customer: { select: { name: true, phone: true } },
      },
    });

    io.to(`restaurant:${restaurantId}`).emit('new_order', fullOrder || order);
    io.to(`restaurant:${restaurantId}`).emit('order_updated', fullOrder || order);
    
    if (isDineIn && tableId) {
       await emitTableUpdated(io, restaurantId, tableId);
    }

    res.status(201).json({ success: true, order: fullOrder || order });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Failed to place POS order' });
  }
});

// POST generate bill & close session
router.post('/bill', async (req, res) => {
  try {
    const { sessionId, paymentMethod } = req.body;

    const session = await prisma.tableSession.findUnique({
      where: { id: sessionId },
      include: {
        orders: {
          include: { items: { include: { addons: true } } },
        },
        restaurant: true,
        table: true,
      },
    });

    if (!session) return res.status(404).json({ error: 'Session not found' });

    const totalAmount = session.orders.reduce(
      (sum, o) => sum + Number(o.totalAmount), 0
    );

    // Close session logic
    await prisma.tableSession.update({
      where: { id: sessionId },
      data: {
        status: 'closed',
        endedAt: new Date(),
        totalAmount,
      },
    });

    const io = req.app.get('io');

    // Free the table for next guest
    await prisma.restaurantTable.update({
      where: { id: session.tableId },
      data: { status: 'available', currentSessionId: null },
    });

    await emitTableUpdated(io, session.restaurantId, session.tableId);

    res.json({
      success: true,
      bill: {
        sessionId,
        tableNumber: session.tableNumber,
        restaurantName: session.restaurant.name,
        orders: session.orders,
        totalAmount,
        billedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate bill' });
  }
});

// Reserve table while POS has items in cart (shows as Reserved in Table Management)
router.post('/table-hold', async (req, res) => {
  try {
    const restaurantId = (req as any).admin.restaurantId;
    const io = req.app.get('io');
    const { tableId } = req.body;
    if (!tableId) return res.status(400).json({ error: 'tableId required' });

    const table = await prisma.restaurantTable.findFirst({
      where: { id: tableId, restaurantId, isActive: true },
    });
    if (!table) return res.status(404).json({ error: 'Table not found' });
    if (table.status === 'maintenance') {
      return res.status(400).json({ error: 'Table is in maintenance' });
    }
    if (table.currentSessionId) {
      return res.status(409).json({ error: 'Table has an active dine-in session' });
    }
    if (table.status === 'occupied') {
      return res.status(409).json({ error: 'Table is occupied' });
    }
    if (table.status === 'reserved') {
      const full = await loadTableForEmit(tableId);
      return res.json({ success: true, table: full });
    }
    if (table.status !== 'available') {
      return res.status(409).json({ error: 'Table is not available' });
    }

    await prisma.restaurantTable.update({
      where: { id: tableId },
      data: { status: 'reserved' },
    });
    await emitTableUpdated(io, restaurantId, tableId);
    const full = await loadTableForEmit(tableId);
    res.json({ success: true, table: full });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to hold table' });
  }
});

// Release POS reservation (cart cleared / switched table / order type changed)
router.post('/table-release', async (req, res) => {
  try {
    const restaurantId = (req as any).admin.restaurantId;
    const io = req.app.get('io');
    const { tableId } = req.body;
    if (!tableId) return res.status(400).json({ error: 'tableId required' });

    const table = await prisma.restaurantTable.findFirst({
      where: { id: tableId, restaurantId, isActive: true },
    });
    if (!table) return res.status(404).json({ error: 'Table not found' });

    if (table.currentSessionId) {
      const full = await loadTableForEmit(tableId);
      return res.json({ success: true, skipped: true, table: full });
    }

    if (table.status === 'available') {
      const full = await loadTableForEmit(tableId);
      return res.json({ success: true, skipped: true, table: full });
    }

    // Only clear POS cart holds (`reserved`). Do not clear `occupied` — that is used for
    // mobile app dine-in orders until bill is paid (otherwise mobile tables flip to available).
    if (table.status === 'reserved') {
      await prisma.restaurantTable.update({
        where: { id: tableId },
        data: { status: 'available' },
      });
      await emitTableUpdated(io, restaurantId, tableId);
    }

    const full = await loadTableForEmit(tableId);
    res.json({ success: true, table: full });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Failed to release table' });
  }
});

export default router;
