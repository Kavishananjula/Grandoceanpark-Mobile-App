import { Router } from 'express';
import prisma from '../../config/database';

const router = Router();

// GET all tables for a restaurant
router.get('/', async (req, res) => {
  try {
    const restaurantId = req.query.restaurant_id as string;
    if (!restaurantId) {
      return res.json({ tables: [] });
    }
    const tables = await prisma.restaurantTable.findMany({
      where: { restaurantId },
      orderBy: { tableNumber: 'asc' },
      select: {
        id: true,
        tableNumber: true,
        capacity: true,
        status: true,
        qrCode: true,
        currentSessionId: true,
      },
    });
    res.json({ tables: tables.map(t => ({ ...t, tableNo: t.tableNumber })) });
  } catch (error) {
    res.json({ tables: [] });
  }
});

// POST scan QR code
router.post('/scan', async (req, res) => {
  try {
    const { qrCode } = req.body;
    const table = await prisma.restaurantTable.findUnique({
      where: { qrCode },
      include: {
        restaurant: { select: { id: true, name: true, logo: true, isOpen: true } },
        tableSessions: { where: { status: 'active' }, take: 1 },
      },
    });

    if (!table) return res.status(404).json({ error: 'Invalid QR code' });

    res.json({
      success: true,
      table: { id: table.id, tableNumber: table.tableNumber },
      restaurant: table.restaurant,
      activeSessionId: table.tableSessions[0]?.id,
    });
  } catch (error) {
    res.status(500).json({ error: 'Scan failed' });
  }
});

// POST start session
router.post('/session/start', async (req, res) => {
  try {
    const { tableId, paxCount } = req.body;
    const customer = (req as any).customer;
    const io = req.app.get('io');

    const table = await prisma.restaurantTable.findUnique({ where: { id: tableId } });
    if (!table) return res.status(404).json({ error: 'Table not found' });

    const session = await prisma.tableSession.create({
      data: {
        restaurantId: table.restaurantId,
        tableId,
        tableNumber: table.tableNumber,
        customerId: customer.id,
        paxCount: paxCount || 1,
        status: 'active',
      },
    });

    await prisma.restaurantTable.update({
      where: { id: tableId },
      data: { status: 'occupied', currentSessionId: session.id },
    });

    io.to(`restaurant:${table.restaurantId}`).emit('table_updated', { tableNumber: table.tableNumber, status: 'occupied' });

    res.status(201).json({ success: true, session });
  } catch (error) {
    res.status(500).json({ error: 'Session start failed' });
  }
});

export default router;
