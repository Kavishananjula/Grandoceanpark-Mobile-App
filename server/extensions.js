/**
 * IsuruEats — Backend API Extensions
 * Adds all missing endpoints on top of the existing server:
 *   • GET  /api/home               — home screen combined data
 *   • GET  /api/restaurants/:id    — restaurant detail
 *   • GET  /api/restaurants/:id/menu — full menu by category
 *   • GET  /api/restaurants/:id/banners
 *   • GET  /api/restaurants/:id/offers
 *   • GET  /api/items/:id          — dish detail with addons (alias)
 *   • GET  /api/dishes/popular     — popular / best-seller items
 *   • GET  /api/dishes/search      — search items
 *   • GET  /api/specials/:id       — single special offer
 *   • Admin dashboard, orders (SSE), categories, dishes, offers, banners, tables
 *   • Super-admin dashboard, users, analytics, restaurant stats
 *   • SSE  /api/admin/orders/live  — real-time order stream
 */

"use strict";
const crypto = require("crypto");

// ─── SSE clients registry ─────────────────────────────────────────
// Map: restaurantId (string) → Set<Response>
const sseClients = new Map();

function broadcastToRestaurant(restaurantId, eventName, data) {
  const rid = String(restaurantId);
  const clients = sseClients.get(rid);
  if (!clients || clients.size === 0) return;
  const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

module.exports = function installExtensions(app, db) {
  // ── helpers ───────────────────────────────────────────────────────
  const all = (sql, p = []) =>
    new Promise((res, rej) =>
      db.all(sql, p, (e, rows) => (e ? rej(e) : res(rows || []))),
    );
  const get = (sql, p = []) =>
    new Promise((res, rej) =>
      db.get(sql, p, (e, row) => (e ? rej(e) : res(row || null))),
    );
  const run = (sql, p = []) =>
    new Promise((res, rej) =>
      db.run(sql, p, function (e) {
        e ? rej(e) : res({ id: this.lastID, changes: this.changes });
      }),
    );

  // ── ensure new tables ───────────────────────────────────────────
  db.serialize(() => {
    db.run(`CREATE TABLE IF NOT EXISTS banners(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      restaurant_id INTEGER,
      title TEXT NOT NULL,
      subtitle TEXT,
      image TEXT,
      link_type TEXT DEFAULT 'none',
      link_value TEXT,
      badge_text TEXT,
      background_color TEXT,
      is_active INTEGER DEFAULT 1,
      sort_order INTEGER DEFAULT 0,
      created_at INTEGER
    )`);

    db.run(`CREATE TABLE IF NOT EXISTS customer_phones(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phone TEXT UNIQUE NOT NULL,
      name TEXT,
      created_at INTEGER
    )`);

    // Ensure columns exist on specials for new fields
    const ensureCol = (t, col, def) =>
      db.run(`ALTER TABLE ${t} ADD COLUMN ${col} ${def}`, () => {});
    ensureCol("specials", "is_active", "INTEGER DEFAULT 1");
    ensureCol("category_items", "is_popular", "INTEGER DEFAULT 0");
    ensureCol("category_items", "is_featured", "INTEGER DEFAULT 0");
    ensureCol("category_items", "half_price", "REAL DEFAULT 0");
    ensureCol("orders", "customer_note", "TEXT DEFAULT ''");
    ensureCol("orders", "restaurant_id", "INTEGER");
    ensureCol("orders", "contact_phone", "TEXT DEFAULT ''");
  });

  // ════════════════════════════════════════════════════════════════
  // 🏠 HOME SCREEN API
  // ════════════════════════════════════════════════════════════════

  app.get("/api/home", async (req, res) => {
    const rid = req.query.restaurant_id;
    const ridFilter = rid ? "AND restaurant_id = ?" : "";
    const ridParam = rid ? [rid] : [];

    try {
      const [specials, categories, popularItems, restaurantInfo, banners] =
        await Promise.all([
          all(
            `SELECT * FROM specials WHERE 1=1 ${rid ? "AND restaurant_id=?" : ""} ORDER BY sort ASC LIMIT 10`,
            rid ? [rid] : [],
          ),
          all(
            `SELECT * FROM categories WHERE 1=1 ${rid ? "AND restaurant_id=?" : ""} ORDER BY sort ASC`,
            rid ? [rid] : [],
          ),
          all(
            `SELECT ci.*, c.label as category_label FROM category_items ci
             LEFT JOIN categories c ON ci.category_id = c.id
             WHERE ci.enabled=1 AND ci.is_best_seller=1
             ${rid ? "AND ci.restaurant_id=?" : ""}
             ORDER BY ci.sort ASC LIMIT 12`,
            rid ? [rid] : [],
          ),
          rid
            ? get(
                "SELECT id, name, logo, address, phone, city FROM restaurants WHERE id=?",
                [rid],
              )
            : null,
          all(
            `SELECT * FROM banners WHERE is_active=1 ${rid ? "AND (restaurant_id=? OR restaurant_id IS NULL)" : ""}
             ORDER BY sort_order ASC LIMIT 8`,
            rid ? [rid] : [],
          ),
        ]);

      res.json({
        specials: specials.map(normalizeSpecial),
        categories: categories.map(normalizeCat),
        popularItems: popularItems.map(normalizeDish),
        restaurantInfo: restaurantInfo || null,
        banners: banners.map(normalizeBanner),
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 🏪 RESTAURANT DETAIL & MENU
  // ════════════════════════════════════════════════════════════════

  // List all restaurants
  app.get("/api/restaurants", async (req, res) => {
    try {
      const rows = await all(
        "SELECT id, name, logo, address, city, phone, status FROM restaurants ORDER BY name ASC",
      );
      res.json(
        rows.map((r) => ({
          ...r,
          logo: absUrl(req, r.logo),
          is_open: r.status !== "inactive",
          rating: 4.5,
        })),
      );
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Restaurant detail (already partially exists, this is a complete version)
  app.get("/api/restaurants/:id", async (req, res) => {
    try {
      const r = await get("SELECT * FROM restaurants WHERE id=?", [
        req.params.id,
      ]);
      if (!r) return res.status(404).json({ error: "not_found" });
      res.json({
        ...r,
        logo: absUrl(req, r.logo),
        is_open: r.status !== "inactive",
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Full menu grouped by category
  app.get("/api/restaurants/:id/menu", async (req, res) => {
    const rid = req.params.id;
    try {
      const tenantCats = await all(
        "SELECT * FROM categories WHERE restaurant_id=? ORDER BY sort ASC, id ASC",
        [rid],
      );
      const cats = tenantCats.length
        ? tenantCats
        : await all(
            "SELECT * FROM categories WHERE restaurant_id IS NULL ORDER BY sort ASC, id ASC",
          );
      const catIds = cats.map((c) => Number(c.id)).filter(Number.isFinite);
      if (!catIds.length) {
        return res.json({
          ok: true,
          categories: [],
          menu: [],
          restaurant_id: rid,
        });
      }
      const placeholders = catIds.map(() => "?").join(",");
      const items = await all(
        `
        SELECT ci.*, sub.label as subcategory_label
        FROM category_items ci
        LEFT JOIN subcategories sub ON ci.subcategory_id = sub.id
        WHERE ci.enabled=1 AND ci.category_id IN (${placeholders})
        ORDER BY ci.sort ASC, ci.id ASC
      `,
        catIds,
      );

      const subRows = await all(
        `SELECT * FROM subcategories WHERE category_id IN (${placeholders}) ORDER BY sort ASC, id ASC`,
        catIds,
      );
      const menu = cats.map((cat) => {
        const catSubs = subRows
          .filter((s) => Number(s.category_id) === Number(cat.id))
          .map((s) => ({
            id: String(s.id),
            name: s.label,
            label: s.label,
            image: s.image || "",
          }));
        const dishes = items
          .filter((it) => it.category_id === cat.id)
          .map((d) => {
            const dish = normalizeDish(d);
            return {
              ...dish,
              name: dish.title,
              subcategoryId: dish.subcategory_id
                ? String(dish.subcategory_id)
                : null,
              prepTimeMins: d.prep_time_mins || 15,
              totalReviews: d.total_reviews || 0,
            };
          });
        return {
          ...normalizeCat(cat),
          id: String(cat.id),
          name: cat.label,
          subcategories: catSubs,
          dishes,
          items: dishes,
        };
      });
      res.json({ ok: true, categories: menu, menu, restaurant_id: rid });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Banners for restaurant
  app.get("/api/restaurants/:id/banners", async (req, res) => {
    try {
      const rows = await all(
        "SELECT * FROM banners WHERE is_active=1 AND (restaurant_id=? OR restaurant_id IS NULL) ORDER BY sort_order ASC",
        [req.params.id],
      );
      res.json(rows.map(normalizeBanner));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Offers for restaurant
  app.get("/api/restaurants/:id/offers", async (req, res) => {
    try {
      const rows = await all(
        "SELECT * FROM specials WHERE restaurant_id=? AND (is_active IS NULL OR is_active=1) ORDER BY sort ASC",
        [req.params.id],
      );
      res.json(rows.map(normalizeSpecial));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 🍽️ DISH / ITEMS API
  // ════════════════════════════════════════════════════════════════

  // Dish detail (alias of /api/category-items/:id for mobile)
  app.get("/api/items/:id", async (req, res) => {
    try {
      const item = await get("SELECT * FROM category_items WHERE id=?", [
        req.params.id,
      ]);
      if (!item) return res.status(404).json({ error: "not_found" });
      res.json(normalizeDish(item));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Popular dishes
  app.get("/api/dishes/popular", async (req, res) => {
    const rid = req.query.restaurant_id;
    try {
      const rows = await all(
        `SELECT ci.*, c.label as category_label FROM category_items ci
         LEFT JOIN categories c ON ci.category_id=c.id
         WHERE ci.enabled=1 AND ci.is_best_seller=1
         ${rid ? "AND ci.restaurant_id=?" : ""}
         ORDER BY ci.sort ASC LIMIT 16`,
        rid ? [rid] : [],
      );
      res.json(rows.map(normalizeDish));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Search dishes
  app.get("/api/dishes/search", async (req, res) => {
    const q = String(req.query.q || "").trim();
    const rid = req.query.restaurant_id;
    if (!q) return res.json([]);
    try {
      const rows = await all(
        `SELECT ci.*, c.label as category_label FROM category_items ci
         LEFT JOIN categories c ON ci.category_id=c.id
         WHERE ci.enabled=1 AND ci.title LIKE ?
         ${rid ? "AND ci.restaurant_id=?" : ""}
         ORDER BY ci.is_best_seller DESC, ci.sort ASC LIMIT 30`,
        rid ? [`%${q}%`, rid] : [`%${q}%`],
      );
      res.json(rows.map(normalizeDish));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Single special
  app.get("/api/specials/:id", async (req, res) => {
    try {
      const s = await get("SELECT * FROM specials WHERE id=?", [req.params.id]);
      if (!s) return res.status(404).json({ error: "not_found" });
      res.json(normalizeSpecial(s));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 📦 ORDER APIs (Mobile)
  // ════════════════════════════════════════════════════════════════

  // Get orders (by phone in header/query, or all)
  app.get("/api/orders", async (req, res) => {
    const phone = req.query.phone || req.headers["x-customer-phone"];
    try {
      let rows;
      if (phone) {
        rows = await all(
          "SELECT * FROM orders WHERE contact_phone=? ORDER BY created_at DESC LIMIT 50",
          [String(phone).trim()],
        );
      } else {
        rows = await all(
          "SELECT * FROM orders ORDER BY created_at DESC LIMIT 100",
        );
      }

      const enriched = await Promise.all(
        rows.map(async (o) => {
          const items = await all(
            "SELECT * FROM order_items WHERE order_id=? ORDER BY id ASC",
            [o.id],
          );
          return {
            ...normalizeOrder(o),
            items: items.map(normalizeOrderItem),
          };
        }),
      );
      res.json(enriched);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Order detail
  app.get("/api/orders/:id", async (req, res) => {
    try {
      const order = await get("SELECT * FROM orders WHERE id=?", [
        req.params.id,
      ]);
      if (!order) return res.status(404).json({ error: "not_found" });
      const items = await all(
        "SELECT * FROM order_items WHERE order_id=? ORDER BY id ASC",
        [req.params.id],
      );
      const restaurant = order.restaurant_id
        ? await get(
            "SELECT id, name, logo, phone FROM restaurants WHERE id=?",
            [order.restaurant_id],
          )
        : null;
      res.json({
        ...normalizeOrder(order),
        items: items.map(normalizeOrderItem),
        restaurant: restaurant || null,
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Track order (alias with richer status timeline)
  app.get("/api/orders/:id/track", async (req, res) => {
    try {
      const order = await get("SELECT * FROM orders WHERE id=?", [
        req.params.id,
      ]);
      if (!order) return res.status(404).json({ error: "not_found" });
      const items = await all(
        "SELECT * FROM order_items WHERE order_id=? ORDER BY id ASC",
        [req.params.id],
      );
      const restaurant = order.restaurant_id
        ? await get(
            "SELECT id, name, logo, phone FROM restaurants WHERE id=?",
            [order.restaurant_id],
          )
        : null;

      const statusFlow = [
        "pending",
        "accepted",
        "preparing",
        "ready",
        "out_for_delivery",
        "delivered",
      ];
      const currentIdx = statusFlow.indexOf(order.status);
      const normalizedItems = items.map(normalizeOrderItem);
      const normalizedOrder = normalizeOrder(order);

      const timeline = statusFlow.map((s, i) => ({
        status: s,
        label: humanStatus(s),
        completed: i <= currentIdx,
        active: i === currentIdx,
        time:
          i <= currentIdx
            ? new Date(order.last_status_at || order.created_at).toISOString()
            : null,
      }));

      res.json({
        id: order.id,
        status: order.status,
        order_type: order.order_type,
        orderType: order.order_type,
        table_no: order.table_no,
        tableNumber: order.table_no,
        timeline,
        estimated_minutes: currentIdx < 2 ? 25 : currentIdx < 4 ? 15 : 5,
        estimatedPrepTime: currentIdx < 2 ? 25 : currentIdx < 4 ? 15 : 5,
        created_at: order.created_at,
        order: {
          ...normalizedOrder,
          orderNumber: normalizedOrder.order_number,
          orderType: normalizedOrder.order_type,
          tableNumber: normalizedOrder.table_no,
          customer: {
            name: normalizedOrder.contact_name,
            phone: normalizedOrder.contact_phone,
            address: normalizedOrder.contact_address,
          },
          items: normalizedItems,
          restaurant: restaurant || null,
        },
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Cancel order
  app.post("/api/orders/:id/cancel", async (req, res) => {
    try {
      const order = await get("SELECT * FROM orders WHERE id=?", [
        req.params.id,
      ]);
      if (!order) return res.status(404).json({ error: "not_found" });
      if (["delivered", "completed", "cancelled"].includes(order.status))
        return res.status(400).json({ error: "cannot_cancel" });
      await run(
        "UPDATE orders SET status='cancelled', last_status_at=? WHERE id=?",
        [Date.now(), req.params.id],
      );
      broadcastToRestaurant(order.restaurant_id, "order_cancelled", {
        orderId: req.params.id,
      });
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Request bill (dine-in)
  app.post("/api/orders/:id/request-bill", async (req, res) => {
    const id = String(req.params.id || "").trim();
    try {
      const order = await get("SELECT * FROM orders WHERE id=?", [id]);
      if (!order) return res.status(404).json({ error: "not_found" });
      if (String(order.order_type || "") !== "dinein")
        return res.status(400).json({ error: "not_dinein_order" });
      if (order.table_no == null)
        return res.status(400).json({ error: "missing_table" });

      const now = Date.now();
      await run(
        "UPDATE orders SET bill_requested=1, bill_requested_at=? WHERE id=?",
        [now, id],
      );
      await run(
        "UPDATE restaurant_tables SET status='billing' WHERE restaurant_id=? AND table_no=?",
        [order.restaurant_id, String(order.table_no)],
      );

      broadcastToRestaurant(order.restaurant_id, "bill_requested", {
        orderId: id,
        tableNo: order.table_no,
        requestedAt: now,
      });
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Mark bill printed (complete dine-in order + release table)
  app.post("/api/admin/orders/:id/bill-printed", async (req, res) => {
    const id = String(req.params.id || "").trim();
    try {
      const order = await get("SELECT * FROM orders WHERE id=?", [id]);
      if (!order) return res.status(404).json({ error: "not_found" });

      const now = Date.now();
      await run(
        "UPDATE orders SET bill_requested=0, bill_printed_at=?, status='completed', last_status_at=? WHERE id=?",
        [now, now, id],
      );
      await run("UPDATE orders SET has_new_items=0 WHERE id=?", [id]);
      await run("UPDATE order_items SET is_new=0 WHERE order_id=?", [id]);

      if (
        String(order.order_type || "") === "dinein" &&
        order.table_no != null
      ) {
        await run(
          "UPDATE restaurant_tables SET status='available', current_order_id=NULL WHERE restaurant_id=? AND table_no=?",
          [order.restaurant_id, String(order.table_no)],
        );
      }

      const updated = await get("SELECT * FROM orders WHERE id=?", [id]);
      broadcastToRestaurant(order.restaurant_id, "bill_printed", {
        orderId: id,
        tableNo: order.table_no,
        printedAt: now,
      });
      broadcastToRestaurant(order.restaurant_id, "order_updated", {
        orderId: id,
        status: "completed",
        order: normalizeOrder(updated),
      });
      res.json({ ok: true, order: normalizeOrder(updated) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 📡 SSE — REAL-TIME ORDER STREAM FOR RESTAURANT ADMIN
  // ════════════════════════════════════════════════════════════════

  app.get("/api/admin/orders/live", (req, res) => {
    const rid = String(
      req.query.restaurant_id || req.headers["x-restaurant-id"] || "",
    );

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.flushHeaders();

    // Register client
    if (!sseClients.has(rid)) sseClients.set(rid, new Set());
    sseClients.get(rid).add(res);

    // Send a heartbeat immediately
    res.write(`event: connected\ndata: {"ok":true}\n\n`);

    // Heartbeat every 25s
    const hb = setInterval(() => {
      try {
        res.write(": heartbeat\n\n");
      } catch {
        clearInterval(hb);
      }
    }, 25000);

    req.on("close", () => {
      clearInterval(hb);
      const clients = sseClients.get(rid);
      if (clients) {
        clients.delete(res);
        if (clients.size === 0) sseClients.delete(rid);
      }
    });
  });

  // ════════════════════════════════════════════════════════════════
  // 🏪 ADMIN — DASHBOARD
  // ════════════════════════════════════════════════════════════════

  app.get("/api/admin/dashboard", async (req, res) => {
    const rid = req.query.restaurant_id || req.headers["x-restaurant-id"];
    if (!rid) return res.status(400).json({ error: "restaurant_id required" });

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const t0 = todayStart.getTime();

    try {
      const [
        todayOrders,
        todayRevenue,
        pendingOrders,
        preparingOrders,
        totalOrders,
        weekRevenue,
        topDishes,
        recentOrders,
      ] = await Promise.all([
        get(
          `SELECT COUNT(*) AS c FROM orders WHERE restaurant_id=? AND created_at>=?`,
          [rid, t0],
        ),
        get(
          `SELECT COALESCE(SUM(total),0) AS v FROM orders WHERE restaurant_id=? AND created_at>=? AND status NOT IN ('cancelled','rejected')`,
          [rid, t0],
        ),
        get(
          `SELECT COUNT(*) AS c FROM orders WHERE restaurant_id=? AND status='pending'`,
          [rid],
        ),
        get(
          `SELECT COUNT(*) AS c FROM orders WHERE restaurant_id=? AND status IN ('accepted','preparing')`,
          [rid],
        ),
        get(`SELECT COUNT(*) AS c FROM orders WHERE restaurant_id=?`, [rid]),
        get(
          `SELECT COALESCE(SUM(total),0) AS v FROM orders WHERE restaurant_id=? AND created_at>=? AND status NOT IN ('cancelled','rejected')`,
          [rid, t0 - 7 * 86400000],
        ),
        all(
          `SELECT oi.name, SUM(oi.quantity) AS total_qty, SUM(oi.price*oi.quantity) AS revenue
             FROM order_items oi JOIN orders o ON oi.order_id=o.id
             WHERE o.restaurant_id=? AND o.created_at>=? AND o.status NOT IN ('cancelled','rejected')
             GROUP BY oi.name ORDER BY total_qty DESC LIMIT 5`,
          [rid, t0 - 30 * 86400000],
        ),
        all(
          `SELECT o.*, (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id=o.id) AS item_count
             FROM orders o WHERE o.restaurant_id=? ORDER BY o.created_at DESC LIMIT 10`,
          [rid],
        ),
      ]);

      // Orders by hour (today)
      const hourlyRaw = await all(
        `SELECT (cast(created_at/3600000 as int)*3600000) AS hour, COUNT(*) AS cnt, SUM(total) AS rev
         FROM orders WHERE restaurant_id=? AND created_at>=? GROUP BY hour ORDER BY hour`,
        [rid, t0],
      );

      res.json({
        todayOrders: todayOrders?.c || 0,
        todayRevenue: todayRevenue?.v || 0,
        pendingOrders: pendingOrders?.c || 0,
        preparingOrders: preparingOrders?.c || 0,
        totalOrders: totalOrders?.c || 0,
        weekRevenue: weekRevenue?.v || 0,
        topDishes: topDishes,
        recentOrders: recentOrders.map(normalizeOrder),
        ordersByHour: hourlyRaw,
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 🏪 ADMIN — ORDERS
  // ════════════════════════════════════════════════════════════════

  app.get("/api/admin/orders", async (req, res) => {
    const rid = req.query.restaurant_id || req.headers["x-restaurant-id"];
    if (!rid) return res.status(400).json({ error: "restaurant_id required" });

    const { status, type, date, limit = 50, offset = 0 } = req.query;
    let where = "WHERE o.restaurant_id=?";
    const params = [rid];

    if (status && status !== "all") {
      where += " AND o.status=?";
      params.push(status);
    }
    if (type) {
      where += " AND o.order_type=?";
      params.push(type);
    }
    if (date === "today") {
      const t0 = new Date();
      t0.setHours(0, 0, 0, 0);
      where += " AND o.created_at>=?";
      params.push(t0.getTime());
    }

    try {
      const orders = await all(
        `SELECT o.* FROM orders o ${where} ORDER BY o.created_at DESC LIMIT ? OFFSET ?`,
        [...params, Number(limit), Number(offset)],
      );

      const enriched = await Promise.all(
        orders.map(async (o) => {
          const items = await all(
            "SELECT * FROM order_items WHERE order_id=? ORDER BY id ASC",
            [o.id],
          );
          return { ...normalizeOrder(o), items: items.map(normalizeOrderItem) };
        }),
      );

      const total = await get(
        `SELECT COUNT(*) AS c FROM orders o ${where}`,
        params,
      );
      res.json({ orders: enriched, total: total?.c || 0 });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Update order status (broadcasts SSE)
  app.put("/api/admin/orders/:id/status", async (req, res) => {
    const id = req.params.id;
    const status = String(req.body?.status || "").trim();
    const estimatedTime = req.body?.estimated_time || null;

    const valid = [
      "pending",
      "accepted",
      "preparing",
      "ready",
      "out_for_delivery",
      "delivered",
      "completed",
      "cancelled",
      "rejected",
    ];
    if (!valid.includes(status))
      return res.status(400).json({ error: "invalid_status" });

    try {
      const order = await get("SELECT * FROM orders WHERE id=?", [id]);
      if (!order) return res.status(404).json({ error: "not_found" });

      await run("UPDATE orders SET status=?, last_status_at=? WHERE id=?", [
        status,
        Date.now(),
        id,
      ]);
      const updated = await get("SELECT * FROM orders WHERE id=?", [id]);

      // Broadcast SSE to all connected restaurant admin clients
      broadcastToRestaurant(order.restaurant_id, "order_updated", {
        orderId: id,
        status,
        order: normalizeOrder(updated),
      });

      res.json({ ok: true, order: normalizeOrder(updated) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Reject order
  app.put("/api/admin/orders/:id/reject", async (req, res) => {
    const id = req.params.id;
    const reason = String(req.body?.reason || "Out of stock");
    try {
      await run(
        "UPDATE orders SET status='rejected', last_status_at=? WHERE id=?",
        [Date.now(), id],
      );
      const updated = await get("SELECT * FROM orders WHERE id=?", [id]);
      broadcastToRestaurant(updated?.restaurant_id, "order_rejected", {
        orderId: id,
        reason,
      });
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // Today order stats (shortcut)
  app.get("/api/admin/orders/stats", async (req, res) => {
    const rid = req.query.restaurant_id || req.headers["x-restaurant-id"];
    if (!rid) return res.status(400).json({ error: "restaurant_id required" });
    const t0 = new Date();
    t0.setHours(0, 0, 0, 0);
    try {
      const rows = await all(
        `SELECT status, COUNT(*) AS cnt, COALESCE(SUM(total),0) AS rev
         FROM orders WHERE restaurant_id=? AND created_at>=?
         GROUP BY status`,
        [rid, t0.getTime()],
      );
      res.json(rows);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 🏪 ADMIN — CATEGORIES
  // ════════════════════════════════════════════════════════════════

  app.get("/api/admin/categories", async (req, res) => {
    const rid = req.query.restaurant_id || req.headers["x-restaurant-id"];
    if (!rid) return res.status(400).json({ error: "restaurant_id required" });
    try {
      const cats = await all(
        "SELECT * FROM categories WHERE restaurant_id=? ORDER BY sort ASC",
        [rid],
      );
      const counts = await all(
        "SELECT category_id, COUNT(*) AS cnt FROM category_items WHERE restaurant_id=? GROUP BY category_id",
        [rid],
      );
      const countMap = Object.fromEntries(
        counts.map((c) => [c.category_id, c.cnt]),
      );
      res.json(
        cats.map((c) => ({
          ...normalizeCat(c),
          item_count: countMap[c.id] || 0,
        })),
      );
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/admin/categories", async (req, res) => {
    const rid = req.body?.restaurant_id || req.headers["x-restaurant-id"];
    const { label, image, sort = 0 } = req.body || {};
    if (!rid || !label)
      return res
        .status(400)
        .json({ error: "restaurant_id and label required" });
    const slug = `${toSlug(label)}-${rid}-${Date.now()}`;
    try {
      const r = await run(
        "INSERT INTO categories(label, slug, image, sort, restaurant_id) VALUES (?,?,?,?,?)",
        [label, slug, image || "", sort, rid],
      );
      const cat = await get("SELECT * FROM categories WHERE id=?", [r.id]);
      res.json({ ok: true, category: normalizeCat(cat) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/admin/categories/:id", async (req, res) => {
    const { label, image, sort, enabled } = req.body || {};
    try {
      const existing = await get("SELECT * FROM categories WHERE id=?", [
        req.params.id,
      ]);
      if (!existing) return res.status(404).json({ error: "not_found" });
      await run(
        "UPDATE categories SET label=COALESCE(?,label), image=COALESCE(?,image), sort=COALESCE(?,sort) WHERE id=?",
        [label || null, image || null, sort ?? null, req.params.id],
      );
      const updated = await get("SELECT * FROM categories WHERE id=?", [
        req.params.id,
      ]);
      res.json({ ok: true, category: normalizeCat(updated) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/admin/categories/:id", async (req, res) => {
    try {
      await run("DELETE FROM categories WHERE id=?", [req.params.id]);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 🏪 ADMIN — DISHES / MENU ITEMS
  // ════════════════════════════════════════════════════════════════

  app.get("/api/admin/dishes", async (req, res) => {
    const rid = req.query.restaurant_id || req.headers["x-restaurant-id"];
    if (!rid) return res.status(400).json({ error: "restaurant_id required" });
    const { category_id, available } = req.query;
    let where = "WHERE ci.restaurant_id=?";
    const params = [rid];
    if (category_id) {
      where += " AND ci.category_id=?";
      params.push(category_id);
    }
    if (available !== undefined) {
      where += " AND ci.enabled=?";
      params.push(available === "true" ? 1 : 0);
    }
    try {
      const dishes = await all(
        `SELECT ci.*, c.label as category_label FROM category_items ci
         LEFT JOIN categories c ON ci.category_id=c.id
         ${where} ORDER BY ci.sort ASC`,
        params,
      );
      res.json(dishes.map(normalizeDish));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/admin/dishes", async (req, res) => {
    const rid = req.body?.restaurant_id || req.headers["x-restaurant-id"];
    const {
      category_id,
      title,
      description,
      price,
      image,
      allow_half,
      allow_full,
      addons,
    } = req.body || {};
    if (!rid || !title || !price)
      return res
        .status(400)
        .json({ error: "restaurant_id, title, price required" });
    try {
      const sort =
        (
          await get(
            "SELECT MAX(sort) AS m FROM category_items WHERE restaurant_id=?",
            [rid],
          )
        )?.m + 1 || 0;
      const r = await run(
        `INSERT INTO category_items(restaurant_id, category_id, title, description, price, image,
         allow_half, allow_full, addons, enabled, sort)
         VALUES (?,?,?,?,?,?,?,?,?,1,?)`,
        [
          rid,
          category_id || null,
          title,
          description || "",
          price,
          image || "",
          allow_half ? 1 : 0,
          allow_full !== false ? 1 : 0,
          JSON.stringify(addons || []),
          sort,
        ],
      );
      const dish = await get("SELECT * FROM category_items WHERE id=?", [r.id]);
      res.json({ ok: true, dish: normalizeDish(dish) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/admin/dishes/:id", async (req, res) => {
    const {
      title,
      description,
      price,
      image,
      allow_half,
      allow_full,
      addons,
      category_id,
      sort,
      is_best_seller,
    } = req.body || {};
    try {
      const existing = await get("SELECT * FROM category_items WHERE id=?", [
        req.params.id,
      ]);
      if (!existing) return res.status(404).json({ error: "not_found" });
      await run(
        `UPDATE category_items SET
        title=COALESCE(?,title), description=COALESCE(?,description),
        price=COALESCE(?,price), image=COALESCE(?,image),
        allow_half=COALESCE(?,allow_half), allow_full=COALESCE(?,allow_full),
        addons=COALESCE(?,addons), category_id=COALESCE(?,category_id),
        sort=COALESCE(?,sort), is_best_seller=COALESCE(?,is_best_seller)
        WHERE id=?`,
        [
          title || null,
          description || null,
          price || null,
          image || null,
          allow_half != null ? +allow_half : null,
          allow_full != null ? +allow_full : null,
          addons != null ? JSON.stringify(addons) : null,
          category_id || null,
          sort ?? null,
          is_best_seller != null ? +is_best_seller : null,
          req.params.id,
        ],
      );
      const updated = await get("SELECT * FROM category_items WHERE id=?", [
        req.params.id,
      ]);
      res.json({ ok: true, dish: normalizeDish(updated) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/admin/dishes/:id", async (req, res) => {
    try {
      await run("DELETE FROM category_items WHERE id=?", [req.params.id]);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/admin/dishes/:id/availability", async (req, res) => {
    const enabled =
      req.body?.available !== false && req.body?.enabled !== false ? 1 : 0;
    try {
      await run("UPDATE category_items SET enabled=? WHERE id=?", [
        enabled,
        req.params.id,
      ]);
      res.json({ ok: true, enabled: !!enabled });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/admin/dishes/:id/popular", async (req, res) => {
    const flag = req.body?.popular !== false ? 1 : 0;
    try {
      await run("UPDATE category_items SET is_best_seller=? WHERE id=?", [
        flag,
        req.params.id,
      ]);
      res.json({ ok: true, is_popular: !!flag });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 🏪 ADMIN — OFFERS (SPECIALS)
  // ════════════════════════════════════════════════════════════════

  app.get("/api/admin/offers", async (req, res) => {
    const rid = req.query.restaurant_id || req.headers["x-restaurant-id"];
    if (!rid) return res.status(400).json({ error: "restaurant_id required" });
    try {
      const rows = await all(
        "SELECT * FROM specials WHERE restaurant_id=? ORDER BY sort ASC",
        [rid],
      );
      res.json(rows.map(normalizeSpecial));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/admin/offers", async (req, res) => {
    const rid = req.body?.restaurant_id || req.headers["x-restaurant-id"];
    const {
      title,
      subtitle,
      image,
      discount,
      description,
      serves,
      deal_price,
      includes,
    } = req.body || {};
    if (!rid || !title)
      return res
        .status(400)
        .json({ error: "restaurant_id and title required" });
    try {
      const r = await run(
        `INSERT INTO specials(title, subtitle, image, sort, discount, description, serves, deal_price, includes_json, is_active, restaurant_id)
         VALUES (?,?,?,0,?,?,?,?,?,1,?)`,
        [
          title,
          subtitle || "",
          image || "",
          discount || 0,
          description || "",
          serves || "",
          deal_price || null,
          JSON.stringify(includes || []),
          rid,
        ],
      );
      const offer = await get("SELECT * FROM specials WHERE id=?", [r.id]);
      res.json({ ok: true, offer: normalizeSpecial(offer) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/admin/offers/:id", async (req, res) => {
    const {
      title,
      subtitle,
      image,
      discount,
      description,
      serves,
      deal_price,
      includes,
      is_active,
    } = req.body || {};
    try {
      await run(
        `UPDATE specials SET
        title=COALESCE(?,title), subtitle=COALESCE(?,subtitle), image=COALESCE(?,image),
        discount=COALESCE(?,discount), description=COALESCE(?,description),
        serves=COALESCE(?,serves), deal_price=COALESCE(?,deal_price),
        includes_json=COALESCE(?,includes_json), is_active=COALESCE(?,is_active)
        WHERE id=?`,
        [
          title || null,
          subtitle || null,
          image || null,
          discount || null,
          description || null,
          serves || null,
          deal_price || null,
          includes ? JSON.stringify(includes) : null,
          is_active != null ? +is_active : null,
          req.params.id,
        ],
      );
      const updated = await get("SELECT * FROM specials WHERE id=?", [
        req.params.id,
      ]);
      res.json({ ok: true, offer: normalizeSpecial(updated) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/admin/offers/:id", async (req, res) => {
    try {
      await run("DELETE FROM specials WHERE id=?", [req.params.id]);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 🏪 ADMIN — BANNERS
  // ════════════════════════════════════════════════════════════════

  app.get("/api/admin/banners", async (req, res) => {
    const rid = req.query.restaurant_id || req.headers["x-restaurant-id"];
    if (!rid) return res.status(400).json({ error: "restaurant_id required" });
    try {
      const rows = await all(
        "SELECT * FROM banners WHERE restaurant_id=? ORDER BY sort_order ASC",
        [rid],
      );
      res.json(rows.map(normalizeBanner));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/admin/banners", async (req, res) => {
    const rid = req.body?.restaurant_id || req.headers["x-restaurant-id"];
    const {
      title,
      subtitle,
      image,
      link_type,
      link_value,
      badge_text,
      background_color,
    } = req.body || {};
    if (!rid || !title)
      return res
        .status(400)
        .json({ error: "restaurant_id and title required" });
    try {
      const r = await run(
        `INSERT INTO banners(restaurant_id, title, subtitle, image, link_type, link_value, badge_text, background_color, is_active, sort_order, created_at)
         VALUES (?,?,?,?,?,?,?,?,1,0,?)`,
        [
          rid,
          title,
          subtitle || "",
          image || "",
          link_type || "none",
          link_value || "",
          badge_text || "",
          background_color || "",
          Date.now(),
        ],
      );
      const banner = await get("SELECT * FROM banners WHERE id=?", [r.id]);
      res.json({ ok: true, banner: normalizeBanner(banner) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/admin/banners/:id", async (req, res) => {
    const {
      title,
      subtitle,
      image,
      link_type,
      link_value,
      badge_text,
      is_active,
    } = req.body || {};
    try {
      await run(
        `UPDATE banners SET
        title=COALESCE(?,title), subtitle=COALESCE(?,subtitle), image=COALESCE(?,image),
        link_type=COALESCE(?,link_type), link_value=COALESCE(?,link_value),
        badge_text=COALESCE(?,badge_text), is_active=COALESCE(?,is_active)
        WHERE id=?`,
        [
          title || null,
          subtitle || null,
          image || null,
          link_type || null,
          link_value || null,
          badge_text || null,
          is_active != null ? +is_active : null,
          req.params.id,
        ],
      );
      const updated = await get("SELECT * FROM banners WHERE id=?", [
        req.params.id,
      ]);
      res.json({ ok: true, banner: normalizeBanner(updated) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/admin/banners/:id", async (req, res) => {
    try {
      await run("DELETE FROM banners WHERE id=?", [req.params.id]);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 🏪 ADMIN — RESTAURANT PROFILE
  // ════════════════════════════════════════════════════════════════

  app.get("/api/admin/restaurant", async (req, res) => {
    const rid = req.query.restaurant_id || req.headers["x-restaurant-id"];
    if (!rid) return res.status(400).json({ error: "restaurant_id required" });
    try {
      const r = await get("SELECT * FROM restaurants WHERE id=?", [rid]);
      if (!r) return res.status(404).json({ error: "not_found" });
      res.json({
        ...r,
        logo: absUrl(req, r.logo),
        is_open: r.status !== "inactive",
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/admin/restaurant", async (req, res) => {
    const rid = req.body?.restaurant_id || req.headers["x-restaurant-id"];
    const {
      name,
      address,
      phone,
      email,
      city,
      logo,
      opening_time,
      closing_time,
    } = req.body || {};
    if (!rid) return res.status(400).json({ error: "restaurant_id required" });
    try {
      await run(
        `UPDATE restaurants SET
        name=COALESCE(?,name), address=COALESCE(?,address), phone=COALESCE(?,phone),
        email=COALESCE(?,email), city=COALESCE(?,city), logo=COALESCE(?,logo)
        WHERE id=?`,
        [
          name || null,
          address || null,
          phone || null,
          email || null,
          city || null,
          logo || null,
          rid,
        ],
      );
      const updated = await get("SELECT * FROM restaurants WHERE id=?", [rid]);
      res.json({
        ok: true,
        restaurant: { ...updated, logo: absUrl(req, updated?.logo) },
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/admin/restaurant/status", async (req, res) => {
    const rid = req.body?.restaurant_id || req.headers["x-restaurant-id"];
    const is_open = req.body?.is_open !== false;
    if (!rid) return res.status(400).json({ error: "restaurant_id required" });
    try {
      await run("UPDATE restaurants SET status=? WHERE id=?", [
        is_open ? "active" : "inactive",
        rid,
      ]);
      res.json({ ok: true, is_open });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 🏪 ADMIN — TABLES
  // ════════════════════════════════════════════════════════════════

  app.get("/api/admin/tables", async (req, res) => {
    const rid = req.query.restaurant_id || req.headers["x-restaurant-id"];
    if (!rid) return res.status(400).json({ error: "restaurant_id required" });
    try {
      const tables = await all(
        `SELECT t.*, o.status as order_status, o.total as order_total,
                o.bill_requested as bill_requested, o.bill_requested_at as bill_requested_at,
                o.has_new_items as has_new_items,
                o.order_source as order_source
         FROM restaurant_tables t
         LEFT JOIN orders o ON t.current_order_id=o.id
         WHERE t.restaurant_id=? ORDER BY t.table_no ASC`,
        [rid],
      );
      const now = Date.now();
      const from = now - 4 * 60 * 60 * 1000;
      const to = now + 24 * 60 * 60 * 1000;
      const bookings = await all(
        `SELECT table_id, COUNT(*) as cnt, MIN(booking_time) as next_time
         FROM restaurant_bookings
         WHERE restaurant_id=?
           AND status NOT IN ('cancelled','rejected','completed')
           AND booking_time IS NOT NULL
           AND booking_time BETWEEN ? AND ?
         GROUP BY table_id`,
        [rid, from, to],
      ).catch(() => []);
      const bMap = new Map(
        (bookings || []).map((r) => [
          String(r.table_id),
          { cnt: Number(r.cnt || 0), next: r.next_time || null },
        ]),
      );
      const out = (tables || []).map((t) => {
        const bk = bMap.get(String(t.id));
        const booking_count = bk ? bk.cnt : 0;
        const next_booking_time = bk ? bk.next : null;
        const s = String(t.status || "available");
        const effective_status =
          (s === "available" || !s) && booking_count > 0 ? "booked" : s;
        return {
          ...t,
          status: effective_status,
          booking_count,
          next_booking_time,
        };
      });
      res.json(out);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/admin/tables/:id/status", async (req, res) => {
    const status = String(req.body?.status || "available");
    try {
      await run("UPDATE restaurant_tables SET status=? WHERE id=?", [
        status,
        req.params.id,
      ]);
      res.json({ ok: true, status });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 🏪 ADMIN — REPORTS
  // ════════════════════════════════════════════════════════════════

  app.get("/api/admin/reports/orders", async (req, res) => {
    const rid = req.query.restaurant_id || req.headers["x-restaurant-id"];
    if (!rid) return res.status(400).json({ error: "restaurant_id required" });
    const from = req.query.from
      ? Number(req.query.from)
      : Date.now() - 30 * 86400000;
    const to = req.query.to ? Number(req.query.to) : Date.now();
    try {
      const stats = await all(
        `SELECT status, COUNT(*) AS cnt, COALESCE(SUM(total),0) AS revenue
         FROM orders WHERE restaurant_id=? AND created_at BETWEEN ? AND ?
         GROUP BY status`,
        [rid, from, to],
      );
      const daily = await all(
        `SELECT (cast(created_at/86400000 as int)*86400000) AS day,
         COUNT(*) AS orders, COALESCE(SUM(total),0) AS revenue
         FROM orders WHERE restaurant_id=? AND created_at BETWEEN ? AND ?
         AND status NOT IN ('cancelled','rejected')
         GROUP BY day ORDER BY day`,
        [rid, from, to],
      );
      res.json({ by_status: stats, daily });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/admin/reports/revenue", async (req, res) => {
    const rid = req.query.restaurant_id || req.headers["x-restaurant-id"];
    if (!rid) return res.status(400).json({ error: "restaurant_id required" });
    const period = req.query.period || "weekly";
    const range = period === "monthly" ? 90 * 86400000 : 7 * 86400000;
    const from = Date.now() - range;
    try {
      const data = await all(
        `SELECT (cast(created_at/86400000 as int)*86400000) AS day,
         COALESCE(SUM(total),0) AS revenue, COUNT(*) AS orders
         FROM orders WHERE restaurant_id=? AND created_at>=? AND status NOT IN ('cancelled','rejected')
         GROUP BY day ORDER BY day`,
        [rid, from],
      );
      res.json(data);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 👑 SUPER ADMIN — DASHBOARD
  // ════════════════════════════════════════════════════════════════

  app.get("/api/super/dashboard", async (req, res) => {
    const t0 = new Date();
    t0.setHours(0, 0, 0, 0);
    const today = t0.getTime();

    try {
      const [
        totalRestaurants,
        totalUsers,
        allOrders,
        todayOrders,
        todayRevenue,
        totalRevenue,
        topRestaurants,
      ] = await Promise.all([
        get("SELECT COUNT(*) AS c FROM restaurants"),
        get("SELECT COUNT(*) AS c FROM users WHERE role='customer'"),
        get("SELECT COUNT(*) AS c FROM orders"),
        get(`SELECT COUNT(*) AS c FROM orders WHERE created_at>=?`, [today]),
        get(
          `SELECT COALESCE(SUM(total),0) AS v FROM orders WHERE created_at>=? AND status NOT IN ('cancelled','rejected')`,
          [today],
        ),
        get(
          `SELECT COALESCE(SUM(total),0) AS v FROM orders WHERE status NOT IN ('cancelled','rejected')`,
        ),
        all(`SELECT r.id, r.name, r.logo, r.city,
             COUNT(o.id) AS total_orders,
             COALESCE(SUM(CASE WHEN o.status NOT IN ('cancelled','rejected') THEN o.total ELSE 0 END),0) AS revenue
             FROM restaurants r
             LEFT JOIN orders o ON r.id=o.restaurant_id
             GROUP BY r.id ORDER BY revenue DESC LIMIT 10`),
      ]);

      // Monthly order trend (last 30 days)
      const orderTrend = await all(
        `SELECT (cast(created_at/86400000 as int)*86400000) AS day, COUNT(*) AS cnt
         FROM orders WHERE created_at>=? GROUP BY day ORDER BY day`,
        [today - 30 * 86400000],
      );

      // Revenue by restaurant
      const revenueByRestaurant = await all(
        `SELECT r.name, COALESCE(SUM(o.total),0) AS revenue, r.commission_rate,
         COALESCE(SUM(o.total * COALESCE(r.commission_rate,5)/100),0) AS commission
         FROM restaurants r LEFT JOIN orders o ON r.id=o.restaurant_id
         AND o.status NOT IN ('cancelled','rejected')
         GROUP BY r.id ORDER BY revenue DESC`,
      );

      res.json({
        totalRestaurants: totalRestaurants?.c || 0,
        activeRestaurants: totalRestaurants?.c || 0,
        totalUsers: totalUsers?.c || 0,
        totalOrders: allOrders?.c || 0,
        todayOrders: todayOrders?.c || 0,
        todayRevenue: todayRevenue?.v || 0,
        totalRevenue: totalRevenue?.v || 0,
        restaurantRankings: topRestaurants,
        orderTrends: orderTrend,
        revenueByRestaurant,
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 👑 SUPER ADMIN — USERS
  // ════════════════════════════════════════════════════════════════

  app.get("/api/super/users", async (req, res) => {
    const { role, search, limit = 100 } = req.query;
    let where = "WHERE 1=1";
    const params = [];
    if (role) {
      where += " AND role=?";
      params.push(role);
    }
    if (search) {
      where += " AND (username LIKE ? OR full_name LIKE ? OR email LIKE ?)";
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    try {
      const rows = await all(
        `SELECT id, username, full_name, email, phone, role, restaurant_id, status, created_at
         FROM users ${where} ORDER BY created_at DESC LIMIT ?`,
        [...params, Number(limit)],
      );
      res.json(rows);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/super/users/:id/status", async (req, res) => {
    const status =
      req.body?.status || (req.body?.active ? "active" : "inactive");
    try {
      await run("UPDATE users SET status=? WHERE id=?", [
        status,
        req.params.id,
      ]);
      res.json({ ok: true, status });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 👑 SUPER ADMIN — ANALYTICS
  // ════════════════════════════════════════════════════════════════

  app.get("/api/super/analytics/revenue", async (req, res) => {
    const days = Number(req.query.days || 30);
    const from = Date.now() - days * 86400000;
    try {
      const daily = await all(
        `SELECT (cast(created_at/86400000 as int)*86400000) AS day,
         COALESCE(SUM(total),0) AS revenue,
         COALESCE(SUM(total * (SELECT COALESCE(commission_rate,5)/100 FROM restaurants r WHERE r.id=restaurant_id)),0) AS commission,
         COUNT(*) AS orders
         FROM orders WHERE created_at>=? AND status NOT IN ('cancelled','rejected')
         GROUP BY day ORDER BY day`,
        [from],
      );
      const total = await get(
        "SELECT COALESCE(SUM(total),0) AS revenue FROM orders WHERE created_at>=? AND status NOT IN ('cancelled','rejected')",
        [from],
      );
      res.json({ daily, total: total?.revenue || 0, days });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/super/analytics/orders", async (req, res) => {
    const days = Number(req.query.days || 30);
    const from = Date.now() - days * 86400000;
    try {
      const byStatus = await all(
        `SELECT status, COUNT(*) AS cnt FROM orders WHERE created_at>=? GROUP BY status`,
        [from],
      );
      const byType = await all(
        `SELECT order_type, COUNT(*) AS cnt FROM orders WHERE created_at>=? GROUP BY order_type`,
        [from],
      );
      const daily = await all(
        `SELECT (cast(created_at/86400000 as int)*86400000) AS day, COUNT(*) AS cnt
         FROM orders WHERE created_at>=? GROUP BY day ORDER BY day`,
        [from],
      );
      res.json({ by_status: byStatus, by_type: byType, daily });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.get("/api/super/restaurants/:id/stats", async (req, res) => {
    const rid = req.params.id;
    const t0 = new Date();
    t0.setHours(0, 0, 0, 0);
    try {
      const [restaurant, totalOrders, todayOrders, revenue, topItems] =
        await Promise.all([
          get("SELECT * FROM restaurants WHERE id=?", [rid]),
          get("SELECT COUNT(*) AS c FROM orders WHERE restaurant_id=?", [rid]),
          get(
            `SELECT COUNT(*) AS c FROM orders WHERE restaurant_id=? AND created_at>=?`,
            [rid, t0.getTime()],
          ),
          get(
            "SELECT COALESCE(SUM(total),0) AS v FROM orders WHERE restaurant_id=? AND status NOT IN ('cancelled','rejected')",
            [rid],
          ),
          all(
            `SELECT oi.name, SUM(oi.quantity) AS qty, SUM(oi.price*oi.quantity) AS revenue
             FROM order_items oi JOIN orders o ON oi.order_id=o.id
             WHERE o.restaurant_id=? AND o.status NOT IN ('cancelled','rejected')
             GROUP BY oi.name ORDER BY qty DESC LIMIT 10`,
            [rid],
          ),
        ]);
      res.json({
        restaurant,
        totalOrders: totalOrders?.c || 0,
        todayOrders: todayOrders?.c || 0,
        totalRevenue: revenue?.v || 0,
        commission:
          (revenue?.v || 0) * ((restaurant?.commission_rate || 5) / 100),
        topItems,
      });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 👑 SUPER ADMIN — GLOBAL BANNERS
  // ════════════════════════════════════════════════════════════════

  app.get("/api/super/banners", async (req, res) => {
    try {
      const rows = await all(`
        SELECT b.*, r.name as restaurant_name FROM banners b
        LEFT JOIN restaurants r ON b.restaurant_id=r.id
        ORDER BY b.sort_order ASC`);
      res.json(rows.map(normalizeBanner));
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/super/banners", async (req, res) => {
    const {
      title,
      subtitle,
      image,
      link_type,
      link_value,
      badge_text,
      background_color,
      restaurant_id,
    } = req.body || {};
    if (!title) return res.status(400).json({ error: "title required" });
    try {
      const r = await run(
        `INSERT INTO banners(restaurant_id, title, subtitle, image, link_type, link_value, badge_text, background_color, is_active, sort_order, created_at)
         VALUES (?,?,?,?,?,?,?,?,1,0,?)`,
        [
          restaurant_id || null,
          title,
          subtitle || "",
          image || "",
          link_type || "none",
          link_value || "",
          badge_text || "",
          background_color || "",
          Date.now(),
        ],
      );
      const banner = await get("SELECT * FROM banners WHERE id=?", [r.id]);
      res.json({ ok: true, banner: normalizeBanner(banner) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.put("/api/super/banners/:id", async (req, res) => {
    const {
      title,
      subtitle,
      image,
      link_type,
      link_value,
      badge_text,
      is_active,
      sort_order,
    } = req.body || {};
    try {
      await run(
        `UPDATE banners SET
        title=COALESCE(?,title), subtitle=COALESCE(?,subtitle), image=COALESCE(?,image),
        link_type=COALESCE(?,link_type), link_value=COALESCE(?,link_value),
        badge_text=COALESCE(?,badge_text), is_active=COALESCE(?,is_active),
        sort_order=COALESCE(?,sort_order)
        WHERE id=?`,
        [
          title || null,
          subtitle || null,
          image || null,
          link_type || null,
          link_value || null,
          badge_text || null,
          is_active != null ? +is_active : null,
          sort_order ?? null,
          req.params.id,
        ],
      );
      const updated = await get("SELECT * FROM banners WHERE id=?", [
        req.params.id,
      ]);
      res.json({ ok: true, banner: normalizeBanner(updated) });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.delete("/api/super/banners/:id", async (req, res) => {
    try {
      await run("DELETE FROM banners WHERE id=?", [req.params.id]);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 👑 SUPER ADMIN — RESTAURANT ADMIN ACCOUNTS
  // ════════════════════════════════════════════════════════════════

  app.get("/api/super/restaurants/:id/admins", async (req, res) => {
    try {
      const rows = await all(
        "SELECT id, username, full_name, email, phone, status, created_at FROM users WHERE restaurant_id=? AND role='restaurant_admin'",
        [req.params.id],
      );
      res.json(rows);
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  });

  app.post("/api/super/restaurants/:id/admins", async (req, res) => {
    const rid = req.params.id;
    const { username, password, full_name, email, phone } = req.body || {};
    if (!username || !password)
      return res.status(400).json({ error: "username and password required" });
    try {
      const r = await run(
        "INSERT INTO users(username, password, full_name, email, phone, role, restaurant_id, status, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
        [
          username,
          password,
          full_name || "",
          email || "",
          phone || "",
          "restaurant_admin",
          rid,
          "active",
          Date.now(),
        ],
      );
      res.json({
        ok: true,
        admin: { id: r.id, username, full_name, email, phone },
      });
    } catch (e) {
      if (String(e.message).includes("UNIQUE"))
        return res.status(409).json({ error: "username_taken" });
      res.status(500).json({ error: e.message });
    }
  });

  // ════════════════════════════════════════════════════════════════
  // 📦 ORDERS — SSE BROADCAST HOOK (called after POST /api/orders)
  // ════════════════════════════════════════════════════════════════
  // Intercept the existing order creation response to broadcast SSE
  // We use a middleware that wraps res.json to fire broadcasts
  app.use("/api/orders", (req, res, next) => {
    if (req.method !== "POST") return next();
    const originalJson = res.json.bind(res);
    res.json = (body) => {
      // After successful order creation, broadcast to restaurant admin
      if (body && (body.ok || body.id)) {
        const orderId = body.id || body.orderId;
        const rid = req.body?.restaurant_id;
        if (rid && orderId) {
          setTimeout(
            () =>
              broadcastToRestaurant(rid, "new_order", {
                orderId,
                message: `New order #${String(orderId).slice(-6).toUpperCase()}!`,
                type: req.body?.orderType || "delivery",
              }),
            100,
          );
        }
      }
      return originalJson(body);
    };
    next();
  });

  // ════════════════════════════════════════════════════════════════
  // 🔧 SHARED UTILITY — broadcastToRestaurant exposed for index.js
  // ════════════════════════════════════════════════════════════════
  app.broadcastToRestaurant = broadcastToRestaurant;

  console.log("✅ IsuruEats API extensions loaded");
};

// ─── Normalizers ──────────────────────────────────────────────────

function normalizeSpecial(s) {
  if (!s) return null;
  let includes = [];
  try {
    includes = JSON.parse(s.includes_json || "[]");
  } catch {}
  return {
    id: s.id,
    title: s.title,
    subtitle: s.subtitle || "",
    image: s.image || "",
    description: s.description || "",
    discount: s.discount || 0,
    deal_price: s.deal_price || null,
    serves: s.serves || "",
    includes,
    is_active: s.is_active !== 0,
    restaurant_id: s.restaurant_id,
  };
}

function normalizeCat(c) {
  if (!c) return null;
  return {
    id: c.id,
    label: c.label,
    name: c.label,
    slug: c.slug || String(c.label).toLowerCase().replace(/\s+/g, "-"),
    image: c.image || "",
    icon: c.icon || null,
    sort: c.sort || 0,
    restaurant_id: c.restaurant_id,
    use_subcategories: !!c.use_subcategories,
  };
}

function normalizeDish(d) {
  if (!d) return null;
  let addons = [];
  try {
    addons = JSON.parse(d.addons || "[]");
  } catch {}
  return {
    id: d.id,
    title: d.title,
    name: d.title,
    description: d.description || "",
    price: d.price || 0,
    half_price: d.half_price || Math.round((d.price || 0) * 0.6),
    image: d.image || "",
    allow_half: !!d.allow_half,
    allow_full: d.allow_full !== 0,
    is_half_available: !!d.allow_half,
    addons: addons.filter((a) => a && a.label),
    category_id: d.category_id,
    category_label: d.category_label || "",
    subcategory_id: d.subcategory_id,
    is_best_seller: !!d.is_best_seller,
    is_popular: !!d.is_best_seller,
    enabled: d.enabled !== 0,
    is_available: d.enabled !== 0,
    sort: d.sort || 0,
    restaurant_id: d.restaurant_id,
  };
}

function normalizeOrder(o) {
  if (!o) return null;
  const statusLabel = humanStatus(o.status);
  return {
    id: o.id,
    order_number: `IS-${String(o.id).slice(-6).toUpperCase()}`,
    status: o.status,
    status_label: statusLabel,
    order_type: o.order_type || "delivery",
    order_source: o.order_source || "mobile",
    table_no: o.table_no || null,
    contact_name: o.contact_name,
    contact_phone: o.contact_phone || "",
    contact_address: o.contact_address || "",
    method: o.method,
    payment_method: o.method,
    subtotal: o.subtotal || 0,
    delivery_fee: o.delivery_fee || 0,
    discount: o.discount || 0,
    total: o.total || 0,
    customer_note: o.customer_note || "",
    restaurant_id: o.restaurant_id,
    driver_id: o.driver_id,
    created_at: o.created_at,
    last_status_at: o.last_status_at,
    has_new_items: !!o.has_new_items,
    bill_requested: !!o.bill_requested,
    bill_requested_at: o.bill_requested_at || null,
    bill_printed_at: o.bill_printed_at || null,
  };
}

function normalizeOrderItem(i) {
  if (!i) return null;
  let addons = [];
  try {
    addons = JSON.parse(i.addons || "[]");
  } catch {}
  return {
    id: i.id,
    order_id: i.order_id,
    name: i.name,
    price: i.price,
    quantity: i.quantity,
    portion: i.portion || "full",
    addons,
    line_total: (i.price || 0) * (i.quantity || 1),
    is_new: !!i.is_new,
  };
}

function normalizeBanner(b) {
  if (!b) return null;
  return {
    id: b.id,
    title: b.title,
    subtitle: b.subtitle || "",
    image: b.image || "",
    link_type: b.link_type || "none",
    link_value: b.link_value || "",
    badge_text: b.badge_text || "",
    background_color: b.background_color || "#F97316",
    is_active: b.is_active !== 0,
    sort_order: b.sort_order || 0,
    restaurant_id: b.restaurant_id,
  };
}

function humanStatus(s) {
  const map = {
    pending: "Order Placed",
    accepted: "Accepted",
    preparing: "Preparing",
    ready: "Ready",
    out_for_delivery: "Out for Delivery",
    delivered: "Delivered",
    completed: "Completed",
    cancelled: "Cancelled",
    rejected: "Rejected",
  };
  return map[s] || s;
}

function toSlug(str) {
  return String(str || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function absUrl(req, path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  const proto = req.protocol || "http";
  const host = req.get ? req.get("host") : "localhost:4000";
  return `${proto}://${host}${path.startsWith("/") ? "" : "/"}${path}`;
}
