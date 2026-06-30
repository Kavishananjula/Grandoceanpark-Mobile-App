import { Router } from "express";
import QRCode from "qrcode";
import { v4 as uuidv4 } from "uuid";
import prisma from "../../config/database";

const router = Router();

function buildTableQrPayload(
  req: any,
  restaurantId: string | number,
  tableNumber: string | number,
) {
  const explicitBase = String(
    process.env.QR_PUBLIC_BASE_URL || process.env.PUBLIC_BASE_URL || "",
  )
    .trim()
    .replace(/\/$/, "");
  const proto = String(
    req.headers["x-forwarded-proto"] || req.protocol || "http",
  )
    .split(",")[0]
    .trim();
  const host = String(req.headers["x-forwarded-host"] || req.get("host") || "")
    .split(",")[0]
    .trim();
  const origin = explicitBase || (host ? `${proto}://${host}` : "");
  if (!origin) {
    return `${restaurantId}:${tableNumber}:${uuidv4()}`;
  }
  return `${origin}/qr/table/${encodeURIComponent(String(restaurantId))}/${encodeURIComponent(
    String(tableNumber),
  )}`;
}

// GET all tables
router.get("/", async (req, res) => {
  try {
    const restaurantId = (req as any).restaurant.id;
    const tables = await prisma.restaurantTable.findMany({
      where: { restaurantId, isActive: true },
      include: {
        tableSessions: {
          where: { status: { in: ["active", "bill_requested"] } },
          include: {
            orders: {
              select: {
                id: true,
                orderNumber: true,
                status: true,
                orderSource: true,
                billRequested: true,
                hasNewItems: true,
                totalAmount: true,
                items: true,
              },
            },
          },
        },
      },
      orderBy: { tableNumber: "asc" },
    });
    res.json({
      tables: tables.map((table) => {
        const session = table.tableSessions[0] || null;
        const order = session?.orders[session.orders.length - 1] || null;
        const items = order?.items || [];
        return {
          ...table,
          table_no: table.tableNumber,
          current_order_id: order?.id || null,
          order_number: order?.orderNumber || null,
          order_status: order?.status || null,
          order_source: order?.orderSource || null,
          order_total: order ? Number(order.totalAmount) : 0,
          item_count: items.reduce((sum, item) => sum + item.quantity, 0),
          item_summary: items
            .map((item) => `${item.quantity}x ${item.dishName}`)
            .join(", "),
          bill_requested: order?.billRequested ? 1 : 0,
          has_new_items: order?.hasNewItems ? 1 : 0,
        };
      }),
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch tables" });
  }
});

// POST create table + QR
router.post("/", async (req, res) => {
  try {
    const restaurantId = (req as any).restaurant.id;
    const { tableNumber, capacity, floor } = req.body;

    // Generate QR payload as a public landing URL that can open/download the app.
    const qrCode = buildTableQrPayload(req, restaurantId, tableNumber);

    // Generate QR code image (Base64)
    const qrCodeUrl = await QRCode.toDataURL(qrCode, {
      width: 300,
      margin: 2,
      color: { dark: "#1A2F4F", light: "#FFFFFF" },
    });

    const table = await prisma.restaurantTable.create({
      data: {
        restaurantId,
        tableNumber: parseInt(tableNumber),
        qrCode,
        qrCodeUrl,
        capacity: capacity || 4,
        floor,
      },
    });

    res.status(201).json({ success: true, table });
  } catch (error) {
    res.status(500).json({ error: "Failed to create table" });
  }
});

// GET QR details for printing
router.get("/:id/qr", async (req, res) => {
  try {
    const table = await prisma.restaurantTable.findUnique({
      where: { id: req.params.id },
      include: { restaurant: { select: { name: true } } },
    });

    if (!table) return res.status(404).json({ error: "Table not found" });

    const qrCode = buildTableQrPayload(
      req,
      table.restaurantId,
      table.tableNumber,
    );
    const qrCodeUrl = await QRCode.toDataURL(qrCode, {
      width: 300,
      margin: 2,
      color: { dark: "#1A2F4F", light: "#FFFFFF" },
    });

    res.json({
      table,
      qrCode,
      qrCodeUrl,
      printData: {
        restaurantName: table.restaurant.name,
        tableNumber: table.tableNumber,
        scanInstructions: "Scan to order • Eats",
      },
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to get QR" });
  }
});

// PATCH update table status
router.patch("/:id/status", async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;
    const restaurantId = (req as any).restaurant.id;
    const io = req.app.get("io");

    const table = await prisma.restaurantTable.update({
      where: { id, restaurantId },
      data: { status },
    });

    if (io) {
      io.to(`restaurant:${table.restaurantId}`).emit("table_updated", table);
    }

    res.json({ success: true, table });
  } catch (error) {
    res.status(500).json({ error: "Failed to update table" });
  }
});

// DELETE table
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const restaurantId = (req as any).restaurant.id;

    await prisma.restaurantTable.update({
      where: { id, restaurantId },
      data: { isActive: false },
    });

    res.json({ success: true, message: "Table deactivated" });
  } catch (error) {
    res.status(500).json({ error: "Failed to delete table" });
  }
});

// GET single table session details
router.get("/:id/session", async (req, res) => {
  try {
    const { id } = req.params;
    const restaurantId = (req as any).restaurant.id;

    const table = await prisma.restaurantTable.findUnique({
      where: { id, restaurantId },
      include: {
        tableSessions: {
          where: { status: { in: ["active", "bill_requested"] } },
          include: {
            orders: {
              include: { items: true },
            },
          },
        },
      },
    });

    if (!table) return res.status(404).json({ error: "Table not found" });

    res.json({
      success: true,
      table,
      activeSession: table.tableSessions[0] || null,
    });
  } catch (error) {
    res.status(500).json({ error: "Failed to fetch table session" });
  }
});

export default router;
