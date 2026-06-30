import { Router } from 'express';
import prisma from '../../config/database';
import { AuthRequest } from '../../middleware/auth';
import { SOCKET_EVENTS, SOCKET_ROOMS } from '../../config/socket';

const router = Router();

/**
 * Scan QR and get table details
 * POST /api/mobile/sessions/scan
 */
router.post('/scan', async (req: AuthRequest, res) => {
  try {
    const { qrCode } = req.body; // Format expected: id:tableNum

    const table = await prisma.restaurantTable.findUnique({
      where: { qrCode },
      include: { restaurant: { select: { id: true, name: true, logo: true } } }
    });

    if (!table) return res.status(404).json({ message: 'Invalid QR code' });

    res.json({ success: true, table });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Start a new dining session
 */
router.post('/start', async (req: AuthRequest, res) => {
  try {
    const { tableId, paxCount } = req.body;
    const customerId = req.user.id;

    const table = await prisma.restaurantTable.findUnique({ where: { id: tableId } });
    if (!table) return res.status(404).json({ message: 'Table not found' });

    // Create session
    const session = await prisma.tableSession.create({
      data: {
        tableId,
        restaurantId: table.restaurantId,
        tableNumber: table.tableNumber,
        customerId,
        paxCount: paxCount || 1,
        status: 'active'
      }
    });

    // Update table status
    await prisma.restaurantTable.update({
      where: { id: tableId },
      data: { status: 'occupied', currentSessionId: session.id }
    });

    // Notify restaurant about new occupied table
    const io = req.app.get('io');
    if (io) {
      io.to(SOCKET_ROOMS.restaurant(table.restaurantId)).emit(SOCKET_EVENTS.TABLE_STATUS_CHANGE, {
        tableId,
        status: 'occupied'
      });
    }

    res.json({ success: true, session });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Request Bill
 */
router.post('/:id/bill', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const session = await prisma.tableSession.findUnique({ where: { id } });

    if (!session) return res.status(404).json({ message: 'Session not found' });

    await prisma.tableSession.update({
      where: { id },
      data: { status: 'bill_requested' }
    });

    // Notify restaurant real-time
    const io = req.app.get('io');
    if (io) {
      io.to(SOCKET_ROOMS.restaurant(session.restaurantId)).emit(SOCKET_EVENTS.SESSION_BILL_REQUEST, {
        sessionId: id,
        tableNumber: session.tableNumber
      });
      console.log(`📡 Socket: Restaurant notified about BILL_REQUEST for table ${session.tableNumber}`);
    }

    res.json({ success: true, message: 'Bill requested' });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

/**
 * Get session details
 */
router.get('/:id', async (req: AuthRequest, res) => {
  try {
    const { id } = req.params;
    const session = await prisma.tableSession.findUnique({
      where: { id },
      include: {
        orders: {
          include: {
            items: true
          }
        }
      }
    });

    if (!session) return res.status(404).json({ message: 'Session not found' });

    res.json({ success: true, session });
  } catch (error: any) {
    res.status(500).json({ success: false, error: error.message });
  }
});

export default router;
