import type { PrismaClient } from '@prisma/client';
import type { Server } from 'socket.io';

/** Mobile / clients may send "dine in", "Dine-In", "dine_in", etc. */
export function normalizeMobileOrderType(raw: unknown): 'dine_in' | 'takeaway' | 'delivery' {
  const s = String(raw ?? 'delivery')
    .toLowerCase()
    .trim()
    .replace(/[\s_-]+/g, '');
  if (s === 'dinein' || s === 'dining') return 'dine_in';
  if (s === 'takeaway' || s === 'pickup') return 'takeaway';
  return 'delivery';
}

function parseTableNumber(tableNumber: unknown): number | null {
  if (tableNumber == null || tableNumber === '') return null;
  const n =
    typeof tableNumber === 'number'
      ? tableNumber
      : parseInt(String(tableNumber).replace(/\D/g, '') || 'NaN', 10);
  if (Number.isNaN(n) || n < 1) return null;
  return n;
}

export async function resolveRestaurantTableForDineIn(
  prisma: PrismaClient,
  restaurantId: string,
  tableId?: string | null,
  tableNumber?: number | string | null,
) {
  const tid = tableId != null ? String(tableId).trim() : '';
  if (tid) {
    const t = await prisma.restaurantTable.findFirst({
      where: { id: tid, restaurantId, isActive: true },
    });
    if (t) return t;
  }
  const tn = parseTableNumber(tableNumber);
  if (tn != null) {
    return prisma.restaurantTable.findFirst({
      where: { restaurantId, tableNumber: tn, isActive: true },
    });
  }
  return null;
}

export function emitRestaurantTableUpdated(
  io: Server | undefined,
  restaurantId: string,
  table: Record<string, unknown> & { id: string; tableNumber: number; status: string },
) {
  if (!io) return;
  io.to(`restaurant:${restaurantId}`).emit('table_updated', table);
}

/** Shared: clear table if no other active dine-in orders on same table */
async function tryReleaseTableForDineInOrder(
  prisma: PrismaClient,
  io: Server | undefined,
  order: {
    id: string;
    restaurantId: string;
    orderType: string;
    tableId: string | null;
    tableNumber?: number | null;
    sessionId: string | null;
  },
) {
  if (order.orderType !== 'dine_in') return;
  if (order.sessionId) return;

  const tbl = await resolveRestaurantTableForDineIn(
    prisma,
    order.restaurantId,
    order.tableId,
    order.tableNumber ?? null,
  );
  if (!tbl) return;

  const others = await prisma.order.count({
    where: {
      restaurantId: order.restaurantId,
      id: { not: order.id },
      orderType: 'dine_in',
      status: {
        in: ['pending', 'accepted', 'preparing', 'ready', 'out_for_delivery', 'served'],
      },
      OR: [{ tableId: tbl.id }, { tableNumber: tbl.tableNumber, tableId: null }],
    },
  });
  if (others > 0) return;

  if (tbl.currentSessionId) return;

  const updated = await prisma.restaurantTable.update({
    where: { id: tbl.id },
    data: { status: 'available' },
  });
  emitRestaurantTableUpdated(io, order.restaurantId, updated as any);
}

/**
 * Status transitions: cancel/reject always free the table.
 * `completed` frees table only for non-mobile (e.g. POS). Mobile app dine-in stays booked until bill is paid.
 */
export async function maybeReleaseTableAfterDineOrderStatus(
  prisma: PrismaClient,
  io: Server | undefined,
  order: {
    id: string;
    restaurantId: string;
    orderType: string;
    orderSource?: string | null;
    tableId: string | null;
    tableNumber?: number | null;
    sessionId: string | null;
  },
  newStatus: string,
) {
  if (order.orderType !== 'dine_in') return;

  if (newStatus === 'cancelled' || newStatus === 'rejected') {
    await tryReleaseTableForDineInOrder(prisma, io, order);
    return;
  }

  if (newStatus === 'completed' && order.orderSource !== 'mobile') {
    await tryReleaseTableForDineInOrder(prisma, io, order);
  }
}

/** After cashier records payment for a mobile dine-in order — frees table for next guest */
export async function releaseDineInTableAfterMobileBillPaid(
  prisma: PrismaClient,
  io: Server | undefined,
  order: {
    id: string;
    restaurantId: string;
    orderType: string;
    orderSource?: string | null;
    paymentStatus?: string | null;
    tableId: string | null;
    tableNumber?: number | null;
    sessionId: string | null;
  },
) {
  if (order.orderType !== 'dine_in' || order.orderSource !== 'mobile') return;
  if (order.paymentStatus !== 'paid') return;
  await tryReleaseTableForDineInOrder(prisma, io, order);
}
