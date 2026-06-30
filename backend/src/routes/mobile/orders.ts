import { Router } from "express";
import prisma from "../../config/database";
import {
    emitRestaurantTableUpdated,
    maybeReleaseTableAfterDineOrderStatus,
    normalizeMobileOrderType,
    resolveRestaurantTableForDineIn,
} from "../../services/tableOccupancy";

const router = Router();

const PENDING_STATUSES = [
  "pending",
  "accepted",
  "preparing",
  "ready",
  "out_for_delivery",
];
const COMPLETED_STATUSES = ["delivered", "completed", "served"];
const CANCELLED_STATUSES = ["cancelled", "rejected"];

const adminOrderInclude = {
  items: { include: { addons: true } },
  customer: { select: { name: true, phone: true } },
} as const;

function formatOrderItemName(item: any): string {
  const rawName = String(item?.name || "Item").trim() || "Item";
  const rawCode = String(item?.menuCode || item?.menu_code || "").trim();
  if (!rawCode) return rawName;
  if (rawName.startsWith(`[${rawCode}]`)) return rawName;
  return `[${rawCode}] ${rawName}`;
}

async function incrementDishTotalOrders(
  items: Array<{ dishId: string | null; quantity: number }>,
) {
  const qtyByDish = new Map<string, number>();
  for (const item of items) {
    if (!item.dishId) continue;
    const qty = Math.max(1, Number(item.quantity || 1));
    qtyByDish.set(item.dishId, (qtyByDish.get(item.dishId) || 0) + qty);
  }

  await Promise.all(
    [...qtyByDish.entries()].map(([dishId, quantity]) =>
      prisma.dish.update({
        where: { id: dishId },
        data: { totalOrders: { increment: quantity } },
      }),
    ),
  );
}

// GET customer orders (optional ?restaurantId= & ?tab=pending|completed|canceled)
router.get("/", async (req, res) => {
  try {
    const customer = (req as any).customer;
    if (!customer?.id) {
      return res.json({ ok: true, orders: [] });
    }

    const restaurantId = String(req.query.restaurantId || "").trim();
    const tab = String(req.query.tab || "").toLowerCase();
    const page = Math.max(1, parseInt(String(req.query.page || "1"), 10) || 1);
    const limit = Math.min(
      50,
      Math.max(1, parseInt(String(req.query.limit || "20"), 10) || 20),
    );

    const where: any = { customerId: customer.id };
    if (restaurantId) where.restaurantId = restaurantId;

    if (tab === "pending") {
      where.status = { in: PENDING_STATUSES };
    } else if (tab === "completed") {
      where.status = { in: COMPLETED_STATUSES };
    } else if (tab === "canceled" || tab === "cancelled") {
      where.status = { in: CANCELLED_STATUSES };
    }

    const [orders, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          items: true,
          restaurant: { select: { name: true } },
        },
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.order.count({ where }),
    ]);

    res.json({
      ok: true,
      orders: orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        status: o.status,
        orderType: o.orderType,
        totalAmount: Number(o.totalAmount),
        createdAt: o.createdAt,
        restaurantName: o.restaurant?.name || "",
        itemsSummary: o.items
          .map((i) => `${i.quantity}x ${i.dishName}`)
          .join(", "),
      })),
      total,
      page,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to fetch orders" });
  }
});

// POST place order
router.post("/", async (req, res) => {
  try {
    const customer = (req as any).customer;
    const io = req.app.get("io");

    const {
      restaurantId,
      orderType: rawOrderType,
      items,
      tableId,
      tableNumber,
      sessionId,
      deliveryAddress,
      paymentMethod,
      promoCode,
      customerNote,
      contact,
    } = req.body;

    // Canonical DB values (admin UI uses dine_in, takeaway, delivery)
    const orderType = normalizeMobileOrderType(rawOrderType);

    if (
      !restaurantId ||
      !items ||
      !Array.isArray(items) ||
      items.length === 0
    ) {
      return res
        .status(400)
        .json({ error: "restaurantId and items[] are required" });
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId, isActive: true },
    });
    if (!restaurant)
      return res.status(404).json({ error: "Restaurant not found" });

    // Resolve customer: use JWT customer, or find/create by phone from contact
    let customerId: string | null = customer?.id || null;
    if (!customerId && contact?.phone) {
      const phone = String(contact.phone).replace(/\D/g, "");
      if (phone.length >= 9) {
        let existing = await prisma.customer.findUnique({ where: { phone } });
        if (!existing) {
          existing = await prisma.customer.create({
            data: {
              name: (contact.name && String(contact.name).trim()) || "Guest",
              phone,
              isVerified: true,
            },
          });
        } else if (
          contact?.name &&
          String(contact.name).trim() &&
          existing.name !== String(contact.name).trim()
        ) {
          existing = await prisma.customer.update({
            where: { id: existing.id },
            data: { name: String(contact.name).trim() },
          });
        }
        customerId = existing.id;
      }
    }

    // Order locking: one active order per customer **per restaurant** (dine-in add-more uses POST /:id/items)
    if (customerId) {
      const activeOrder = await prisma.order.findFirst({
        where: {
          customerId,
          restaurantId,
          status: {
            in: [
              "pending",
              "accepted",
              "preparing",
              "ready",
              "out_for_delivery",
            ],
          },
        },
      });
      if (activeOrder) {
        return res.status(409).json({
          error:
            "You already have an active order at this restaurant. Wait until it completes or cancel it.",
          activeOrderId: activeOrder.id,
          activeOrderStatus: activeOrder.status,
        });
      }
    }

    // Amounts calculation
    const subtotal = items.reduce(
      (sum: number, item: any) => sum + item.unitPrice * item.quantity,
      0,
    );
    const serviceCharge =
      orderType === "dinein" || orderType === "dine_in"
        ? Math.round(subtotal * (Number(restaurant.serviceChargePercent) / 100))
        : 0;
    const deliveryFee =
      orderType === "delivery" ? Number(restaurant.deliveryFee) : 0;
    const totalAmount = subtotal + serviceCharge + deliveryFee;
    const commissionAmount = Math.round(
      totalAmount * (Number(restaurant.commissionRate) / 100),
    );
    const restaurantEarning = totalAmount - commissionAmount;

    const orderNumber = `IS-${Date.now().toString().slice(-8)}`;

    const order = await prisma.order.create({
      data: {
        orderNumber,
        restaurantId,
        customerId,
        sessionId,
        orderType,
        status: "pending",
        tableId,
        tableNumber,
        deliveryAddress,
        subtotal,
        serviceCharge,
        deliveryFee,
        totalAmount,
        commissionRate: restaurant.commissionRate,
        commissionAmount,
        restaurantEarning,
        paymentMethod: paymentMethod || "cash",
        customerNote,
        orderSource: "mobile",
        items: {
          create: await Promise.all(
            items.map(async (item: any) => {
              let validDishId: string | null = null;
              if (item.dishId) {
                const dish = await prisma.dish.findUnique({
                  where: { id: item.dishId },
                  select: { id: true },
                });
                if (dish) validDishId = dish.id;
              }
              return {
                dishId: validDishId,
                dishName: formatOrderItemName(item),
                portionType: item.portion || "full",
                quantity: item.quantity || 1,
                unitPrice: item.unitPrice || 0,
                lineTotal: (item.unitPrice || 0) * (item.quantity || 1),
              };
            }),
          ),
        },
      },
      include: adminOrderInclude,
    });

    let orderPayload: typeof order = order;
    await incrementDishTotalOrders(order.items);

    // Dine-in: mark table occupied so admin Tables / POS reflect real use
    if (orderType === "dine_in") {
      const tbl = await resolveRestaurantTableForDineIn(
        prisma,
        restaurantId,
        order.tableId,
        order.tableNumber,
      );
      if (tbl) {
        if (!order.tableId || order.tableId !== tbl.id) {
          orderPayload = await prisma.order.update({
            where: { id: order.id },
            data: { tableId: tbl.id, tableNumber: tbl.tableNumber },
            include: adminOrderInclude,
          });
        }
        const updatedTable = await prisma.restaurantTable.update({
          where: { id: tbl.id },
          data: { status: "occupied" },
        });
        emitRestaurantTableUpdated(io, restaurantId, updatedTable as any);
      }
    }

    // 🔔 Notify restaurant admin + super admin + customer tracking room
    if (io) {
      io.to(`restaurant:${restaurantId}`).emit("new_order", orderPayload);
      io.to(`restaurant:${restaurantId}`).emit("order_updated", orderPayload);
      io.to("super_admin").emit("platform_new_order", {
        orderNumber,
        totalAmount,
      });
      io.to(`order:${orderPayload.id}`).emit("order_status", {
        orderId: orderPayload.id,
        status: orderPayload.status || "pending",
      });
    }

    console.log(
      `[mobile-order] created ${orderPayload.orderNumber} id=${orderPayload.id} restaurant=${restaurantId} type=${orderType} status=${orderPayload.status}`,
    );

    // Auto-cancel after 10 min if restaurant doesn't accept
    setTimeout(
      async () => {
        try {
          const check = await prisma.order.findUnique({
            where: { id: order.id },
          });
          if (check && check.status === "pending") {
            await prisma.order.update({
              where: { id: order.id },
              data: {
                status: "cancelled",
                customerNote:
                  "Auto-cancelled: restaurant did not accept within 10 minutes",
              },
            });
            const i = req.app.get("io");
            if (i) {
              i.to(`order:${order.id}`).emit("order_status", {
                orderId: order.id,
                status: "cancelled",
              });
              i.to(`restaurant:${restaurantId}`).emit("order_updated", {
                ...order,
                status: "cancelled",
              });
              i.to("super_admin").emit("platform_order_updated", {
                orderId: order.id,
                status: "cancelled",
              });
            }
            await maybeReleaseTableAfterDineOrderStatus(
              prisma,
              req.app.get("io"),
              {
                id: check.id,
                restaurantId: check.restaurantId,
                orderType: check.orderType,
                orderSource: check.orderSource,
                tableId: check.tableId,
                tableNumber: check.tableNumber,
                sessionId: check.sessionId,
              },
              "cancelled",
            );
          }
        } catch {}
      },
      10 * 60 * 1000,
    );

    res.status(201).json({ success: true, order: orderPayload });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to place order" });
  }
});

// POST add items to existing dine-in order (rounds)
router.post("/:id/items", async (req, res) => {
  try {
    const { id } = req.params;
    const { items } = req.body;
    const io = req.app.get("io");

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: "items[] required" });
    }

    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) return res.status(404).json({ error: "Order not found" });
    if (!["accepted", "preparing", "ready", "served"].includes(order.status)) {
      return res
        .status(400)
        .json({ error: "Cannot add items to this order (wrong status)" });
    }

    const newItems = await Promise.all(
      items.map(async (item: any) => {
        let validDishId: string | null = null;
        if (item.dishId) {
          const dish = await prisma.dish.findUnique({
            where: { id: item.dishId },
            select: { id: true },
          });
          if (dish) validDishId = dish.id;
        }
        return prisma.orderItem.create({
          data: {
            orderId: id,
            dishId: validDishId,
            dishName: formatOrderItemName(item),
            portionType: item.portion || "full",
            quantity: item.quantity || 1,
            unitPrice: item.unitPrice || 0,
            lineTotal: (item.unitPrice || 0) * (item.quantity || 1),
          },
        });
      }),
    );

    await incrementDishTotalOrders(newItems);

    const addedTotal = newItems.reduce((s, i) => s + Number(i.lineTotal), 0);
    await prisma.order.update({
      where: { id },
      data: {
        subtotal: { increment: addedTotal },
        totalAmount: { increment: addedTotal },
        status: order.status === "served" ? "preparing" : order.status,
        hasNewItems: true,
      },
    });

    const updated = await prisma.order.findUnique({
      where: { id },
      include: {
        items: true,
        customer: { select: { name: true, phone: true } },
      },
    });

    if (io) {
      io.to(`restaurant:${order.restaurantId}`).emit("order_updated", updated);
      io.to(`restaurant:${order.restaurantId}`).emit("new_round", {
        orderId: id,
        newItems,
        tableNumber: order.tableNumber,
      });
      io.to(`order:${id}`).emit("order_status", {
        orderId: id,
        status: updated?.status,
      });
    }

    res.json({ success: true, newItems, order: updated });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to add items" });
  }
});

// GET order track (live status)
router.get("/:id/track", async (req, res) => {
  try {
    const order = await prisma.order.findUnique({
      where: { id: req.params.id },
      include: {
        items: true,
        restaurant: { select: { name: true, logo: true } },
        customer: { select: { name: true, phone: true } },
      },
    });

    if (!order) return res.status(404).json({ error: "Order not found" });

    res.json({ order });
  } catch (error) {
    res.status(500).json({ error: "Tracking failed" });
  }
});

// POST request bill for a dine-in mobile order
router.post("/:id/request-bill", async (req, res) => {
  try {
    const { id } = req.params;
    const order = await prisma.order.findUnique({ where: { id } });
    if (!order) return res.status(404).json({ error: "Order not found" });
    if (order.orderType !== "dine_in") {
      return res.status(400).json({ error: "Bill requests are only for dine-in orders" });
    }

    const updated = await prisma.order.update({
      where: { id },
      data: {
        billRequested: true,
        status: "completed",
        completedAt: new Date(),
      },
      include: adminOrderInclude,
    });

    if (order.sessionId) {
      await prisma.tableSession.updateMany({
        where: { id: order.sessionId },
        data: { status: "bill_requested" },
      });
    }
    if (order.tableId) {
      await prisma.restaurantTable.update({
        where: { id: order.tableId },
        data: { status: "available" },
      });
    }

    const io = req.app.get("io");
    if (io) {
      io.to(`restaurant:${order.restaurantId}`).emit("bill_requested", {
        orderId: id,
        tableNumber: order.tableNumber,
        billRequested: true,
      });
      io.to(`restaurant:${order.restaurantId}`).emit("order_updated", updated);
      io.to(`order:${id}`).emit("order_status", {
        orderId: id,
        status: "completed",
      });
      if (order.tableId) {
        io.to(`restaurant:${order.restaurantId}`).emit("table_updated", {
          id: order.tableId,
          status: "available",
          tableNumber: order.tableNumber,
        });
      }
    }

    res.json({ success: true, order: updated });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Failed to request bill" });
  }
});

export default router;
