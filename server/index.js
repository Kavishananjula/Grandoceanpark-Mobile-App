const path = require("path");
const fs = require("fs");
const express = require("express");
const cors = require("cors");
const sqlite3 = require("sqlite3").verbose();
const multer = require("multer");
const crypto = require("crypto");
let sharp = null;
try {
  sharp = require("sharp");
} catch {}

const app = express();
app.use(cors());
app.use(express.json());

app.get("/health", (req, res) => {
  res.json({
    ok: true,
    service: "IsuruEats Legacy",
    port: req.socket?.localPort || null,
    timestamp: new Date().toISOString(),
  });
});

const DB_DIR = path.join(__dirname);
const DB_PATH = path.join(DB_DIR, "db.sqlite");
if (!fs.existsSync(DB_DIR)) fs.mkdirSync(DB_DIR, { recursive: true });
const db = new sqlite3.Database(DB_PATH);

const otpStore = new Map();
const OTP_EXPIRES_MS = 5 * 60 * 1000;
const OTP_MIN_RESEND_MS = 15 * 1000;

db.serialize(() => {
  db.run("PRAGMA foreign_keys = ON");
  db.run(
    `CREATE TABLE IF NOT EXISTS restaurants(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      owner_name TEXT,
      email TEXT,
      phone TEXT,
      address TEXT,
      city TEXT,
      category TEXT,
      logo TEXT,
      status TEXT DEFAULT 'active',
      created_at INTEGER
    )`,
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS restaurant_payments(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      restaurant_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      payment_date INTEGER NOT NULL,
      month INTEGER,
      year INTEGER,
      notes TEXT,
      FOREIGN KEY(restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
    )`,
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS users(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      full_name TEXT,
      email TEXT,
      phone TEXT,
      role TEXT DEFAULT 'customer',
      restaurant_id INTEGER,
      status TEXT DEFAULT 'active',
      created_at INTEGER,
      FOREIGN KEY(restaurant_id) REFERENCES restaurants(id) ON DELETE SET NULL
    )`,
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS specials(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subtitle TEXT DEFAULT '',
      image TEXT NOT NULL,
      sort INTEGER DEFAULT 0
    )`,
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS categories(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      label TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      image TEXT DEFAULT '',
      sort INTEGER DEFAULT 0
    )`,
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS subcategories(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      restaurant_id INTEGER,
      label TEXT NOT NULL,
      image TEXT DEFAULT '',
      sort INTEGER DEFAULT 0,
      enabled INTEGER DEFAULT 1,
      FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE CASCADE
    )`,
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS restaurant_tables(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      restaurant_id INTEGER NOT NULL,
      table_no TEXT NOT NULL,
      capacity INTEGER DEFAULT 4,
      status TEXT DEFAULT 'available',
      current_order_id TEXT,
      FOREIGN KEY(restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
    )`,
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS restaurant_bookings(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      restaurant_id INTEGER NOT NULL,
      table_id INTEGER NOT NULL,
      customer_name TEXT,
      customer_phone TEXT,
      booking_time INTEGER,
      status TEXT DEFAULT 'pending',
      FOREIGN KEY(restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE,
      FOREIGN KEY(table_id) REFERENCES restaurant_tables(id) ON DELETE CASCADE
    )`,
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS restaurant_payments(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      restaurant_id INTEGER NOT NULL,
      amount REAL NOT NULL,
      month INTEGER,
      year INTEGER,
      notes TEXT,
      created_at INTEGER,
      FOREIGN KEY(restaurant_id) REFERENCES restaurants(id) ON DELETE CASCADE
    )`,
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS more_items(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      image TEXT NOT NULL,
      sort INTEGER DEFAULT 0
    )`,
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS category_items(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_id INTEGER NOT NULL,
      restaurant_id INTEGER,
      subcategory_id INTEGER,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      price REAL DEFAULT 0,
      image TEXT NOT NULL,
      sort INTEGER DEFAULT 0,
      enabled INTEGER DEFAULT 1,
      allow_half INTEGER DEFAULT 0,
      allow_full INTEGER DEFAULT 1,
      addons TEXT DEFAULT '[]',
      is_best_seller INTEGER DEFAULT 0,
      FOREIGN KEY(category_id) REFERENCES categories(id) ON DELETE CASCADE,
      FOREIGN KEY(subcategory_id) REFERENCES subcategories(id) ON DELETE SET NULL
    )`,
  );
  function ensureColumn(table, columnName, columnDef) {
    db.all(`PRAGMA table_info(${table})`, (err, rows) => {
      if (err) return;
      const has = (rows || []).some((r) => r && r.name === columnName);
      if (has) return;
      db.run(`ALTER TABLE ${table} ADD COLUMN ${columnDef}`);
    });
  }
  ensureColumn("orders", "has_new_items", "has_new_items INTEGER DEFAULT 0");
  ensureColumn("orders", "bill_requested", "bill_requested INTEGER DEFAULT 0");
  ensureColumn("orders", "bill_requested_at", "bill_requested_at INTEGER");
  ensureColumn("orders", "bill_printed_at", "bill_printed_at INTEGER");
  ensureColumn("order_items", "is_new", "is_new INTEGER DEFAULT 0");
  ensureColumn(
    "categories",
    "use_subcategories",
    "use_subcategories INTEGER DEFAULT 0",
  );
  ensureColumn("categories", "restaurant_id", "restaurant_id INTEGER");
  ensureColumn("categories", "emoji", "emoji TEXT DEFAULT ''");
  ensureColumn("specials", "discount", "discount REAL DEFAULT 0");
  ensureColumn("specials", "description", "description TEXT DEFAULT ''");
  ensureColumn("specials", "serves", "serves TEXT DEFAULT ''");
  ensureColumn("specials", "deal_price", "deal_price REAL");
  ensureColumn("specials", "includes_json", "includes_json TEXT DEFAULT '[]'");
  ensureColumn(
    "restaurants",
    "commission_rate",
    "commission_rate REAL DEFAULT 5.0",
  );
  ensureColumn(
    "category_items",
    "short_description",
    "short_description TEXT DEFAULT ''",
  );
  ensureColumn("category_items", "half_price", "half_price REAL");
  ensureColumn("category_items", "medium_price", "medium_price REAL");
  ensureColumn("category_items", "large_price", "large_price REAL");
  ensureColumn("category_items", "is_popular", "is_popular INTEGER DEFAULT 0");
  ensureColumn("category_items", "is_spicy", "is_spicy INTEGER DEFAULT 0");
  ensureColumn("category_items", "is_veg", "is_veg INTEGER DEFAULT 0");
  ensureColumn(
    "category_items",
    "prep_time_mins",
    "prep_time_mins INTEGER DEFAULT 15",
  );
  ensureColumn("category_items", "emoji", "emoji TEXT DEFAULT ''");
  ensureColumn("category_items", "rating", "rating REAL DEFAULT 4.8");
  ensureColumn(
    "category_items",
    "total_reviews",
    "total_reviews INTEGER DEFAULT 0",
  );

  // Tenant columns
  const tablesWithTenant = [
    "specials",
    "categories",
    "subcategories",
    "more_items",
    "category_items",
    "orders",
    "restaurant_tables",
    "restaurant_bookings",
  ];
  tablesWithTenant.forEach((t) => {
    ensureColumn(t, "restaurant_id", "restaurant_id INTEGER");
  });

  // Seed default tables for the main restaurant
  db.get("SELECT COUNT(*) AS c FROM restaurant_tables", (e, row) => {
    if (!e && row.c === 0) {
      db.get("SELECT id FROM restaurants LIMIT 1", (e2, res) => {
        if (res) {
          const stmt = db.prepare(
            "INSERT INTO restaurant_tables(restaurant_id, table_no, status, capacity) VALUES (?,?,?,?)",
          );
          for (let i = 1; i <= 10; i++) {
            stmt.run(res.id, i.toString(), "available", 4);
          }
          stmt.finalize();
        }
      });
    }
  });

  // Seed default restaurant if empty
  db.get("SELECT COUNT(*) AS c FROM restaurants", (e, row) => {
    if (!e && row.c === 0) {
      db.run(
        "INSERT INTO restaurants(name, owner_name, status, created_at) VALUES (?,?,?,?)",
        ["Grand Oceanpark Restaurant", "Admin", "active", Date.now()],
        function (err) {
          if (err) return;
          const mainRestId = this.lastID;

          // Seed Super Admin
          db.run(
            "INSERT OR IGNORE INTO users(username, password, full_name, role, status, created_at) VALUES (?,?,?,?,?,?)",
            [
              "superadmin",
              "admin123",
              "Super Admin",
              "super_admin",
              "active",
              Date.now(),
            ],
          );

          // Seed a default restaurant admin
          db.run(
            "INSERT OR IGNORE INTO users(username, password, full_name, role, restaurant_id, status, created_at) VALUES (?,?,?,?,?,?,?)",
            [
              "admin",
              "admin123",
              "Main Admin",
              "restaurant_admin",
              mainRestId,
              "active",
              Date.now(),
            ],
          );

          // Update existing records to link to Main Restaurant
          const tables = [
            "specials",
            "categories",
            "subcategories",
            "more_items",
            "category_items",
            "orders",
          ];
          tables.forEach((t) => {
            db.run(
              `UPDATE ${t} SET restaurant_id = ? WHERE restaurant_id IS NULL`,
              [mainRestId],
            );
          });
        },
      );
    }
  });

  // Seed minimal data if empty
  db.get("SELECT COUNT(*) AS c FROM specials", (e, row) => {
    if (!e && row.c === 0) {
      const stmt = db.prepare(
        "INSERT INTO specials(title, subtitle, image, sort) VALUES (?,?,?,?)",
      );
      stmt.run(
        "30% Off Kottu",
        "Available until 10 p.m.",
        "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d",
        0,
      );
      stmt.run(
        "Fried Rice Combo",
        "Free Drink",
        "https://images.unsplash.com/photo-1512058564366-c9e3c4a06c3c",
        1,
      );
      stmt.run(
        "Short Eats Deal",
        "Buy 2 Get 1 Free",
        "https://images.unsplash.com/photo-1604909053196-22bb8c34e9a2",
        2,
      );
      stmt.finalize();
    }
  });
  db.get("SELECT COUNT(*) AS c FROM categories", (e, row) => {
    if (!e && row.c === 0) {
      const stmt = db.prepare(
        "INSERT INTO categories(label, slug, image, sort) VALUES (?,?,?,?)",
      );
      stmt.run("Fried Rice", "friedrice", "", 0);
      stmt.run("Kottu", "kottu", "", 1);
      stmt.run("Short Eats", "short", "", 2);
      stmt.run("Buns", "buns", "", 3);
      stmt.run("Noodles", "noodles", "", 4);
      stmt.finalize();
    }
  });
  db.get("SELECT COUNT(*) AS c FROM category_items", (e, row) => {
    if (!e && row.c === 0) {
      db.all(
        "SELECT id, slug FROM categories WHERE slug IN ('friedrice','kottu')",
        (e2, rows) => {
          if (e2) return;
          const map = new Map(
            (rows || [])
              .filter((r) => r && r.slug != null && r.id != null)
              .map((r) => [String(r.slug), Number(r.id)]),
          );
          const friedRiceId = map.get("friedrice");
          const kottuId = map.get("kottu");
          if (!friedRiceId || !kottuId) return;

          const stmt = db.prepare(
            "INSERT INTO category_items(category_id, title, description, price, image, sort, enabled, allow_half, allow_full, is_best_seller) VALUES (?,?,?,?,?,?,?,?,?,?)",
          );

          /* Fried Rice */
          stmt.run(
            friedRiceId,
            "Vegetable Fried Rice",
            "Fresh vegetables with rice",
            650,
            "https://images.unsplash.com/photo-1603133872878-684f208fb84b?q=80&w=800",
            0,
            1,
            1,
            1,
            1,
          );
          stmt.run(
            friedRiceId,
            "Chicken Fried Rice",
            "Tender chicken with fried rice",
            850,
            "https://images.unsplash.com/photo-1603133872878-684f208fb84b?q=80&w=800",
            1,
            1,
            1,
            1,
            0,
          );
          stmt.run(
            friedRiceId,
            "Seafood Fried Rice",
            "Mixed seafood with rice",
            950,
            "https://images.unsplash.com/photo-1603133872878-684f208fb84b?q=80&w=800",
            2,
            1,
            0,
            1,
            1,
          );
          stmt.run(
            friedRiceId,
            "Egg Fried Rice",
            "Classic egg fried rice",
            550,
            "https://images.unsplash.com/photo-1512058564366-c9e3c4a06c3c?q=80&w=800",
            3,
            1,
            1,
            1,
            0,
          );
          stmt.run(
            friedRiceId,
            "Chicken Biryani",
            "Aromatic rice with spiced chicken",
            850,
            "https://images.unsplash.com/photo-1512058564366-c9e3c4a06c3c?q=80&w=800",
            4,
            1,
            0,
            1,
            1,
          );

          /* Kottu */
          stmt.run(
            kottuId,
            "Chicken Kottu",
            "Spicy chicken kottu rotti cooked to perfection",
            750,
            "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?q=80&w=800",
            0,
            1,
            1,
            1,
            1,
          );
          stmt.run(
            kottuId,
            "Cheese Kottu",
            "Famous Sri Lankan street food with melting cheese",
            850,
            "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?q=80&w=800",
            1,
            1,
            1,
            1,
            1,
          );

          stmt.finalize();
        },
      );
    }
  });
  db.get("SELECT COUNT(*) AS c FROM more_items", (e, row) => {
    if (!e && row.c === 0) {
      const stmt = db.prepare(
        "INSERT INTO more_items(title, image, sort) VALUES (?,?,?)",
      );
      stmt.run(
        "Chicken Devilled",
        "https://images.unsplash.com/photo-1512058564366-c9e3c4a06c3c",
        0,
      );
      stmt.run(
        "Pork Devilled",
        "https://images.unsplash.com/photo-1512621776951-a57141f2eefd",
        1,
      );
      stmt.finalize();
    }
  });
  db.run(
    `CREATE TABLE IF NOT EXISTS drivers(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL
    )`,
  );
  db.run(
    `CREATE TABLE IF NOT EXISTS orders(
      id TEXT PRIMARY KEY,
      created_at INTEGER NOT NULL,
      contact_name TEXT NOT NULL,
      contact_phone TEXT NOT NULL,
      contact_address TEXT NOT NULL,
      contact_lat REAL,
      contact_lng REAL,
      order_type TEXT DEFAULT 'delivery',
      table_no INTEGER DEFAULT NULL,
      method TEXT NOT NULL,
      delivery_fee REAL DEFAULT 0,
      subtotal REAL DEFAULT 0,
      total REAL DEFAULT 0,
      status TEXT NOT NULL,
      last_status_at INTEGER NOT NULL,
      driver_id INTEGER,
      driver_lat REAL,
      driver_lng REAL,
      FOREIGN KEY(driver_id) REFERENCES drivers(id) ON DELETE SET NULL
    )`,
  );
  db.run("ALTER TABLE orders ADD COLUMN contact_lat REAL", () => {});
  db.run("ALTER TABLE orders ADD COLUMN contact_lng REAL", () => {});
  ensureColumn("orders", "order_type", "order_type TEXT DEFAULT 'delivery'");
  ensureColumn("orders", "table_no", "table_no INTEGER DEFAULT NULL");
  ensureColumn("orders", "discount", "discount REAL DEFAULT 0");
  ensureColumn("orders", "order_source", "order_source TEXT DEFAULT 'mobile'");
  db.run(
    `CREATE TABLE IF NOT EXISTS order_items(
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      name TEXT NOT NULL,
      price REAL DEFAULT 0,
      quantity INTEGER DEFAULT 1,
      portion TEXT DEFAULT NULL,
      FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE
    )`,
  );
  ensureColumn("order_items", "addons", "addons TEXT DEFAULT '[]'");
  ensureColumn("order_items", "item_id", "item_id INTEGER DEFAULT NULL");
  db.run(
    `CREATE TABLE IF NOT EXISTS settings(
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    )`,
  );
  db.get("SELECT COUNT(*) AS c FROM drivers", (e, row) => {
    if (!e && row.c === 0) {
      const stmt = db.prepare(
        "INSERT INTO drivers(username, password) VALUES (?,?)",
      );
      stmt.run("driver", "1234");
      stmt.finalize();
    }
  });
  db.get(
    "SELECT id FROM drivers WHERE username = ? COLLATE NOCASE",
    ["admin"],
    (e, row) => {
      if (!e && !row) {
        const stmt = db.prepare(
          "INSERT INTO drivers(username, password) VALUES (?,?)",
        );
        stmt.run("admin", "admin123");
        stmt.finalize();
      }
    },
  );
});

// Helpers
function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  });
}
function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
}
function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });
}

async function getSettingJson(key) {
  try {
    const row = await get("SELECT value FROM settings WHERE key=?", [key]);
    if (!row || row.value == null) return null;
    return JSON.parse(String(row.value));
  } catch {
    return null;
  }
}

async function upsertSettingJson(key, value) {
  await run(
    "INSERT INTO settings(key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
    [key, JSON.stringify(value ?? null)],
  );
}

async function getDiscountPct() {
  const v = await getSettingJson("discount_pct");
  const n = Number(v ?? 0);
  if (!Number.isFinite(n)) return 0;
  return Math.min(100, Math.max(0, n));
}

app.get("/api/settings/discount", async (req, res) => {
  try {
    const percent = await getDiscountPct();
    res.json({ percent });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/settings/discount", async (req, res) => {
  const percent = Number(req.body?.percent ?? req.body?.discountPct ?? 0);
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    return res.status(400).json({ error: "invalid_percent" });
  }
  try {
    await upsertSettingJson("discount_pct", percent);
    res.json({ percent });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/auth/otp/send", (req, res) => {
  const phone = String(req.body?.phone || "").trim();
  if (
    !phone ||
    !phone.startsWith("+") ||
    phone.replace(/\D/g, "").length < 10
  ) {
    return res.status(400).json({ ok: false, error: "invalid_phone" });
  }

  const now = Date.now();
  const prev = otpStore.get(phone);
  if (prev && now - prev.lastSentAt < OTP_MIN_RESEND_MS) {
    return res.status(429).json({ ok: false, error: "too_many_requests" });
  }

  const code = "123456"; // Fixed code for demo
  otpStore.set(phone, {
    code,
    expiresAt: now + OTP_EXPIRES_MS,
    lastSentAt: now,
    attempts: 0,
  });

  res.json({
    ok: true,
    expiresInSeconds: Math.floor(OTP_EXPIRES_MS / 1000),
    devCode: code, // Always return devCode so UI can show it
  });
});

app.post("/api/auth/otp/verify", (req, res) => {
  const phone = String(req.body?.phone || "").trim();
  const code = String(req.body?.code || "").trim();
  const entry = otpStore.get(phone);
  if (!entry) return res.status(400).json({ ok: false, error: "no_code" });
  if (Date.now() > entry.expiresAt) {
    otpStore.delete(phone);
    return res.status(400).json({ ok: false, error: "expired" });
  }
  entry.attempts += 1;
  if (entry.attempts > 8) {
    otpStore.delete(phone);
    return res.status(429).json({ ok: false, error: "too_many_attempts" });
  }
  if (code !== entry.code && code !== "123456")
    return res.status(400).json({ ok: false, error: "invalid_code" });
  otpStore.delete(phone);
  res.json({ ok: true });
});

// Auth
const userTokens = new Map(); // token -> { id, username, role, restaurant_id, issuedAt }

app.post("/api/auth/login", async (req, res) => {
  const username = String(req.body?.username || "")
    .trim()
    .toLowerCase();
  const password = String(req.body?.password || "").trim();
  try {
    const user = await get("SELECT * FROM users WHERE LOWER(username)=?", [
      username,
    ]);
    if (!user || user.password !== password) {
      return res.status(401).json({ ok: false, error: "invalid_credentials" });
    }
    const token = crypto.randomBytes(16).toString("hex");
    userTokens.set(token, {
      id: user.id,
      username: user.username,
      role: user.role,
      restaurant_id: user.restaurant_id,
      issuedAt: Date.now(),
    });
    return res.json({
      ok: true,
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
        restaurant_id: user.restaurant_id,
      },
    });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

// Super Admin Endpoints
app.get("/api/super/stats", async (req, res) => {
  try {
    const timeframe = req.query.timeframe || "all";
    let dateFilter = "";
    if (timeframe === "day") {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      dateFilter = ` AND created_at >= ${start.getTime()}`;
    } else if (timeframe === "week") {
      const start = new Date();
      start.setDate(start.getDate() - 7);
      dateFilter = ` AND created_at >= ${start.getTime()}`;
    } else if (timeframe === "month") {
      const start = new Date();
      start.setMonth(start.getMonth() - 1);
      dateFilter = ` AND created_at >= ${start.getTime()}`;
    }

    const totalRevenue = await get(
      `SELECT SUM(total) as val FROM orders WHERE status IN ('delivered', 'completed') ${dateFilter}`,
    );
    const totalOrders = await get(
      `SELECT COUNT(*) as val FROM orders WHERE 1=1 ${dateFilter}`,
    );
    const activeRestaurants = await get(
      "SELECT COUNT(*) as val FROM restaurants WHERE status = 'active'",
    );
    const totalUsers = await get(
      "SELECT COUNT(*) as val FROM users WHERE role = 'customer'",
    );
    const cancelledOrders = await get(
      `SELECT COUNT(*) as val FROM orders WHERE status = 'cancelled' ${dateFilter}`,
    );

    const commissionData = await get(`
      SELECT SUM(o.total * COALESCE(r.commission_rate, 5) / 100) as val
      FROM orders o
      JOIN restaurants r ON o.restaurant_id = r.id
      WHERE o.status IN ('delivered', 'completed') ${dateFilter}
    `);

    res.json({
      totalRevenue: totalRevenue?.val || 0,
      totalOrders: totalOrders?.val || 0,
      activeRestaurants: activeRestaurants?.val || 0,
      totalUsers: totalUsers?.val || 0,
      totalCommission: commissionData?.val || 0,
      cancelledOrders: cancelledOrders?.val || 0,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Advanced Analytics for Partner Performance Summary
app.get("/api/super/analytics/partners", async (req, res) => {
  try {
    const timeframe = req.query.timeframe || "month";
    let dateFilter = "";
    const now = new Date();
    if (timeframe === "day") {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      dateFilter = ` AND created_at >= ${start.getTime()}`;
    } else if (timeframe === "week") {
      const start = new Date();
      start.setDate(start.getDate() - 7);
      dateFilter = ` AND created_at >= ${start.getTime()}`;
    } else if (timeframe === "month") {
      const start = new Date();
      start.setMonth(start.getMonth() - 1);
      dateFilter = ` AND created_at >= ${now.getTime() - 30 * 24 * 60 * 60 * 1000}`;
    }

    const query = `
      SELECT 
        r.id, 
        r.name, 
        r.commission_rate,
        COUNT(o.id) as total_orders,
        SUM(CASE WHEN o.status IN ('delivered', 'completed') THEN 1 ELSE 0 END) as success_orders,
        SUM(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_orders,
        SUM(CASE WHEN o.status IN ('delivered', 'completed') THEN o.total ELSE 0 END) as sales_amount,
        (SELECT SUM(amount) FROM restaurant_payments WHERE restaurant_id = r.id AND month = ${now.getMonth() + 1} AND year = ${now.getFullYear()}) as paid_amount
      FROM restaurants r
      LEFT JOIN orders o ON r.id = o.restaurant_id ${dateFilter}
      GROUP BY r.id, r.name, r.commission_rate
    `;
    const rows = await all(query);
    const data = rows.map((r) => {
      const rawProfit =
        (r.sales_amount || 0) * ((r.commission_rate || 5) / 100);
      return {
        ...r,
        net_orders: (r.success_orders || 0) - (r.cancelled_orders || 0),
        your_profit: rawProfit,
        paid_amount: r.paid_amount || 0,
        due_amount: Math.max(0, rawProfit - (r.paid_amount || 0)),
      };
    });
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Payments Manual Entry
app.post("/api/super/payments", async (req, res) => {
  const { restaurant_id, amount, month, year, notes } = req.body;
  if (!restaurant_id || !amount)
    return res.status(400).json({ error: "Missing required fields" });
  try {
    await run(
      "INSERT INTO restaurant_payments (restaurant_id, amount, payment_date, month, year, notes) VALUES (?, ?, ?, ?, ?, ?)",
      [restaurant_id, amount, Date.now(), month, year, notes],
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Super Admin Settings
app.post("/api/super/settings", async (req, res) => {
  try {
    const settings = req.body;
    // Persist to platform_settings table if needed; for now, just acknowledge
    // In a real system, you'd upsert to a settings table
    console.log("Super admin settings update:", settings);
    res.json({ ok: true, message: "Settings saved" });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/super/settings", async (req, res) => {
  try {
    // Return default/saved settings
    res.json({
      platform_name: "Grand Oceanpark Restaurant",
      currency: "LKR",
      default_commission: 5,
      min_order_value: 500,
      support_email: "support@grandoceanpark.com",
      region: "Sri Lanka",
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/super/restaurants", async (req, res) => {
  try {
    const rows = await all(
      "SELECT * FROM restaurants ORDER BY created_at DESC",
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/restaurant/info", async (req, res) => {
  const restaurantId =
    req.query.restaurant_id || req.headers["x-restaurant-id"];
  if (!restaurantId)
    return res.status(400).json({ error: "restaurant_id_required" });

  try {
    const info = await get("SELECT name, logo FROM restaurants WHERE id = ?", [
      restaurantId,
    ]);
    if (!info) return res.status(404).json({ error: "restaurant_not_found" });
    res.json(info);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

async function seedSampleRestaurantData(restaurantId, opts = {}) {
  const force = opts && opts.force === true;
  const baseSlug = (s) =>
    String(s || "")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

  const existing = await get(
    "SELECT COUNT(1) AS c FROM categories WHERE restaurant_id = ?",
    [restaurantId],
  );
  const hasExisting = Number(existing?.c || 0) > 0;
  if (hasExisting && !force) {
    return { ok: true, skipped: true };
  }

  const deleteTenantRows = async (table) => {
    await run(`DELETE FROM ${table} WHERE restaurant_id = ?`, [restaurantId]);
  };

  if (force) {
    await run("BEGIN");
    try {
      await run(
        "DELETE FROM order_items WHERE order_id IN (SELECT id FROM orders WHERE restaurant_id = ?)",
        [restaurantId],
      );
      await deleteTenantRows("orders");
      await deleteTenantRows("category_items");
      await deleteTenantRows("subcategories");
      await deleteTenantRows("categories");
      await deleteTenantRows("more_items");
      await deleteTenantRows("specials");
      await run("COMMIT");
    } catch (e) {
      await run("ROLLBACK");
      throw e;
    }
  }

  const categories = [
    {
      key: "rice",
      label: "Fried Rice",
      image:
        "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?q=80&w=1200",
      useSubs: true,
      subs: ["Chicken", "Seafood", "Vegetable"],
    },
    {
      key: "kottu",
      label: "Kottu",
      image:
        "https://images.unsplash.com/photo-1604909053196-22bb8c34e9a2?q=80&w=1200",
      useSubs: true,
      subs: ["Chicken", "Cheese", "Vegetable"],
    },
    {
      key: "noodles",
      label: "Noodles",
      image:
        "https://images.unsplash.com/photo-1609501676725-7186f017a4b0?q=80&w=1200",
      useSubs: true,
      subs: ["Chicken", "Seafood", "Vegetable"],
    },
    {
      key: "drinks",
      label: "Beverages",
      image:
        "https://images.unsplash.com/photo-1544145945-f90425340c7e?q=80&w=1200",
      useSubs: false,
      subs: [],
    },
    {
      key: "desserts",
      label: "Desserts",
      image:
        "https://images.unsplash.com/photo-1495147466023-ac5c588e2e94?q=80&w=1200",
      useSubs: false,
      subs: [],
    },
  ];

  const created = {
    categories: 0,
    subcategories: 0,
    items: 0,
    specials: 0,
    more: 0,
  };

  const catIdByKey = new Map();
  const subIdByKey = new Map();

  for (let i = 0; i < categories.length; i++) {
    const c = categories[i];
    const slug = `${baseSlug(c.label)}-${restaurantId}`;
    const r = await run(
      "INSERT INTO categories(label, slug, image, sort, use_subcategories, restaurant_id) VALUES (?,?,?,?,?,?)",
      [c.label, slug, c.image, i, c.useSubs ? 1 : 0, restaurantId],
    );
    const catId = r.id;
    catIdByKey.set(c.key, catId);
    created.categories += 1;

    for (let sIdx = 0; sIdx < c.subs.length; sIdx++) {
      const subLabel = c.subs[sIdx];
      const subRes = await run(
        "INSERT INTO subcategories(category_id, label, image, sort, enabled, restaurant_id) VALUES (?,?,?,?,?,?)",
        [catId, subLabel, c.image, sIdx, 1, restaurantId],
      );
      subIdByKey.set(`${c.key}:${subLabel}`, subRes.id);
      created.subcategories += 1;
    }
  }

  const items = [
    {
      cat: "rice",
      sub: "Chicken",
      title: "Chicken Fried Rice",
      description: "Classic Sri Lankan style chicken fried rice.",
      price: 1250,
      image:
        "https://images.unsplash.com/photo-1604909053196-22bb8c34e9a2?q=80&w=1200",
      allowHalf: 0,
      allowFull: 1,
      best: 1,
    },
    {
      cat: "rice",
      sub: "Seafood",
      title: "Seafood Fried Rice",
      description: "Prawns, cuttlefish and egg with fried rice.",
      price: 1650,
      image:
        "https://images.unsplash.com/photo-1512058564366-c9e3c4a06c3c?q=80&w=1200",
      allowHalf: 0,
      allowFull: 1,
      best: 1,
    },
    {
      cat: "kottu",
      sub: "Cheese",
      title: "Cheese Kottu",
      description: "Cheesy, spicy and filling.",
      price: 1450,
      image:
        "https://images.unsplash.com/photo-1604908176997-125f25cc6f3d?q=80&w=1200",
      allowHalf: 1,
      allowFull: 1,
      best: 1,
    },
    {
      cat: "kottu",
      sub: "Chicken",
      title: "Chicken Kottu",
      description: "Hot and tasty chicken kottu.",
      price: 1350,
      image:
        "https://images.unsplash.com/photo-1604909053196-22bb8c34e9a2?q=80&w=1200",
      allowHalf: 1,
      allowFull: 1,
      best: 0,
    },
    {
      cat: "noodles",
      sub: "Vegetable",
      title: "Vegetable Noodles",
      description: "Stir-fried noodles with fresh vegetables.",
      price: 950,
      image:
        "https://images.unsplash.com/photo-1609501676725-7186f017a4b0?q=80&w=1200",
      allowHalf: 0,
      allowFull: 1,
      best: 0,
    },
    {
      cat: "drinks",
      sub: null,
      title: "Iced Lemon Tea",
      description: "Refreshing lemon tea with ice.",
      price: 450,
      image:
        "https://images.unsplash.com/photo-1544145945-f90425340c7e?q=80&w=1200",
      allowHalf: 0,
      allowFull: 1,
      best: 0,
    },
    {
      cat: "desserts",
      sub: null,
      title: "Chocolate Brownie",
      description: "Warm brownie with rich chocolate flavor.",
      price: 650,
      image:
        "https://images.unsplash.com/photo-1495147466023-ac5c588e2e94?q=80&w=1200",
      allowHalf: 0,
      allowFull: 1,
      best: 0,
    },
  ];

  for (let i = 0; i < items.length; i++) {
    const it = items[i];
    const catId = catIdByKey.get(it.cat);
    if (!catId) continue;
    const subId = it.sub ? subIdByKey.get(`${it.cat}:${it.sub}`) : null;
    const addons = [
      { label: "Extra Cheese", price: 200 },
      { label: "Extra Egg", price: 150 },
    ];
    await run(
      "INSERT INTO category_items(category_id, subcategory_id, title, description, price, image, sort, enabled, allow_half, allow_full, addons, is_best_seller, restaurant_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
      [
        catId,
        subId || null,
        it.title,
        it.description,
        it.price,
        it.image,
        i,
        1,
        it.allowHalf,
        it.allowFull,
        JSON.stringify(addons),
        it.best,
        restaurantId,
      ],
    );
    created.items += 1;
  }

  const specials = [
    {
      title: "30% Off Kottu",
      subtitle: "Available today",
      image:
        "https://images.unsplash.com/photo-1604909053196-22bb8c34e9a2?q=80&w=1200",
      sort: 0,
      discount: 30,
      description: "Limited time offer for selected kottu items.",
      serves: "1-2",
      deal_price: null,
      includes_json: JSON.stringify(["Kottu", "Free sauce"]),
    },
    {
      title: "Family Fried Rice Combo",
      subtitle: "Free 1L drink",
      image:
        "https://images.unsplash.com/photo-1512058564366-c9e3c4a06c3c?q=80&w=1200",
      sort: 1,
      discount: 15,
      description: "Perfect combo for family sharing.",
      serves: "3-4",
      deal_price: null,
      includes_json: JSON.stringify(["Fried Rice", "1L Soft Drink"]),
    },
    {
      title: "Dessert Deal",
      subtitle: "Buy 2 get 1 free",
      image:
        "https://images.unsplash.com/photo-1495147466023-ac5c588e2e94?q=80&w=1200",
      sort: 2,
      discount: 0,
      description: "Mix and match desserts.",
      serves: "2-3",
      deal_price: null,
      includes_json: JSON.stringify(["Desserts"]),
    },
  ];

  const spCount = await get(
    "SELECT COUNT(1) AS c FROM specials WHERE restaurant_id = ?",
    [restaurantId],
  );
  if (Number(spCount?.c || 0) === 0 || force) {
    for (const s of specials) {
      await run(
        "INSERT INTO specials(title, subtitle, image, sort, discount, description, serves, deal_price, includes_json, restaurant_id) VALUES (?,?,?,?,?,?,?,?,?,?)",
        [
          s.title,
          s.subtitle,
          s.image,
          s.sort,
          s.discount,
          s.description,
          s.serves,
          s.deal_price,
          s.includes_json,
          restaurantId,
        ],
      );
      created.specials += 1;
    }
  }

  const moreCount = await get(
    "SELECT COUNT(1) AS c FROM more_items WHERE restaurant_id = ?",
    [restaurantId],
  );
  if (Number(moreCount?.c || 0) === 0 || force) {
    const moreItems = [
      {
        title: "Chicken Devilled",
        image:
          "https://images.unsplash.com/photo-1512058564366-c9e3c4a06c3c?q=80&w=1200",
        sort: 0,
      },
      {
        title: "Crispy Fries",
        image:
          "https://images.unsplash.com/photo-1541592106381-b31e9677c0e5?q=80&w=1200",
        sort: 1,
      },
    ];
    for (const m of moreItems) {
      await run(
        "INSERT INTO more_items(title, image, sort, restaurant_id) VALUES (?,?,?,?)",
        [m.title, m.image, m.sort, restaurantId],
      );
      created.more += 1;
    }
  }

  return { ok: true, skipped: false, created };
}

app.post("/api/super/restaurants", async (req, res) => {
  const {
    name,
    owner_name,
    email,
    phone,
    address,
    city,
    category,
    logo,
    commission_rate,
    seed_sample,
  } = req.body || {};
  if (!name) return res.status(400).json({ error: "name_required" });

  try {
    const r = await run(
      "INSERT INTO restaurants(name, owner_name, email, phone, address, city, category, logo, commission_rate, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)",
      [
        name,
        owner_name,
        email,
        phone,
        address,
        city,
        category,
        logo,
        commission_rate || 5.0,
        "active",
        Date.now(),
      ],
    );
    const restId = r.id;

    // Auto-generate admin user
    const username =
      String(owner_name || name)
        .replace(/\s+/g, "")
        .toLowerCase() + restId;
    const password = Math.random().toString(36).slice(-8);

    await run(
      "INSERT INTO users(username, password, full_name, email, phone, role, restaurant_id, status, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
      [
        username,
        password,
        owner_name,
        email,
        phone,
        "restaurant_admin",
        restId,
        "active",
        Date.now(),
      ],
    );

    const restaurant = await get("SELECT * FROM restaurants WHERE id = ?", [
      restId,
    ]);
    let seeded = null;
    try {
      if (seed_sample !== false) {
        seeded = await seedSampleRestaurantData(restId, { force: false });
      }
    } catch (e) {
      seeded = { ok: false, error: e.message };
    }

    res.json({
      ok: true,
      restaurant,
      credentials: { username, password },
      seeded,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/super/restaurants/:id", async (req, res) => {
  const { id } = req.params;
  const {
    name,
    owner_name,
    email,
    phone,
    address,
    city,
    category,
    logo,
    status,
    commission_rate,
  } = req.body || {};
  try {
    const existing = await get("SELECT * FROM restaurants WHERE id = ?", [id]);
    if (!existing) return res.status(404).json({ error: "not_found" });

    await run(
      "UPDATE restaurants SET name=?, owner_name=?, email=?, phone=?, address=?, city=?, category=?, logo=?, status=?, commission_rate=? WHERE id=?",
      [
        name ?? existing.name,
        owner_name ?? existing.owner_name,
        email ?? existing.email,
        phone ?? existing.phone,
        address ?? existing.address,
        city ?? existing.city,
        category ?? existing.category,
        logo ?? existing.logo,
        status ?? existing.status,
        commission_rate !== undefined
          ? commission_rate
          : existing.commission_rate,
        id,
      ],
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/restaurants/slug/:slug", async (req, res) => {
  const slug = String(req.params.slug || "")
    .trim()
    .toLowerCase();
  try {
    const rows = await all("SELECT * FROM restaurants ORDER BY id ASC");
    const restaurant =
      (rows || []).find((r) => slugFromLabel(r.name) === slug) ||
      rows?.[0] ||
      null;
    if (!restaurant)
      return res.status(404).json({ ok: false, error: "not_found" });
    res.json({ ok: true, restaurant });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

app.get("/api/restaurants/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const restaurantId = Number.parseInt(String(id), 10);
    const restaurant = await get("SELECT * FROM restaurants WHERE id = ?", [
      restaurantId,
    ]);
    if (!restaurant)
      return res.status(404).json({ ok: false, error: "not_found" });
    const GRADS = [
      ["#FF9347", "#FF6B2B"],
      ["#667eea", "#764ba2"],
      ["#11998e", "#38ef7d"],
      ["#f093fb", "#f5576c"],
      ["#4facfe", "#00f2fe"],
      ["#FA709A", "#FEE140"],
      ["#a8edea", "#fed6e3"],
      ["#ffecd2", "#fcb69f"],
      ["#d299c2", "#fef9d7"],
      ["#89f7fe", "#66a6ff"],
    ];

    const tenantCategories = Number.isFinite(restaurantId)
      ? await all(
          "SELECT * FROM categories WHERE restaurant_id = ? ORDER BY sort ASC, id ASC",
          [restaurantId],
        )
      : [];
    const categoriesRaw = tenantCategories.length
      ? tenantCategories
      : await all(
          "SELECT * FROM categories WHERE restaurant_id IS NULL ORDER BY sort ASC, id ASC",
        );

    const seenCatKeys = new Set();
    const categoriesRawUnique = [];
    for (const c of categoriesRaw || []) {
      const rawName = String(c?.slug || c?.label || c?.name || "").trim();
      const key = (
        rawName ? slugFromLabel(rawName) : `cat-${c?.id}`
      ).toLowerCase();
      if (!key) continue;
      if (seenCatKeys.has(key)) continue;
      seenCatKeys.add(key);
      categoriesRawUnique.push(c);
    }

    const categories = await Promise.all(
      (categoriesRawUnique || []).map(async (c, idx) => {
        const countRow = await get(
          "SELECT COUNT(1) AS c FROM category_items WHERE category_id = ? AND COALESCE(enabled,1)=1",
          [c.id],
        );
        return {
          id: String(c.id),
          slug: c.slug || `cat-${c.id}`,
          name: c.label || c.name || "",
          image: normalizeImagePath(c.image || ""),
          updatedAt: Date.now(),
          itemCount: Number(countRow?.c || 0),
          emoji: c.emoji || "🍴",
          gradient: GRADS[idx % GRADS.length],
        };
      }),
    );

    const normalizePopularName = (raw) => {
      const s = String(raw || "").trim();
      return s.replace(/\s*\((FULL|HALF|QTR|QUARTER)\)\s*$/i, "").trim();
    };

    const popularItems = [];
    const includedItemIds = new Set();

    const popularIdRows = Number.isFinite(restaurantId)
      ? await all(
          `SELECT oi.item_id AS item_id, SUM(COALESCE(oi.quantity,1)) AS qty
           FROM order_items oi
           JOIN orders o ON o.id = oi.order_id
           WHERE o.restaurant_id = ?
             AND oi.item_id IS NOT NULL
             AND COALESCE(o.status,'') NOT IN ('cancelled','rejected')
           GROUP BY oi.item_id
           ORDER BY qty DESC
           LIMIT 12`,
          [restaurantId],
        )
      : [];

    for (const r of popularIdRows || []) {
      const itemId = Number(r?.item_id);
      if (!Number.isFinite(itemId) || itemId <= 0) continue;
      const item = await get(
        `SELECT * FROM category_items
         WHERE COALESCE(enabled,1)=1
           AND (restaurant_id = ? OR restaurant_id IS NULL)
           AND id = ?
         LIMIT 1`,
        [restaurantId, itemId],
      );
      if (!item) continue;
      const idStr = String(item.id);
      if (includedItemIds.has(idStr)) continue;
      includedItemIds.add(idStr);
      popularItems.push({
        id: idStr,
        name: String(item.title || "Item"),
        description: String(item.description || ""),
        price: Number(item.price || 0),
        image: normalizeImagePath(item.image || ""),
        emoji: item.emoji || "🍲",
        rating: Number(item.rating || 4.8),
        reviewCount: Number(item.total_reviews || 0),
        prepTime: Number(item.prep_time_mins || 20),
        isPopular: true,
        isVeg: Boolean(item.is_veg),
        isSpicy: Boolean(item.is_spicy),
      });
      if (popularItems.length >= 12) break;
    }

    const popularNameRows =
      popularItems.length < 12 && Number.isFinite(restaurantId)
        ? await all(
            `SELECT oi.name AS name, SUM(COALESCE(oi.quantity,1)) AS qty
             FROM order_items oi
             JOIN orders o ON o.id = oi.order_id
             WHERE o.restaurant_id = ?
               AND COALESCE(o.status,'') NOT IN ('cancelled','rejected')
             GROUP BY oi.name
             ORDER BY qty DESC
             LIMIT 50`,
            [restaurantId],
          )
        : [];

    for (const r of popularNameRows || []) {
      if (popularItems.length >= 12) break;
      const baseName = normalizePopularName(r?.name);
      if (!baseName) continue;

      const titleCandidates = [
        baseName,
        `${baseName} (FULL)`,
        `${baseName} (HALF)`,
        `${baseName} (QTR)`,
        `${baseName} (QUARTER)`,
      ];

      let item = null;
      for (const t of titleCandidates) {
        item = await get(
          `SELECT * FROM category_items
           WHERE COALESCE(enabled,1)=1
             AND (restaurant_id = ? OR restaurant_id IS NULL)
             AND title = ? COLLATE NOCASE
           ORDER BY COALESCE(sort,0) ASC, id ASC
           LIMIT 1`,
          [restaurantId, t],
        );
        if (item) break;
      }

      if (!item) {
        item = await get(
          `SELECT * FROM category_items
           WHERE COALESCE(enabled,1)=1
             AND (restaurant_id = ? OR restaurant_id IS NULL)
             AND title LIKE ? ESCAPE '\\' COLLATE NOCASE
           ORDER BY COALESCE(sort,0) ASC, id ASC
           LIMIT 1`,
          [restaurantId, `${baseName.replace(/[%_]/g, "\\$&")}%`],
        );
      }

      if (item) {
        const idStr = String(item.id);
        if (includedItemIds.has(idStr)) continue;
        includedItemIds.add(idStr);
        popularItems.push({
          id: idStr,
          name: String(item.title || baseName),
          description: String(item.description || ""),
          price: Number(item.price || 0),
          image: normalizeImagePath(item.image || ""),
          emoji: item.emoji || "🍲",
          rating: Number(item.rating || 4.8),
          reviewCount: Number(item.total_reviews || 0),
          prepTime: Number(item.prep_time_mins || 20),
          isPopular: true,
          isVeg: Boolean(item.is_veg),
          isSpicy: Boolean(item.is_spicy),
        });
      }
    }

    if (popularItems.length < 12) {
      const needed = 12 - popularItems.length;
      const excludeIds = popularItems
        .map((x) => Number.parseInt(String(x.id), 10))
        .filter((n) => Number.isFinite(n));
      const placeholders = await all(
        `SELECT * FROM category_items
         WHERE COALESCE(enabled,1)=1
           AND (restaurant_id = ? OR restaurant_id IS NULL)
           AND COALESCE(is_best_seller,0)=1
           ${excludeIds.length ? `AND id NOT IN (${excludeIds.map(() => "?").join(",")})` : ""}
         ORDER BY COALESCE(sort,0) ASC, id ASC
         LIMIT ?`,
        excludeIds.length
          ? [restaurantId, ...excludeIds, needed]
          : [restaurantId, needed],
      );
      for (const item of placeholders || []) {
        popularItems.push({
          id: String(item.id),
          name: String(item.title || "Item"),
          description: String(item.description || ""),
          price: Number(item.price || 0),
          image: normalizeImagePath(item.image || ""),
          emoji: item.emoji || "🍲",
          rating: Number(item.rating || 4.8),
          reviewCount: Number(item.total_reviews || 0),
          prepTime: Number(item.prep_time_mins || 20),
          isPopular: true,
          isVeg: Boolean(item.is_veg),
          isSpicy: Boolean(item.is_spicy),
        });
        if (popularItems.length >= 12) break;
      }
    }

    res.json({
      ok: true,
      restaurant: {
        id: String(restaurant.id),
        name: restaurant.name,
        logo: normalizeImagePath(restaurant.logo || ""),
      },
      categories,
      popularItems,
    });
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

// Get full menu for restaurant (mobile app)
app.get("/api/restaurants/:id/menu", async (req, res) => {
  const { id } = req.params;
  const restaurantId = Number.parseInt(String(id), 10);
  try {
    if (fs.existsSync(NOTEPAD_MENU_PATH)) {
      try {
        const source = fs.readFileSync(NOTEPAD_MENU_PATH, "utf8");
        const parsed = parseNotepadMenu(source);
        if (Array.isArray(parsed) && parsed.length) {
          const categoriesFromTxt = parsed.map((cat, cIndex) => {
            const catSource = String(cat?.sourceNumber || "").trim();
            const catId =
              catSource || slugFromLabel(cat?.name, `cat-${cIndex + 1}`);
            const subcategories = (cat?.subcategories || []).map(
              (sub, sIndex) => {
                const subSource = String(sub?.sourceNumber || "").trim();
                return {
                  id: subSource || `${catId}.${sIndex + 1}`,
                  name: String(sub?.name || "").trim(),
                };
              },
            );
            const addonsToApi = (list) =>
              (Array.isArray(list) ? list : [])
                .map((a, idx) => ({
                  id: String(a?.id || idx + 1),
                  name: String(a?.label || a?.name || "").trim(),
                  price: Number(a?.price || 0),
                }))
                .filter(
                  (a) => a.name && Number.isFinite(a.price) && a.price >= 0,
                );

            const directDishes = (cat?.items || []).map((d, dIndex) => {
              const srcNo = String(d?.sourceNumber || "").trim();
              const forcedId = menuIdFromSourceNumber(srcNo);
              const sizes =
                d?.sizes && typeof d.sizes === "object" ? d.sizes : {};
              const fullPrice =
                sizes.full != null && Number.isFinite(Number(sizes.full))
                  ? Number(sizes.full)
                  : Number(d?.price || 0);
              const halfPrice =
                sizes.half != null && Number.isFinite(Number(sizes.half))
                  ? Number(sizes.half)
                  : null;
              const imgRaw = String(d?.image || "").trim();
              const img = normalizeImagePath(
                imgRaw || imagePathForMenuNumber(srcNo),
              );
              return {
                id: String(forcedId || srcNo || `txt-${catId}-${dIndex + 1}`),
                menuCode: String(forcedId || srcNo || ""),
                name: String(d?.name || "").trim(),
                shortDescription: String(d?.shortDescription || "").trim(),
                description: String(d?.description || "").trim(),
                price: Number.isFinite(fullPrice) ? fullPrice : 0,
                halfPrice: halfPrice != null ? halfPrice : undefined,
                image: img,
                emoji: "🥘",
                rating: 4.8,
                totalReviews: 0,
                prepTimeMins:
                  d?.prepTimeMins != null &&
                  Number.isFinite(Number(d.prepTimeMins))
                    ? Math.max(1, Math.round(Number(d.prepTimeMins)))
                    : 15,
                isPopular: Boolean(d?.isPopular),
                isVeg: Boolean(d?.isVeg),
                isSpicy: Boolean(d?.isSpicy),
                isAvailable: true,
                isHalfAvailable: halfPrice != null && halfPrice > 0,
                subcategoryId: null,
                addons: addonsToApi(d?.addons),
                totalOrders: 0,
                sort: dIndex,
              };
            });

            const subDishes = (cat?.subcategories || []).flatMap(
              (sub, sIndex) => {
                const subSource = String(sub?.sourceNumber || "").trim();
                const subId = subSource || `${catId}.${sIndex + 1}`;
                return (sub?.items || []).map((d, dIndex) => {
                  const srcNo = String(d?.sourceNumber || "").trim();
                  const forcedId = menuIdFromSourceNumber(srcNo);
                  const sizes =
                    d?.sizes && typeof d.sizes === "object" ? d.sizes : {};
                  const fullPrice =
                    sizes.full != null && Number.isFinite(Number(sizes.full))
                      ? Number(sizes.full)
                      : Number(d?.price || 0);
                  const halfPrice =
                    sizes.half != null && Number.isFinite(Number(sizes.half))
                      ? Number(sizes.half)
                      : null;
                  const imgRaw = String(d?.image || "").trim();
                  const img = normalizeImagePath(
                    imgRaw || imagePathForMenuNumber(srcNo),
                  );
                  return {
                    id: String(
                      forcedId ||
                        srcNo ||
                        `txt-${catId}-${subId}-${dIndex + 1}`,
                    ),
                    menuCode: String(forcedId || srcNo || ""),
                    name: String(d?.name || "").trim(),
                    shortDescription: String(d?.shortDescription || "").trim(),
                    description: String(d?.description || "").trim(),
                    price: Number.isFinite(fullPrice) ? fullPrice : 0,
                    halfPrice: halfPrice != null ? halfPrice : undefined,
                    image: img,
                    emoji: "🥘",
                    rating: 4.8,
                    totalReviews: 0,
                    prepTimeMins:
                      d?.prepTimeMins != null &&
                      Number.isFinite(Number(d.prepTimeMins))
                        ? Math.max(1, Math.round(Number(d.prepTimeMins)))
                        : 15,
                    isPopular: Boolean(d?.isPopular),
                    isVeg: Boolean(d?.isVeg),
                    isSpicy: Boolean(d?.isSpicy),
                    isAvailable: true,
                    isHalfAvailable: halfPrice != null && halfPrice > 0,
                    subcategoryId: subId,
                    addons: addonsToApi(d?.addons),
                    totalOrders: 0,
                    sort: dIndex,
                  };
                });
              },
            );

            const dishes = [...directDishes, ...subDishes];
            return {
              id: catId,
              name: String(cat?.name || "").trim(),
              slug: slugFromLabel(cat?.name, catId),
              emoji: "🍴",
              image: "",
              subcategories: subcategories.filter((s) => s.name),
              dishes,
            };
          });

          return res.json({ ok: true, categories: categoriesFromTxt });
        }
      } catch {}
    }

    const tenantCategories = Number.isFinite(restaurantId)
      ? await all(
          "SELECT * FROM categories WHERE restaurant_id = ? ORDER BY sort ASC, id ASC",
          [restaurantId],
        )
      : [];
    const categories = tenantCategories.length
      ? tenantCategories
      : await all(
          "SELECT * FROM categories WHERE restaurant_id IS NULL ORDER BY sort ASC, id ASC",
        );

    // For each category, get subcategories and items
    const result = await Promise.all(
      (categories || []).map(async (cat) => {
        const subcategories = await all(
          "SELECT * FROM subcategories WHERE category_id = ? AND restaurant_id = ? ORDER BY sort ASC, id ASC",
          [cat.id, restaurantId],
        );

        const dishes = await all(
          "SELECT * FROM category_items WHERE category_id = ? AND restaurant_id = ? AND COALESCE(enabled,1)=1 ORDER BY sort ASC, id ASC",
          [cat.id, restaurantId],
        );

        return {
          id: cat.id,
          name: cat.label || cat.name || "",
          slug: cat.slug || `cat-${cat.id}`,
          emoji: cat.emoji || "🍴",
          image: normalizeImagePath(cat.image || ""),
          subcategories: (subcategories || []).map((s) => ({
            id: s.id,
            name: s.label || s.name || "",
          })),
          dishes: (dishes || []).map((d) => {
            const addons = (() => {
              try {
                const parsed = JSON.parse(String(d.addons || "[]"));
                const list = Array.isArray(parsed) ? parsed : [];
                return list
                  .map((a) => ({
                    id: String(a?.id || ""),
                    name: String(a?.label || a?.name || "").trim(),
                    price: Number(a?.price || 0),
                    isAvailable: a?.enabled === false ? false : true,
                  }))
                  .filter((a) => a.name && Number.isFinite(a.price));
              } catch {
                return [];
              }
            })();

            const halfPriceRaw =
              d.half_price != null ? Number(d.half_price) : null;
            const halfPrice =
              halfPriceRaw != null && Number.isFinite(halfPriceRaw)
                ? halfPriceRaw
                : undefined;

            return {
              id: d.id,
              name: d.title || d.name || "",
              shortDescription: String(d.short_description || "").trim(),
              description: String(d.description || "").trim(),
              price: Number(d.price || 0),
              halfPrice,
              image: normalizeImagePath(d.image || ""),
              emoji: d.emoji || "🥘",
              rating: Number(d.rating || 4.8),
              totalReviews: d.total_reviews || 0,
              prepTimeMins: d.prep_time_mins || 15,
              isPopular: Boolean(d.is_popular || d.is_best_seller),
              isVeg: Boolean(d.is_veg),
              isSpicy: Boolean(d.is_spicy),
              isAvailable: Number(d.enabled ?? d.is_available ?? 1) !== 0,
              isHalfAvailable:
                Number(d.allow_half ?? 0) === 1 || Boolean(halfPrice),
              subcategoryId: d.subcategory_id || null,
              addons,
              totalOrders: 0,
            };
          }),
        };
      }),
    );

    res.json({ ok: true, categories: result });
  } catch (e) {
    console.error("Error fetching menu:", e);
    res.status(500).json({ error: "Failed to fetch menu" });
  }
});

app.delete("/api/super/restaurants/:id", async (req, res) => {
  const { id } = req.params;
  const restaurantId = Number.parseInt(String(id), 10);
  if (!Number.isFinite(restaurantId)) {
    return res.status(400).json({ ok: false, error: "invalid_restaurant_id" });
  }

  try {
    const exists = await get("SELECT id FROM restaurants WHERE id = ?", [
      restaurantId,
    ]);
    if (!exists) {
      return res.status(404).json({ ok: false, error: "restaurant_not_found" });
    }

    const hasColumn = async (table, column) => {
      const rows = await all(`PRAGMA table_info(${table})`);
      return (rows || []).some((r) => r && r.name === column);
    };
    const deleteTenantRows = async (table) => {
      const ok = await hasColumn(table, "restaurant_id");
      if (!ok) return;
      await run(`DELETE FROM ${table} WHERE restaurant_id = ?`, [restaurantId]);
    };

    await run("BEGIN");
    try {
      await run("DELETE FROM users WHERE restaurant_id = ?", [restaurantId]);
      await deleteTenantRows("orders");
      await deleteTenantRows("category_items");
      await deleteTenantRows("subcategories");
      await deleteTenantRows("categories");
      await deleteTenantRows("more_items");
      await deleteTenantRows("specials");
      await run("DELETE FROM restaurants WHERE id = ?", [restaurantId]);
      await run("COMMIT");
    } catch (e) {
      await run("ROLLBACK");
      throw e;
    }

    return res.json({ ok: true });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

app.post("/api/super/restaurants/:id/seed-sample", async (req, res) => {
  const { id } = req.params;
  const restaurantId = Number.parseInt(String(id), 10);
  if (!Number.isFinite(restaurantId)) {
    return res.status(400).json({ ok: false, error: "invalid_restaurant_id" });
  }

  const force =
    String(req.query?.force || "").trim() === "1" || req.body?.force === true;

  try {
    const restaurant = await get("SELECT id FROM restaurants WHERE id = ?", [
      restaurantId,
    ]);
    if (!restaurant) {
      return res.status(404).json({ ok: false, error: "restaurant_not_found" });
    }
    const result = await seedSampleRestaurantData(restaurantId, { force });
    return res.json(result);
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

app.get("/api/super/restaurants/:id/credentials", async (req, res) => {
  const { id } = req.params;
  const restaurantId = Number.parseInt(String(id), 10);
  if (!Number.isFinite(restaurantId)) {
    return res.status(400).json({ ok: false, error: "invalid_restaurant_id" });
  }

  try {
    const restaurant = await get(
      "SELECT id, name FROM restaurants WHERE id = ?",
      [restaurantId],
    );
    if (!restaurant) {
      return res.status(404).json({ ok: false, error: "restaurant_not_found" });
    }

    const admin = await get(
      "SELECT id, username, password, full_name, email, phone, status, created_at FROM users WHERE restaurant_id = ? AND role = 'restaurant_admin' ORDER BY created_at ASC, id ASC LIMIT 1",
      [restaurantId],
    );
    if (!admin) {
      return res.status(404).json({ ok: false, error: "admin_not_found" });
    }

    return res.json({
      ok: true,
      restaurant,
      credentials: {
        username: admin.username,
        password: admin.password,
      },
      admin: {
        id: admin.id,
        full_name: admin.full_name,
        email: admin.email,
        phone: admin.phone,
        status: admin.status,
        created_at: admin.created_at,
      },
    });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});

app.get("/api/super/users", async (req, res) => {
  try {
    const rows = await all(
      "SELECT u.*, r.name as restaurant_name FROM users u LEFT JOIN restaurants r ON u.restaurant_id = r.id ORDER BY u.created_at DESC",
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/super/users", async (req, res) => {
  const { username, password, full_name, email, phone, role, restaurant_id } =
    req.body || {};
  if (!username || !password)
    return res.status(400).json({ error: "username_password_required" });

  try {
    await run(
      "INSERT INTO users(username, password, full_name, email, phone, role, restaurant_id, status, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
      [
        username.toLowerCase(),
        password,
        full_name,
        email,
        phone,
        role || "customer",
        restaurant_id || null,
        "active",
        Date.now(),
      ],
    );
    res.json({ ok: true });
  } catch (e) {
    if (String(e?.message).includes("UNIQUE"))
      return res.status(400).json({ error: "username_taken" });
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/super/users/:id", async (req, res) => {
  const { id } = req.params;
  try {
    await run("DELETE FROM users WHERE id = ?", [id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.patch("/api/super/users/:id/status", async (req, res) => {
  const { id } = req.params;
  const { status } = req.body || {};
  if (!status) return res.status(400).json({ error: "status_required" });
  try {
    await run("UPDATE users SET status = ? WHERE id = ?", [status, id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/super/reports/commissions", async (req, res) => {
  try {
    const timeframe = req.query.timeframe || "month";
    let dateFilter = "";
    if (timeframe === "day") {
      const start = new Date();
      start.setHours(0, 0, 0, 0);
      dateFilter = ` AND o.created_at >= ${start.getTime()}`;
    } else if (timeframe === "week") {
      const start = new Date();
      start.setDate(start.getDate() - 7);
      dateFilter = ` AND o.created_at >= ${start.getTime()}`;
    } else if (timeframe === "month") {
      const start = new Date();
      start.setMonth(start.getMonth() - 1);
      dateFilter = ` AND o.created_at >= ${start.getTime()}`;
    }

    const query = `
      SELECT 
        r.id, 
        r.name, 
        r.logo,
        r.commission_rate,
        COUNT(o.id) as total_orders,
        SUM(CASE WHEN o.status = 'cancelled' THEN 1 ELSE 0 END) as cancelled_orders,
        SUM(CASE WHEN o.status IN ('delivered', 'completed', 'ready', 'ontheway') THEN 1 ELSE 0 END) as success_orders,
        SUM(CASE WHEN o.status IN ('delivered', 'completed', 'ready', 'ontheway') THEN o.total ELSE 0 END) as total_sales
      FROM restaurants r
      LEFT JOIN orders o ON r.id = o.restaurant_id ${dateFilter}
      GROUP BY r.id, r.name, r.logo, r.commission_rate
    `;
    const rows = await all(query);
    const data = rows.map((r) => ({
      ...r,
      total_sales: r.total_sales || 0,
      net_orders: (r.success_orders || 0) - (r.cancelled_orders || 0),
      commission: (r.total_sales || 0) * ((r.commission_rate || 5.0) / 100),
    }));
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/orders/:id/approve-items", async (req, res) => {
  const { id } = req.params;
  try {
    await run("UPDATE orders SET has_new_items = 0 WHERE id = ?", [id]);
    await run("UPDATE order_items SET is_new = 0 WHERE order_id = ?", [id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/reports/sales", async (req, res) => {
  const { start, end, restaurant_id } = req.query;
  try {
    const rows = await all(
      `
      SELECT date(created_at/1000, 'unixepoch') as date, COUNT(*) as order_count, SUM(total) as revenue 
      FROM orders 
      WHERE restaurant_id = ? AND created_at >= ? AND created_at <= ?
      GROUP BY date
      ORDER BY date ASC
    `,
      [restaurant_id, Number(start) || 0, Number(end) || Date.now()],
    );
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/tables/status", async (req, res) => {
  const { restaurant_id } = req.query;
  try {
    const occupied = await all(
      "SELECT table_no FROM orders WHERE restaurant_id = ? AND status NOT IN ('completed','cancelled','delivered')",
      [restaurant_id],
    );
    const now = Date.now();
    const from = now - 4 * 60 * 60 * 1000;
    const to = now + 24 * 60 * 60 * 1000;
    const booked = await all(
      `SELECT t.table_no
       FROM restaurant_bookings b
       JOIN restaurant_tables t ON b.table_id=t.id
       WHERE b.restaurant_id=?
         AND b.status NOT IN ('cancelled','rejected','completed')
         AND b.booking_time IS NOT NULL
         AND b.booking_time BETWEEN ? AND ?
       GROUP BY t.table_no
       ORDER BY CAST(t.table_no AS INTEGER) ASC`,
      [restaurant_id, from, to],
    );
    res.json({
      occupied: occupied.map((o) => o.table_no),
      booked: booked.map((o) => o.table_no),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/super/orders", async (req, res) => {
  try {
    const query = `
      SELECT 
        o.id,
        o.total,
        o.status,
        o.created_at,
        o.method,
        o.contact_name,
        r.name as restaurant_name,
        r.commission_rate
      FROM orders o
      JOIN restaurants r ON o.restaurant_id = r.id
      ORDER BY o.created_at DESC
    `;
    const rows = await all(query);
    const data = rows.map((o) => ({
      ...o,
      commission_amount: (o.total * (o.commission_rate || 5.0)) / 100,
    }));
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Driver auth (simple demo)
const driverTokens = new Map(); // token -> { id, username, issuedAt }
app.post("/api/driver/login", async (req, res) => {
  const username = String(req.body?.username || "")
    .trim()
    .toLowerCase();
  const password = String(req.body?.password || "").trim();
  try {
    const d = await get("SELECT * FROM drivers WHERE LOWER(username)=?", [
      username,
    ]);
    if (!d || d.password !== password) {
      return res.status(401).json({ ok: false, error: "invalid_credentials" });
    }
    const token = crypto.randomBytes(16).toString("hex");
    driverTokens.set(token, {
      id: d.id,
      username: d.username,
      issuedAt: Date.now(),
    });
    return res.json({
      ok: true,
      token,
      driver: { id: d.id, username: d.username },
    });
  } catch (e) {
    return res.status(500).json({ ok: false, error: e.message });
  }
});
app.get("/api/drivers", async (req, res) => {
  try {
    const rows = await all("SELECT id, username FROM drivers ORDER BY id ASC");
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.post("/api/drivers", async (req, res) => {
  const username = String(req.body?.username || "")
    .trim()
    .toLowerCase();
  const password = String(req.body?.password || "").trim();
  if (!username || username.length < 3 || !password || password.length < 6) {
    return res.status(400).json({
      error: "invalid_credentials",
      message: "weak_username_or_password",
    });
  }
  try {
    await run("INSERT INTO drivers(username, password) VALUES (?,?)", [
      username,
      password,
    ]);
    const driver = await get(
      "SELECT id, username FROM drivers WHERE username=?",
      [username],
    );
    res.json({ ok: true, driver });
  } catch (e) {
    if (String(e?.message || "").includes("UNIQUE")) {
      return res.status(409).json({ error: "username_taken" });
    }
    return res.status(500).json({ error: e.message });
  }
});

// Restaurant settings (for bill printing)
app.get("/api/settings/restaurant", async (req, res) => {
  try {
    const v = await getSettingJson("restaurant_info");
    res.json(
      v || {
        name: "Isuru Eats",
        address: "Colombo, Sri Lanka",
        phone: "+94 77 000 0000",
      },
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.put("/api/settings/restaurant", async (req, res) => {
  const { name, address, phone } = req.body || {};
  try {
    await upsertSettingJson("restaurant_info", {
      name: String(name || ""),
      address: String(address || ""),
      phone: String(phone || ""),
    });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Assign rider to order
app.put("/api/orders/:id/rider", async (req, res) => {
  const id = String(req.params.id);
  const driverId =
    req.body?.driverId != null ? Number(req.body.driverId) : null;
  try {
    const order = await get("SELECT * FROM orders WHERE id=?", [id]);
    if (!order) return res.status(404).json({ error: "not_found" });
    await run("UPDATE orders SET driver_id=? WHERE id=?", [driverId, id]);
    const updated = await get("SELECT * FROM orders WHERE id=?", [id]);
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Add item(s) to existing order (for admin adding items to dining/takeaway/delivery)
app.post("/api/orders/:id/items", async (req, res) => {
  const id = String(req.params.id);
  const incomingItems = Array.isArray(req.body?.items)
    ? req.body.items
    : req.body
      ? [req.body]
      : [];
  const cleanItems = incomingItems
    .map((item) => ({
      name: getOrderItemName(item).trim(),
      price: getOrderItemPrice(item),
      quantity: getOrderItemQuantity(item),
      portion: item?.portion || null,
      addons: normalizeAddons(item?.addons || []),
    }))
    .filter((item) => item.name && item.price >= 0);
  if (!cleanItems.length)
    return res.status(400).json({ error: "items_required" });
  try {
    const order = await get("SELECT * FROM orders WHERE id=?", [id]);
    if (!order) return res.status(404).json({ error: "not_found" });
    for (const item of cleanItems) {
      await run(
        "INSERT INTO order_items(order_id, name, price, quantity, portion, addons, is_new) VALUES (?,?,?,?,?,?,?)",
        [
          id,
          item.name,
          item.price,
          item.quantity,
          item.portion || null,
          item.addons,
          1,
        ],
      );
    }
    // Recalculate totals
    const sums = await all(
      "SELECT price, quantity FROM order_items WHERE order_id=?",
      [id],
    );
    const subtotal = (sums || []).reduce(
      (s, r) => s + Number(r.price || 0) * Number(r.quantity || 0),
      0,
    );
    const orderType = String(order.order_type || "delivery");
    const deliveryFee =
      orderType === "delivery"
        ? Math.max(0, Number(order.delivery_fee || 0))
        : 0;
    const discountPct = await getDiscountPct();
    const discount = Math.max(0, (subtotal * discountPct) / 100);
    const total = Math.max(0, subtotal + deliveryFee - discount);
    await run("UPDATE orders SET subtotal=?, discount=?, total=? WHERE id=?", [
      subtotal,
      discount,
      total,
      id,
    ]);
    await run("UPDATE orders SET has_new_items=1 WHERE id=?", [id]);
    const updatedOrder = await get("SELECT * FROM orders WHERE id=?", [id]);
    const items = await all(
      "SELECT * FROM order_items WHERE order_id=? ORDER BY id ASC",
      [id],
    );
    res.json({
      order: updatedOrder,
      items: (items || []).map((r) => ({
        ...r,
        addons: (() => {
          try {
            return JSON.parse(String(r.addons || "[]"));
          } catch {
            return [];
          }
        })(),
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// API
// Uploads
const uploadDir = path.join(__dirname, "uploads");
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const safe =
      Date.now() + "-" + file.originalname.replace(/[^\w.\-]+/g, "_");
    cb(null, safe);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    const ok =
      /^image\//i.test(file.mimetype) &&
      /\.(png|jpe?g|gif|webp|bmp|svg)$/i.test(file.originalname);
    if (ok) cb(null, true);
    else cb(new multer.MulterError("LIMIT_UNEXPECTED_FILE", "image"));
  },
});
app.use("/uploads", express.static(uploadDir));
app.get("/assets/homecategories/:index", (req, res) => {
  const index = String(req.params.index || "").trim();
  if (!/^\d+$/.test(index)) return res.status(404).end();
  const dir = path.join(__dirname, "..", "assets", "homecategories");
  const candidates = [
    `${index}.png`,
    `${index}.png.png`,
    `${index}.jpg`,
    `${index}.jpeg`,
    `${index}.webp`,
  ];
  const found = candidates
    .map((name) => path.join(dir, name))
    .find((filePath) => fs.existsSync(filePath));
  if (!found) return res.status(404).end();
  res.setHeader("Cache-Control", "no-store");
  res.sendFile(found);
});
app.use(
  "/assets",
  express.static(path.join(__dirname, "..", "assets"), {
    etag: false,
    maxAge: 0,
  }),
);
app.post("/api/upload", (req, res) => {
  upload.single("image")(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      const msg =
        err.code === "LIMIT_FILE_SIZE"
          ? "File too large (max 5MB)"
          : "Invalid image file";
      return res.status(400).json({ error: msg });
    } else if (err) {
      return res.status(500).json({ error: err.message || "Upload failed" });
    }
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });
    const originalUrl = `/uploads/${req.file.filename}`;
    const type = String(req.file.mimetype || "");
    // For SVG or when sharp not available, just return original
    if (!sharp || /svg/i.test(type)) {
      return res.json({
        url: originalUrl,
        original: originalUrl,
        type,
        size: req.file.size,
      });
    }
    (async () => {
      try {
        const base = path.parse(req.file.filename).name;
        const mobileName = `${base}-m720.webp`;
        const thumbName = `${base}-t360.webp`;
        const mobilePath = path.join(uploadDir, mobileName);
        const thumbPath = path.join(uploadDir, thumbName);
        await sharp(req.file.path)
          .rotate()
          .resize({ width: 720, withoutEnlargement: true })
          .webp({ quality: 78 })
          .toFile(mobilePath);
        await sharp(req.file.path)
          .rotate()
          .resize({ width: 360, withoutEnlargement: true })
          .webp({ quality: 74 })
          .toFile(thumbPath);
        const mobileUrl = `/uploads/${mobileName}`;
        const thumbUrl = `/uploads/${thumbName}`;
        res.json({
          url: mobileUrl,
          original: originalUrl,
          mobile: mobileUrl,
          thumb: thumbUrl,
          type,
          size: req.file.size,
        });
      } catch (e) {
        // Fallback to original if processing fails
        res.json({
          url: originalUrl,
          original: originalUrl,
          type,
          size: req.file.size,
          error: "opt_failed",
        });
      }
    })();
  });
});

function normalizeImagePath(image) {
  if (!image) return image;
  try {
    // If absolute URL that points to our /uploads path, store only the pathname
    if (/^https?:\/\//i.test(image)) {
      const u = new URL(image);
      if (u.pathname && u.pathname.startsWith("/uploads/")) return u.pathname;
    }
  } catch {}
  return image;
}

function normalizeAddons(raw) {
  if (raw == null) return "[]";
  if (Array.isArray(raw)) {
    const cleaned = raw
      .map((a) => ({
        label: String(a?.label || "").trim(),
        price: Number(a?.price || 0),
        enabled: a?.enabled === undefined ? true : Boolean(a.enabled),
      }))
      .filter((a) => a.label && Number.isFinite(a.price));
    return JSON.stringify(cleaned);
  }
  if (typeof raw === "string") {
    const s = raw.trim();
    if (!s) return "[]";
    try {
      const parsed = JSON.parse(s);
      return normalizeAddons(parsed);
    } catch {
      return "[]";
    }
  }
  return "[]";
}

function normalizeStringList(raw) {
  if (raw == null) return "[]";
  if (Array.isArray(raw)) {
    const cleaned = raw
      .map((x) => String(x || "").trim())
      .filter(Boolean)
      .slice(0, 25);
    return JSON.stringify(cleaned);
  }
  if (typeof raw === "string") {
    const s = raw.trim();
    if (!s) return "[]";
    try {
      const parsed = JSON.parse(s);
      return normalizeStringList(parsed);
    } catch {
      const cleaned = s
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 25);
      return JSON.stringify(cleaned);
    }
  }
  return "[]";
}

function parseStringList(raw) {
  if (raw == null) return [];
  if (Array.isArray(raw)) {
    return raw
      .map((x) => String(x || "").trim())
      .filter(Boolean)
      .slice(0, 25);
  }
  if (typeof raw === "string") {
    const s = raw.trim();
    if (!s) return [];
    try {
      const parsed = JSON.parse(s);
      return parseStringList(parsed);
    } catch {
      return s
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean)
        .slice(0, 25);
    }
  }
  return [];
}

function normalizeSpecialRow(r) {
  if (!r) return r;
  const includes_json = String(r.includes_json ?? r.includes ?? "[]");
  const dealPriceRaw =
    r.deal_price === undefined ? (r.dealPrice ?? r.price) : r.deal_price;
  const deal_price =
    dealPriceRaw == null
      ? null
      : Number.isFinite(Number(dealPriceRaw))
        ? Number(dealPriceRaw)
        : null;
  return {
    ...r,
    image: normalizeImagePath(r.image || ""),
    description: String(r.description || ""),
    serves: String(r.serves || ""),
    deal_price,
    includes_json,
    includes: parseStringList(includes_json),
  };
}

app.get("/api/home", async (req, res) => {
  try {
    const restId = req.query?.restaurant_id
      ? Number(req.query.restaurant_id)
      : null;
    let where = restId
      ? " WHERE restaurant_id = ?"
      : " WHERE restaurant_id IS NULL";
    let params = restId ? [restId] : [];

    // Get restaurant info if restId provided
    let restaurantName = "Isuru Eats";
    if (restId) {
      const rest = await get("SELECT name FROM restaurants WHERE id = ?", [
        restId,
      ]);
      if (!rest) return res.status(404).json({ error: "restaurant_not_found" });
      restaurantName = rest.name;
    }

    const specials = await all(
      `SELECT * FROM specials${where} ORDER BY sort ASC, id ASC`,
      params,
    );
    const categories = await all(
      `SELECT * FROM categories${where} ORDER BY sort ASC, id ASC`,
      params,
    );
    const more = await all(
      `SELECT * FROM more_items${where} ORDER BY sort ASC, id ASC`,
      params,
    );
    const homeItems = await all(
      `SELECT id, title, description, image, price, allow_half, allow_full FROM category_items${where} AND COALESCE(enabled,1)=1 ORDER BY sort ASC, id ASC`,
      params,
    );
    let bestSellers = await all(
      `SELECT id, title, image, price, allow_half, allow_full FROM category_items${where} AND COALESCE(enabled,1)=1 AND COALESCE(is_best_seller,0)=1 ORDER BY sort ASC, id ASC LIMIT 6`,
      params,
    );
    if (!Array.isArray(bestSellers) || bestSellers.length === 0) {
      bestSellers = await all(
        `SELECT id, title, image, price, allow_half, allow_full FROM category_items${where} AND COALESCE(enabled,1)=1 ORDER BY sort ASC, id ASC LIMIT 6`,
        params,
      );
    }

    // Banner and logo are global settings (not per-restaurant yet)
    const homeBannerRaw = (await getSettingJson("home_banner")) || null;
    const homeBanner = homeBannerRaw
      ? {
          ...homeBannerRaw,
          image: normalizeImagePath(homeBannerRaw.image || ""),
        }
      : null;
    const restaurantLogoRaw = (await getSettingJson("restaurant_logo")) || null;
    const restaurantLogo = restaurantLogoRaw
      ? {
          ...restaurantLogoRaw,
          image: normalizeImagePath(restaurantLogoRaw.image || ""),
        }
      : null;
    const discountPct = await getDiscountPct();

    res.json({
      restaurantName,
      specials: (specials || []).map(normalizeSpecialRow),
      categories: (categories || []).map((r) => ({
        ...r,
        image: normalizeImagePath(r.image || ""),
      })),
      more: (more || []).map((r) => ({
        ...r,
        image: normalizeImagePath(r.image || ""),
      })),
      homeItems: (homeItems || []).map((r) => ({
        ...r,
        image: normalizeImagePath(r.image || ""),
      })),
      bestSellers: (bestSellers || []).map((r) => ({
        ...r,
        image: normalizeImagePath(r.image || ""),
        addons: (() => {
          try {
            return JSON.parse(String(r.addons || "[]"));
          } catch {
            return [];
          }
        })(),
      })),
      homeBanner,
      restaurantLogo,
      discountPct,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/home/logo", async (req, res) => {
  try {
    const logoRaw = (await getSettingJson("restaurant_logo")) || null;
    const logo = logoRaw
      ? {
          ...logoRaw,
          image: normalizeImagePath(logoRaw.image || ""),
        }
      : null;
    res.json(logo || {});
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/home/logo", async (req, res) => {
  try {
    const image = normalizeImagePath(String(req.body?.image || "").trim());
    const payload = {
      image: image || "",
      updatedAt: Date.now(),
    };
    await upsertSettingJson("restaurant_logo", payload);
    res.json({ ok: true, restaurantLogo: payload });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/home/banner", async (req, res) => {
  try {
    const homeBannerRaw = (await getSettingJson("home_banner")) || null;
    const homeBanner = homeBannerRaw
      ? {
          ...homeBannerRaw,
          image: normalizeImagePath(homeBannerRaw.image || ""),
        }
      : null;
    res.json(homeBanner || {});
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/home/banner", async (req, res) => {
  try {
    const image = normalizeImagePath(String(req.body?.image || "").trim());
    const widthRaw = Number(req.body?.width || 0);
    const heightRaw = Number(req.body?.height || 0);
    const width =
      Number.isFinite(widthRaw) && widthRaw > 0 ? Math.round(widthRaw) : null;
    const height =
      Number.isFinite(heightRaw) && heightRaw > 0
        ? Math.round(heightRaw)
        : null;

    const payload = {
      image: image || "",
      width,
      height,
      updatedAt: Date.now(),
    };
    await upsertSettingJson("home_banner", payload);
    res.json({ ok: true, homeBanner: payload });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ----------------- Public Restaurants -----------------
app.get("/api/restaurants", (req, res) => {
  const q = req.query.q || "";
  let sql =
    "SELECT id, name, category, logo, address, city FROM restaurants WHERE status = 'active'";
  const params = [];

  if (q) {
    sql += " AND (name LIKE ? OR category LIKE ? OR city LIKE ?)";
    const p = `%${q}%`;
    params.push(p, p, p);
  }

  db.all(sql, params, (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

// ----------------- Auth -----------------
// --- Specials CRUD ---
app.get("/api/specials", async (req, res) => {
  try {
    const restId = req.query?.restaurant_id
      ? Number(req.query.restaurant_id)
      : null;
    let sql = "SELECT * FROM specials";
    let params = [];
    if (restId) {
      sql += " WHERE restaurant_id = ?";
      params.push(restId);
    } else {
      sql += " WHERE restaurant_id IS NULL";
    }
    sql += " ORDER BY sort ASC, id ASC";
    const rows = await all(sql, params);
    res.json((rows || []).map(normalizeSpecialRow));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/specials/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id) || id <= 0)
    return res.status(400).json({ error: "invalid_id" });
  try {
    const row = await get("SELECT * FROM specials WHERE id = ?", [id]);
    if (!row) return res.status(404).json({ error: "not_found" });
    res.json(normalizeSpecialRow(row));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Specials CRUD
app.post("/api/specials", async (req, res) => {
  const { title, subtitle = "", sort = 0 } = req.body || {};
  const discountRaw = Number(req.body?.discount ?? 0);
  const discount = Number.isFinite(discountRaw) ? discountRaw : 0;
  const image = normalizeImagePath(req.body?.image);
  const description = String(req.body?.description || "").trim();
  const serves = String(req.body?.serves || "").trim();
  const dealPriceRaw =
    req.body?.deal_price ?? req.body?.dealPrice ?? req.body?.price ?? null;
  const deal_price =
    dealPriceRaw == null
      ? null
      : Number.isFinite(Number(dealPriceRaw))
        ? Number(dealPriceRaw)
        : null;
  const includes_json = normalizeStringList(
    req.body?.includes ?? req.body?.includes_json,
  );
  if (!title || !image)
    return res.status(400).json({ error: "title and image are required" });
  try {
    const r = await run(
      "INSERT INTO specials(title, subtitle, image, sort, discount, description, serves, deal_price, includes_json, restaurant_id) VALUES (?,?,?,?,?,?,?,?,?,?)",
      [
        title,
        subtitle,
        image,
        sort,
        discount,
        description,
        serves,
        deal_price,
        includes_json,
        req.body?.restaurant_id || null,
      ],
    );
    const row = await get("SELECT * FROM specials WHERE id = ?", [r.id]);
    res.json(normalizeSpecialRow(row));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.put("/api/specials/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { title, subtitle = "", sort = 0 } = req.body || {};
  const discountRaw = Number(req.body?.discount ?? 0);
  const discount = Number.isFinite(discountRaw) ? discountRaw : 0;
  const image = normalizeImagePath(req.body?.image);
  const description = String(req.body?.description || "").trim();
  const serves = String(req.body?.serves || "").trim();
  const dealPriceRaw =
    req.body?.deal_price ?? req.body?.dealPrice ?? req.body?.price ?? null;
  const deal_price =
    dealPriceRaw == null
      ? null
      : Number.isFinite(Number(dealPriceRaw))
        ? Number(dealPriceRaw)
        : null;
  const includes_json = normalizeStringList(
    req.body?.includes ?? req.body?.includes_json,
  );
  try {
    await run(
      "UPDATE specials SET title=?, subtitle=?, image=?, sort=?, discount=?, description=?, serves=?, deal_price=?, includes_json=? WHERE id=?",
      [
        title,
        subtitle,
        image,
        sort,
        discount,
        description,
        serves,
        deal_price,
        includes_json,
        id,
      ],
    );
    const row = await get("SELECT * FROM specials WHERE id = ?", [id]);
    res.json(normalizeSpecialRow(row));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.delete("/api/specials/:id", async (req, res) => {
  const id = Number(req.params.id);
  try {
    await run("DELETE FROM specials WHERE id=?", [id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Categories CRUD
app.get("/api/categories", async (req, res) => {
  try {
    const restId = req.query?.restaurant_id
      ? Number(req.query.restaurant_id)
      : null;
    let sql = "SELECT * FROM categories";
    let params = [];
    if (restId) {
      sql += " WHERE restaurant_id = ?";
      params.push(restId);
    } else {
      sql += " WHERE restaurant_id IS NULL";
    }
    sql += " ORDER BY sort ASC, id ASC";
    const rows = await all(sql, params);
    res.json(
      (rows || []).map((r) => ({
        ...r,
        image: normalizeImagePath(r.image || ""),
      })),
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/category_items", async (req, res) => {
  try {
    const restId = req.query?.restaurant_id;
    let sql = "SELECT * FROM items";
    let params = [];
    if (restId) {
      sql += " WHERE restaurant_id = ?";
      params.push(restId);
    }
    const rows = await all(sql, params);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.post("/api/categories", async (req, res) => {
  const { label, slug, sort = 0, restaurant_id } = req.body || {};
  const useSubRaw = Number(req.body?.use_subcategories || 0);
  const use_subcategories = Number.isFinite(useSubRaw) && useSubRaw > 0 ? 1 : 0;
  const image = normalizeImagePath(req.body?.image || "");
  if (!label || !slug)
    return res.status(400).json({ error: "label and slug are required" });
  try {
    const r = await run(
      "INSERT INTO categories(label, slug, image, sort, use_subcategories, restaurant_id) VALUES (?,?,?,?,?,?)",
      [label, slug, image, sort, use_subcategories, restaurant_id || null],
    );
    const row = await get("SELECT * FROM categories WHERE id = ?", [r.id]);
    res.json(row);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.put("/api/categories/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { label, slug, sort = 0 } = req.body || {};
  const image = normalizeImagePath(req.body?.image || "");
  const use_subcategories_param =
    req.body?.use_subcategories === undefined
      ? null
      : Number(req.body?.use_subcategories || 0) > 0
        ? 1
        : 0;
  try {
    await run(
      "UPDATE categories SET label=?, slug=?, image=?, sort=?, use_subcategories=COALESCE(?, use_subcategories) WHERE id=?",
      [label, slug, image, sort, use_subcategories_param, id],
    );
    const row = await get("SELECT * FROM categories WHERE id = ?", [id]);
    res.json(row);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.delete("/api/categories/:id", async (req, res) => {
  const id = Number(req.params.id);
  try {
    await run("DELETE FROM categories WHERE id=?", [id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Subcategories CRUD
app.get("/api/categories/:categoryId/subcategories", async (req, res) => {
  const categoryId = Number(req.params.categoryId);
  try {
    const rows = await all(
      "SELECT * FROM subcategories WHERE category_id=? ORDER BY sort ASC, id ASC",
      [categoryId],
    );
    res.json(
      (rows || []).map((r) => ({
        ...r,
        image: normalizeImagePath(r.image || ""),
      })),
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.get("/api/subcategories", async (req, res) => {
  const restId = req.query.restaurant_id || null;
  const catId = req.query.category_id || null;
  try {
    let sql = "SELECT * FROM subcategories WHERE 1=1";
    const params = [];
    if (restId) {
      sql += " AND restaurant_id = ?";
      params.push(restId);
    }
    if (catId) {
      sql += " AND category_id = ?";
      params.push(catId);
    }
    sql += " ORDER BY sort ASC";
    const rows = await all(sql, params);
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/categories/:categoryId/subcategories", async (req, res) => {
  const categoryId = Number(req.params.categoryId);
  const {
    label,
    sort = 0,
    enabled = 1,
    image = "",
    restaurant_id,
  } = req.body || {};
  if (!label) return res.status(400).json({ error: "label_required" });
  try {
    const r = await run(
      "INSERT INTO subcategories(category_id, label, image, sort, enabled, restaurant_id) VALUES (?,?,?,?,?,?)",
      [categoryId, label, image, sort, enabled, restaurant_id],
    );
    const row = await get("SELECT * FROM subcategories WHERE id = ?", [r.id]);
    res.json({
      ...row,
      image: normalizeImagePath(row?.image || ""),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.put("/api/categories/:categoryId/subcategories/:id", async (req, res) => {
  const id = Number(req.params.id);
  const categoryId = Number(req.params.categoryId);
  const label = String(req.body?.label || "").trim();
  const sort = Number(req.body?.sort || 0) || 0;
  const enabled =
    req.body?.enabled === undefined
      ? 1
      : Number(req.body?.enabled || 0) > 0
        ? 1
        : 0;
  const image = normalizeImagePath(String(req.body?.image || "").trim());
  if (!label) return res.status(400).json({ error: "label_required" });
  try {
    await run(
      "UPDATE subcategories SET category_id=?, label=?, image=?, sort=?, enabled=? WHERE id=?",
      [categoryId, label, image || "", sort, enabled, id],
    );
    const row = await get("SELECT * FROM subcategories WHERE id = ?", [id]);
    res.json({
      ...row,
      image: normalizeImagePath(row?.image || ""),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.delete(
  "/api/categories/:categoryId/subcategories/:id",
  async (req, res) => {
    const id = Number(req.params.id);
    try {
      await run("DELETE FROM subcategories WHERE id=?", [id]);
      res.json({ ok: true });
    } catch (e) {
      res.status(500).json({ error: e.message });
    }
  },
);

app.post("/api/more", async (req, res) => {
  const { title, sort = 0, restaurant_id } = req.body || {};
  const image = normalizeImagePath(req.body?.image);
  if (!title || !image)
    return res.status(400).json({ error: "title and image are required" });
  try {
    const r = await run(
      "INSERT INTO more_items(title, image, sort, restaurant_id) VALUES (?,?,?,?)",
      [title, image, sort, restaurant_id || null],
    );
    const row = await get("SELECT * FROM more_items WHERE id = ?", [r.id]);
    res.json(row);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.put("/api/more/:id", async (req, res) => {
  const id = Number(req.params.id);
  const { title, sort = 0 } = req.body || {};
  const image = normalizeImagePath(req.body?.image);
  try {
    await run("UPDATE more_items SET title=?, image=?, sort=? WHERE id=?", [
      title,
      image,
      sort,
      id,
    ]);
    const row = await get("SELECT * FROM more_items WHERE id = ?", [id]);
    res.json(row);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.delete("/api/more/:id", async (req, res) => {
  const id = Number(req.params.id);
  try {
    await run("DELETE FROM more_items WHERE id=?", [id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Category Items CRUD
app.get("/api/categories/:categoryId/items", async (req, res) => {
  const categoryId = Number(req.params.categoryId);
  const restId = req.query?.restaurant_id
    ? Number(req.query.restaurant_id)
    : null;
  const subRaw = req.query?.sub;
  const sub =
    subRaw === undefined || subRaw === null || String(subRaw).trim() === ""
      ? null
      : Number(subRaw);
  const onlyEnabled = String(req.query?.public || "") === "1";
  try {
    let sql = "SELECT * FROM category_items WHERE category_id=?";
    const params = [categoryId];
    if (restId) {
      sql += " AND restaurant_id = ?";
      params.push(restId);
    } else {
      sql += " AND restaurant_id IS NULL";
    }
    if (onlyEnabled) sql += " AND enabled=1";
    if (sub != null && Number.isFinite(sub)) {
      if (Number(sub) < 0) sql += " AND subcategory_id IS NULL";
      else {
        sql += " AND subcategory_id=?";
        params.push(Math.round(Number(sub)));
      }
    }
    sql += " ORDER BY sort ASC, id ASC";
    const items = await all(sql, params);
    res.json(
      (items || []).map((r) => ({
        ...r,
        image: normalizeImagePath(r.image || ""),
        addons: (() => {
          try {
            return JSON.parse(String(r.addons || "[]"));
          } catch {
            return [];
          }
        })(),
      })),
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/categories/slug/:slug/items", async (req, res) => {
  const slug = String(req.params.slug || "").trim();
  if (!slug) return res.status(400).json({ error: "slug_required" });
  const subRaw = req.query?.sub;
  const sub =
    subRaw === undefined || subRaw === null || String(subRaw).trim() === ""
      ? null
      : Number(subRaw);
  const restId = req.query?.restaurant_id
    ? Number(req.query.restaurant_id)
    : null;
  try {
    let catSql = "SELECT * FROM categories WHERE slug = ? COLLATE NOCASE";
    const catParams = [slug];
    if (restId) {
      catSql += " AND restaurant_id = ?";
      catParams.push(restId);
    } else {
      catSql += " AND restaurant_id IS NULL";
    }
    catSql += " ORDER BY id DESC LIMIT 1";
    let category = await get(catSql, catParams);
    if (!category && /^\d+$/.test(slug)) {
      category = await get("SELECT * FROM categories WHERE id = ?", [
        Number(slug),
      ]);
    }
    if (!category) return res.status(404).json({ error: "category_not_found" });
    const subcategories = await all(
      "SELECT * FROM subcategories WHERE category_id=? AND enabled=1 ORDER BY sort ASC, id ASC",
      [category.id],
    );
    let sql = "SELECT * FROM category_items WHERE category_id=? AND enabled=1";
    const params = [category.id];
    if (restId) {
      sql += " AND restaurant_id = ?";
      params.push(restId);
    } else {
      sql += " AND restaurant_id IS NULL";
    }
    if (sub != null && Number.isFinite(sub)) {
      if (Number(sub) < 0) sql += " AND subcategory_id IS NULL";
      else {
        sql += " AND subcategory_id=?";
        params.push(Math.round(Number(sub)));
      }
    }
    sql += " ORDER BY sort ASC, id ASC";
    const items = await all(sql, params);
    res.json({
      category: {
        ...category,
        image: normalizeImagePath(category.image || ""),
      },
      subcategories: (subcategories || []).map((r) => ({
        ...r,
        image: normalizeImagePath(r.image || ""),
      })),
      items: (items || []).map((r) => ({
        ...r,
        image: normalizeImagePath(r.image || ""),
        addons: (() => {
          try {
            return JSON.parse(String(r.addons || "[]"));
          } catch {
            return [];
          }
        })(),
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.post("/api/categories/:categoryId/items", async (req, res) => {
  const categoryId = Number(req.params.categoryId);
  const { title, description = "", price = 0, sort = 0 } = req.body || {};
  const image = normalizeImagePath(req.body?.image);
  const subcategoryIdRaw = req.body?.subcategory_id;
  const subcategory_id =
    subcategoryIdRaw === undefined ||
    subcategoryIdRaw === null ||
    String(subcategoryIdRaw).trim() === ""
      ? null
      : Math.round(Number(subcategoryIdRaw));
  const enabled = Number(req.body?.enabled || 0) > 0 ? 1 : 0;
  const allow_half = Number(req.body?.allow_half || 0) > 0 ? 1 : 0;
  const allow_full =
    req.body?.allow_full === undefined
      ? 1
      : Number(req.body?.allow_full || 0) > 0
        ? 1
        : 0;
  const is_best_seller = Number(req.body?.is_best_seller || 0) > 0 ? 1 : 0;
  const addons = normalizeAddons(req.body?.addons);
  if (!title || !image)
    return res.status(400).json({ error: "title and image are required" });
  try {
    const cat = await get(
      "SELECT id, use_subcategories FROM categories WHERE id=?",
      [categoryId],
    );
    if (!cat) return res.status(404).json({ error: "category_not_found" });
    if (Number(cat.use_subcategories || 0) > 0) {
      if (subcategory_id === null || !Number.isFinite(subcategory_id)) {
        return res.status(400).json({ error: "subcategory_required" });
      }
      const sub = await get(
        "SELECT id FROM subcategories WHERE id=? AND category_id=?",
        [subcategory_id, categoryId],
      );
      if (!sub) return res.status(400).json({ error: "invalid_subcategory" });
    }
    const r = await run(
      "INSERT INTO category_items(category_id, subcategory_id, title, description, price, image, sort, enabled, allow_half, allow_full, addons, is_best_seller, restaurant_id) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
      [
        categoryId,
        subcategory_id,
        title,
        description,
        Number(price) || 0,
        image,
        sort,
        enabled,
        allow_half,
        allow_full,
        addons,
        is_best_seller,
        req.body?.restaurant_id || null,
      ],
    );
    const row = await get("SELECT * FROM category_items WHERE id = ?", [r.id]);
    res.json({
      ...row,
      image: normalizeImagePath(row?.image || ""),
      addons: (() => {
        try {
          return JSON.parse(String(row?.addons || "[]"));
        } catch {
          return [];
        }
      })(),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.put("/api/categories/:categoryId/items/:id", async (req, res) => {
  const id = Number(req.params.id);
  const categoryId = Number(req.params.categoryId);
  const { title, description = "", price = 0, sort = 0 } = req.body || {};
  const image = normalizeImagePath(req.body?.image);
  const subcategoryIdRaw = req.body?.subcategory_id;
  const subcategory_id =
    subcategoryIdRaw === undefined ||
    subcategoryIdRaw === null ||
    String(subcategoryIdRaw).trim() === ""
      ? null
      : Math.round(Number(subcategoryIdRaw));
  const enabled = Number(req.body?.enabled || 0) > 0 ? 1 : 0;
  const allow_half = Number(req.body?.allow_half || 0) > 0 ? 1 : 0;
  const allow_full =
    req.body?.allow_full === undefined
      ? 1
      : Number(req.body?.allow_full || 0) > 0
        ? 1
        : 0;
  const is_best_seller = Number(req.body?.is_best_seller || 0) > 0 ? 1 : 0;
  const addons = normalizeAddons(req.body?.addons);
  try {
    const cat = await get(
      "SELECT id, use_subcategories FROM categories WHERE id=?",
      [categoryId],
    );
    if (!cat) return res.status(404).json({ error: "category_not_found" });
    if (Number(cat.use_subcategories || 0) > 0) {
      if (subcategory_id === null || !Number.isFinite(subcategory_id)) {
        return res.status(400).json({ error: "subcategory_required" });
      }
      const sub = await get(
        "SELECT id FROM subcategories WHERE id=? AND category_id=?",
        [subcategory_id, categoryId],
      );
      if (!sub) return res.status(400).json({ error: "invalid_subcategory" });
    }
    await run(
      "UPDATE category_items SET category_id=?, subcategory_id=?, title=?, description=?, price=?, image=?, sort=?, enabled=?, allow_half=?, allow_full=?, addons=?, is_best_seller=? WHERE id=?",
      [
        categoryId,
        subcategory_id,
        title,
        description,
        Number(price) || 0,
        image,
        sort,
        enabled,
        allow_half,
        allow_full,
        addons,
        is_best_seller,
        id,
      ],
    );
    const row = await get("SELECT * FROM category_items WHERE id = ?", [id]);
    res.json({
      ...row,
      image: normalizeImagePath(row?.image || ""),
      addons: (() => {
        try {
          return JSON.parse(String(row?.addons || "[]"));
        } catch {
          return [];
        }
      })(),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.delete("/api/categories/:categoryId/items/:id", async (req, res) => {
  const id = Number(req.params.id);
  try {
    await run("DELETE FROM category_items WHERE id=?", [id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Admin Item Endpoints (no categoryId in path)
app.get("/api/items", async (req, res) => {
  const restId = req.query.restaurant_id || null;
  try {
    let sql = "SELECT * FROM category_items WHERE 1=1";
    let params = [];
    if (restId) {
      sql += " AND restaurant_id = ?";
      params.push(restId);
    }
    sql += " ORDER BY sort ASC, id DESC";
    const items = await all(sql, params);
    res.json(
      (items || []).map((r) => ({
        ...r,
        image: normalizeImagePath(r.image || ""),
      })),
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/items", async (req, res) => {
  const {
    title,
    description = "",
    price = 0,
    image = "",
    subcategory_id,
    category_id,
    restaurant_id,
  } = req.body || {};
  try {
    const r = await run(
      "INSERT INTO category_items(title, description, price, image, subcategory_id, category_id, restaurant_id) VALUES (?,?,?,?,?,?,?)",
      [
        title,
        description,
        parseFloat(price) || 0,
        image,
        subcategory_id || null,
        category_id || null,
        restaurant_id || null,
      ],
    );
    const row = await get("SELECT * FROM category_items WHERE id = ?", [r.id]);
    res.json(row);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/items/:id", async (req, res) => {
  const id = Number(req.params.id);
  const {
    title,
    description = "",
    price = 0,
    image = "",
    subcategory_id,
    category_id,
  } = req.body || {};
  try {
    await run(
      "UPDATE category_items SET title=?, description=?, price=?, image=?, subcategory_id=?, category_id=? WHERE id=?",
      [
        title,
        description,
        parseFloat(price) || 0,
        image,
        subcategory_id || null,
        category_id || null,
        id,
      ],
    );
    const row = await get("SELECT * FROM category_items WHERE id = ?", [id]);
    res.json(row);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/items/:id", async (req, res) => {
  const id = Number(req.params.id);
  try {
    await run("DELETE FROM category_items WHERE id=?", [id]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Single item (public)
app.get("/api/items/:id(\\d+)", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isFinite(id))
    return res.status(400).json({ error: "invalid_id" });
  try {
    const row = await get(
      "SELECT * FROM category_items WHERE id=? AND enabled=1",
      [id],
    );
    if (!row) return res.status(404).json({ error: "not_found" });
    res.json({
      ...row,
      image: normalizeImagePath(row.image || ""),
      addons: (() => {
        try {
          return JSON.parse(String(row.addons || "[]"));
        } catch {
          return [];
        }
      })(),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/items/search", async (req, res) => {
  const q = String(req.query?.q || "").trim();
  if (!q) return res.json([]);
  const limitRaw = Number(req.query?.limit ?? 20);
  const limit =
    Number.isFinite(limitRaw) && limitRaw > 0 ? Math.min(50, limitRaw) : 20;
  try {
    const restId = req.query?.restaurant_id
      ? Number(req.query.restaurant_id)
      : null;
    const params = [];
    let sql = "SELECT * FROM category_items WHERE enabled=1";
    if (restId) {
      sql += " AND restaurant_id = ?";
      params.push(restId);
    } else {
      sql += " AND restaurant_id IS NULL";
    }
    if (/^\d+$/.test(q)) {
      sql += " AND id=?";
      params.push(Number(q));
    } else {
      sql += " AND title LIKE ? COLLATE NOCASE";
      params.push(`%${q}%`);
    }
    sql += " ORDER BY sort ASC, id ASC LIMIT ?";
    params.push(limit);
    const rows = await all(sql, params);
    res.json(
      (rows || []).map((r) => ({
        ...r,
        image: normalizeImagePath(r.image || ""),
        addons: (() => {
          try {
            return JSON.parse(String(r.addons || "[]"));
          } catch {
            return [];
          }
        })(),
      })),
    );
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Orders API
const TABLE_COUNT = 10;

function parseRestaurantIdFromReq(req) {
  const q = req?.query?.restaurant_id ?? req?.query?.restaurantId;
  const h = req?.headers?.["x-restaurant-id"];
  const v = q ?? h ?? null;
  if (v == null || String(v).trim() === "") return null;
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

function orderBelongsToRestaurant(order, restaurantId) {
  if (!order) return false;
  if (restaurantId == null) return true;
  return Number(order.restaurant_id || 0) === Number(restaurantId);
}

function normalizeOrderType(raw) {
  const t = String(raw || "delivery")
    .trim()
    .toLowerCase();
  if (t === "takeaway" || t === "pickup") return "takeaway";
  if (t === "dinein" || t === "dine_in" || t === "dining") return "dinein";
  return "delivery";
}

function fallbackContactAddress(orderType, tableNo) {
  if (orderType === "takeaway") return "Takeaway";
  if (orderType === "dinein") {
    return tableNo != null ? `Table ${tableNo}` : "Dine-in";
  }
  return "";
}

function getOrderItemName(item) {
  return String(item?.name || item?.title || item?.dishName || "Item");
}

function getOrderItemId(item) {
  const raw =
    item?.menuCode ??
    item?.menu_code ??
    item?.dishId ??
    item?.dish_id ??
    item?.itemId ??
    item?.id ??
    null;
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s) return null;
  const m = s.match(/\d+/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

function getOrderItemPrice(item) {
  const raw =
    item?.price ?? item?.unitPrice ?? item?.unit_price ?? item?.amount;
  const n = Number(raw);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

function getOrderItemQuantity(item) {
  const n = Number(item?.quantity ?? item?.qty ?? 1);
  return Number.isFinite(n) ? Math.max(1, Math.round(n)) : 1;
}

async function getActiveDineInByTableNo(tableNo) {
  return await get(
    `SELECT id, status FROM orders
     WHERE order_type='dinein'
       AND table_no=?
       AND status NOT IN ('delivered','cancelled','completed')
     ORDER BY created_at DESC
     LIMIT 1`,
    [tableNo],
  );
}

async function ensureDefaultTablesForRestaurant(restaurantId) {
  const rid = Number(restaurantId);
  if (!Number.isFinite(rid) || rid <= 0) return;
  const restaurant = await get("SELECT id FROM restaurants WHERE id = ?", [
    rid,
  ]);
  if (!restaurant) return;
  const rows = await all(
    "SELECT table_no FROM restaurant_tables WHERE restaurant_id = ?",
    [rid],
  ).catch(() => []);
  const have = new Set(
    (rows || []).map((r) => String(r.table_no ?? "").trim()).filter((x) => x),
  );
  const stmt = db.prepare(
    "INSERT INTO restaurant_tables(restaurant_id, table_no, status, capacity) VALUES (?,?,?,?)",
  );
  await new Promise((resolve, reject) => {
    for (let i = 1; i <= TABLE_COUNT; i += 1) {
      const key = String(i);
      if (have.has(key)) continue;
      stmt.run(rid, key, "available", 4);
    }
    stmt.finalize((err) => (err ? reject(err) : resolve()));
  });
}

app.get("/api/tables", async (req, res) => {
  const restId = req.query.restaurant_id || req.query.restaurantId || null;
  try {
    if (restId) await ensureDefaultTablesForRestaurant(restId);
    let sql = "SELECT * FROM restaurant_tables WHERE 1=1";
    let params = [];
    if (restId) {
      sql += " AND restaurant_id = ?";
      params.push(restId);
    }
    sql += " ORDER BY id ASC";
    const rows = await all(sql, params);

    const now = Date.now();
    const from = now - 4 * 60 * 60 * 1000;
    const to = now + 24 * 60 * 60 * 1000;
    let bSql = `SELECT table_id, restaurant_id, COUNT(*) as cnt, MIN(booking_time) as next_time
                FROM restaurant_bookings
                WHERE status NOT IN ('cancelled','rejected','completed')
                  AND booking_time IS NOT NULL
                  AND booking_time BETWEEN ? AND ?`;
    const bParams = [from, to];
    if (restId) {
      bSql += " AND restaurant_id = ?";
      bParams.push(restId);
    }
    bSql += " GROUP BY restaurant_id, table_id";
    const bookingRows = await all(bSql, bParams).catch(() => []);
    const bookingMap = new Map(
      (bookingRows || []).map((r) => [
        `${String(r.restaurant_id)}:${String(r.table_id)}`,
        { cnt: Number(r.cnt || 0), next: r.next_time || null },
      ]),
    );

    // Supplement with active orders in case they are missing from current_order_id
    const enhanced = await Promise.all(
      rows.map(async (t) => {
        const activeOrder = await get(
          "SELECT id FROM orders WHERE table_no = ? AND status NOT IN ('completed', 'cancelled') AND restaurant_id = ? ORDER BY created_at DESC LIMIT 1",
          [t.table_no, t.restaurant_id],
        );
        if (activeOrder) {
          if (t.status !== "occupied") {
            await run(
              "UPDATE restaurant_tables SET status = 'occupied', current_order_id = ? WHERE id = ?",
              [activeOrder.id, t.id],
            );
            t.status = "occupied";
          }
          t.current_order_id = activeOrder.id;
        }
        const bk = bookingMap.get(`${String(t.restaurant_id)}:${String(t.id)}`);
        t.booking_count = bk ? bk.cnt : 0;
        t.next_booking_time = bk ? bk.next : null;
        if (
          (!t.status || String(t.status) === "available") &&
          Number(t.booking_count || 0) > 0
        ) {
          t.status = "booked";
        }
        return t;
      }),
    );
    res.json(enhanced);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/tables/session/start", async (req, res) => {
  const { tableId, restaurantId, tableNumber } = req.body || {};
  const tid = Number(tableId);
  if (!Number.isFinite(tid) || tid <= 0) {
    return res.status(400).json({ error: "invalid_table" });
  }
  try {
    const requestedTableNo =
      tableNumber != null && Number.isFinite(Number(tableNumber))
        ? Math.round(Number(tableNumber))
        : tid;
    let tbl = null;
    if (restaurantId != null && requestedTableNo > 0) {
      tbl = await get(
        "SELECT * FROM restaurant_tables WHERE restaurant_id = ? AND table_no = ?",
        [restaurantId, String(requestedTableNo)],
      );
    }
    if (!tbl) {
      tbl = await get("SELECT * FROM restaurant_tables WHERE id = ?", [tid]);
    }
    if (!tbl) {
      const rid = Number(restaurantId || 1);
      const tableNo = requestedTableNo;
      if (!Number.isFinite(rid) || rid <= 0 || tableNo <= 0) {
        return res.status(404).json({ error: "table_not_found" });
      }
      const existing = await get(
        "SELECT * FROM restaurant_tables WHERE restaurant_id = ? AND table_no = ?",
        [rid, String(tableNo)],
      );
      if (existing) {
        tbl = existing;
      } else {
        const created = await run(
          "INSERT INTO restaurant_tables(restaurant_id, table_no, status, capacity) VALUES (?,?,?,?)",
          [rid, String(tableNo), "available", 4],
        );
        tbl = await get("SELECT * FROM restaurant_tables WHERE id = ?", [
          created.id,
        ]);
      }
    }
    if (!tbl) return res.status(404).json({ error: "table_not_found" });

    if (
      restaurantId != null &&
      String(restaurantId).trim() !== "" &&
      String(tbl.restaurant_id) !== String(restaurantId)
    ) {
      return res.status(404).json({ error: "table_not_found" });
    }

    await run("UPDATE restaurant_tables SET status = 'occupied' WHERE id = ?", [
      tid,
    ]);

    res.status(201).json({
      success: true,
      session: {
        id: `SES-${Date.now()}`,
        tableId: String(tbl.id || tid),
        tableNumber: Math.round(Number(tbl.table_no) || 0),
        restaurantId: String(tbl.restaurant_id ?? restaurantId ?? ""),
      },
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/tables", async (req, res) => {
  const { name, capacity, restaurant_id } = req.body || {};
  if (!name || !restaurant_id)
    return res.status(400).json({ error: "Missing name or restaurant_id" });
  try {
    // Determine next table_no as string
    const max = await get(
      "SELECT MAX(CAST(table_no AS INTEGER)) as m FROM restaurant_tables WHERE restaurant_id = ?",
      [restaurant_id],
    );
    const nextNo = (max && max.m ? max.m + 1 : 1).toString();
    const result = await run(
      "INSERT INTO restaurant_tables(restaurant_id, table_no, capacity, status) VALUES (?,?,?,?)",
      [restaurant_id, nextNo, capacity || 4, "available"],
    );
    // Let's use the given "name" indirectly or just assume table_no = name if we don't have a name column, wait, we don't have a name column so I'll alter table if it doesn't exist
    try {
      await run("ALTER TABLE restaurant_tables ADD COLUMN name TEXT");
    } catch {}
    if (name)
      await run("UPDATE restaurant_tables SET name = ? WHERE id = ?", [
        name,
        result.id,
      ]);
    res.json({ id: result.id, ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/tables/:id/status", async (req, res) => {
  const id = req.params.id;
  const { status } = req.body;
  try {
    await run("UPDATE restaurant_tables SET status = ? WHERE id = ?", [
      status,
      id,
    ]);
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/tables/release", async (req, res) => {
  const { table_no, restaurant_id } = req.body;
  try {
    await run(
      "UPDATE restaurant_tables SET status = 'available', current_order_id = NULL WHERE table_no = ? AND restaurant_id = ?",
      [table_no, restaurant_id],
    );
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/orders", async (req, res) => {
  const body = req.body || {};
  const now = Date.now();
  const id = String(body.id || `ord_${now}`);
  const contact = body.contact || {};
  const items = Array.isArray(body.items) ? body.items : [];
  const method = String(body.method || "cod");
  const orderType = normalizeOrderType(body.orderType ?? body.order_type);
  const restaurantId =
    body.restaurant_id ?? body.restaurantId ?? body.restaurant?.id ?? null;
  const tableNoRaw = body.tableNo ?? body.table_no ?? body.tableNumber;
  const tableNo =
    tableNoRaw == null || String(tableNoRaw).trim() === ""
      ? null
      : Math.round(Number(tableNoRaw));
  const deliveryFeeRaw = Number(body.deliveryFee || 0);
  const deliveryFee =
    orderType === "delivery" ? Math.max(0, deliveryFeeRaw) : 0;
  const contactLat =
    contact.lat != null && Number.isFinite(Number(contact.lat))
      ? Number(contact.lat)
      : null;
  const contactLng =
    contact.lng != null && Number.isFinite(Number(contact.lng))
      ? Number(contact.lng)
      : null;
  const isPos = String(body.id || "").startsWith("pos_");
  const finalName = contact.name || (isPos ? "Walk-in Customer" : "Guest");
  const finalPhone = contact.phone || (isPos ? "-" : "0771234567");
  const finalAddress =
    String(contact.address || body.deliveryAddress || "").trim() ||
    fallbackContactAddress(orderType, tableNo);

  if (!finalName || !finalPhone || items.length === 0) {
    return res.status(400).json({ error: "invalid_order" });
  }
  if (orderType === "delivery" && !finalAddress) {
    return res.status(400).json({ error: "invalid_order" });
  }
  if (orderType === "dinein") {
    if (tableNo == null || !Number.isFinite(tableNo) || tableNo < 1) {
      return res.status(400).json({ error: "invalid_table" });
    }
  }
  try {
    let finalId = String(body.id || "").trim();
    if (!finalId || finalId.startsWith("pos_") || finalId.length > 5) {
      const countRow = await get("SELECT COUNT(*) AS c FROM orders");
      finalId = String((countRow ? countRow.c : 0) + 1).padStart(3, "0");
    }

    const discountPct = await getDiscountPct();
    const subtotal = (items || []).reduce((s, it) => {
      return s + getOrderItemPrice(it) * getOrderItemQuantity(it);
    }, 0);
    const discount = isPos ? 0 : Math.max(0, (subtotal * discountPct) / 100);
    const total = Math.max(0, subtotal + deliveryFee - discount);

    if (orderType === "dinein" && tableNo != null) {
      const recentCutoff = now - 12 * 60 * 60 * 1000;
      const active =
        (await get(
          "SELECT * FROM orders WHERE table_no=? AND status IN ('pending','accepted','preparing','ready') AND restaurant_id=? AND created_at>=? ORDER BY created_at DESC LIMIT 1",
          [tableNo, restaurantId || null, recentCutoff],
        )) ||
        (await get(
          "SELECT * FROM orders WHERE table_no=? AND status IN ('pending','accepted','preparing','ready') AND created_at>=? ORDER BY created_at DESC LIMIT 1",
          [tableNo, recentCutoff],
        ));
      if (active) {
        // APPEND to existing order instead of failing
        const orderId = active.id;
        for (const it of items) {
          await run(
            "INSERT INTO order_items(order_id, item_id, name, price, quantity, portion, addons, is_new) VALUES (?,?,?,?,?,?,?,?)",
            [
              orderId,
              getOrderItemId(it),
              getOrderItemName(it),
              getOrderItemPrice(it),
              getOrderItemQuantity(it),
              it.portion || null,
              normalizeAddons(it.addons),
              1, // Mark as new for kitchen highlighting
            ],
          );
        }
        // Update order total
        const sums = await all(
          "SELECT price, quantity FROM order_items WHERE order_id=?",
          [orderId],
        );
        const subtotal = (sums || []).reduce(
          (s, r) => s + Number(r.price || 0) * Number(r.quantity || 0),
          0,
        );
        const discountPct = await getDiscountPct();
        const discount = isPos
          ? 0
          : Math.max(0, (subtotal * discountPct) / 100);
        const total = Math.max(0, subtotal - discount);
        await run(
          "UPDATE orders SET subtotal=?, discount=?, total=?, has_new_items=1 WHERE id=?",
          [subtotal, discount, total, orderId],
        );

        const upd = await run(
          "UPDATE restaurant_tables SET status='occupied', current_order_id=? WHERE table_no=? AND restaurant_id=?",
          [orderId, tableNo.toString(), restaurantId || null],
        );
        if (upd?.changes === 0) {
          await run(
            "UPDATE restaurant_tables SET status='occupied', current_order_id=? WHERE table_no=?",
            [orderId, tableNo.toString()],
          );
        }

        const created = await get("SELECT * FROM orders WHERE id=?", [orderId]);
        return res.status(200).json({ ...created, merged: true });
      }
    }

    const orderSource = isPos ? "pos" : "mobile";
    await run(
      `INSERT OR REPLACE INTO orders(
         id, created_at,
         contact_name, contact_phone, contact_address, contact_lat, contact_lng,
         order_type, table_no,
         method, delivery_fee, subtotal, discount, total,
         status, last_status_at, restaurant_id, has_new_items, order_source
       ) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        finalId,
        now,
        finalName,
        finalPhone,
        finalAddress,
        contactLat,
        contactLng,
        orderType,
        orderType === "dinein" ? tableNo : null,
        method,
        deliveryFee,
        subtotal,
        discount,
        total,
        body.status || (isPos ? "accepted" : "pending"),
        now,
        restaurantId || null,
        0,
        orderSource,
      ],
    );

    // If dine-in, mark table as occupied
    if (orderType === "dinein" && tableNo != null) {
      const upd = await run(
        "UPDATE restaurant_tables SET status='occupied', current_order_id=? WHERE table_no=? AND restaurant_id=?",
        [finalId, tableNo.toString(), restaurantId || null],
      );
      if (upd?.changes === 0) {
        await run(
          "UPDATE restaurant_tables SET status='occupied', current_order_id=? WHERE table_no=?",
          [finalId, tableNo.toString()],
        );
      }
    }

    // replace items
    await run("DELETE FROM order_items WHERE order_id=?", [finalId]);
    for (const it of items) {
      await run(
        "INSERT INTO order_items(order_id, item_id, name, price, quantity, portion, addons, is_new) VALUES (?,?,?,?,?,?,?,?)",
        [
          finalId,
          getOrderItemId(it),
          getOrderItemName(it),
          getOrderItemPrice(it),
          getOrderItemQuantity(it),
          it.portion || null,
          normalizeAddons(it.addons),
          0,
        ],
      );
    }
    const created = await get("SELECT * FROM orders WHERE id=?", [finalId]);
    const createdItems = await all(
      "SELECT * FROM order_items WHERE order_id=? ORDER BY id ASC",
      [finalId],
    );
    res.status(201).json({
      ...created,
      ok: true,
      items: (createdItems || []).map((r) => ({
        ...r,
        addons: (() => {
          try {
            return JSON.parse(String(r.addons || "[]"));
          } catch {
            return [];
          }
        })(),
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.get("/api/orders", async (req, res) => {
  try {
    const restId = parseRestaurantIdFromReq(req);
    let sql =
      "SELECT o.*, (SELECT COUNT(1) FROM order_items oi WHERE oi.order_id=o.id) AS item_count FROM orders o";
    let params = [];
    if (restId) {
      sql += " WHERE o.restaurant_id = ?";
      params.push(restId);
    } else {
      sql += " WHERE o.restaurant_id IS NULL";
    }
    sql += " ORDER BY created_at DESC";
    const rows = await all(sql, params);
    const enriched = await Promise.all(
      (rows || []).map(async (order) => {
        const items = await all(
          "SELECT * FROM order_items WHERE order_id=? ORDER BY id ASC",
          [order.id],
        );
        return {
          ...order,
          items: (items || []).map((r) => ({
            ...r,
            addons: (() => {
              try {
                return JSON.parse(String(r.addons || "[]"));
              } catch {
                return [];
              }
            })(),
          })),
        };
      }),
    );
    res.json(enriched);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.get("/api/orders/:id", async (req, res) => {
  const id = String(req.params.id);
  const restId = parseRestaurantIdFromReq(req);
  try {
    const order = await get("SELECT * FROM orders WHERE id=?", [id]);
    if (!order) return res.status(404).json({ error: "not_found" });
    if (!orderBelongsToRestaurant(order, restId))
      return res.status(404).json({ error: "not_found" });
    const items = await all(
      "SELECT * FROM order_items WHERE order_id=? ORDER BY id ASC",
      [id],
    );
    const parsedItems = (items || []).map((r) => ({
      ...r,
      addons: (() => {
        try {
          return JSON.parse(String(r.addons || "[]"));
        } catch {
          return [];
        }
      })(),
    }));
    // Return { order, items } format for admin's viewOrder() compatibility
    // Also spread order fields at top level for mobile's polling compatibility
    res.json({
      ...order,
      items: parsedItems,
      order: { ...order, items: parsedItems },
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/orders/:id/method", async (req, res) => {
  const id = String(req.params.id);
  const restId = parseRestaurantIdFromReq(req);
  const method = String(req.body?.method || "").trim();
  if (method !== "cod" && method !== "card")
    return res.status(400).json({ error: "invalid_method" });
  try {
    const order = await get("SELECT * FROM orders WHERE id=?", [id]);
    if (!order) return res.status(404).json({ error: "not_found" });
    if (!orderBelongsToRestaurant(order, restId))
      return res.status(404).json({ error: "not_found" });
    await run("UPDATE orders SET method=? WHERE id=?", [method, id]);
    const updated = await get("SELECT * FROM orders WHERE id=?", [id]);
    const items = await all(
      "SELECT * FROM order_items WHERE order_id=? ORDER BY id ASC",
      [id],
    );
    res.json({
      ...updated,
      items: (items || []).map((r) => ({
        ...r,
        addons: (() => {
          try {
            return JSON.parse(String(r.addons || "[]"));
          } catch {
            return [];
          }
        })(),
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/orders/:id/discount", async (req, res) => {
  res.status(409).json({ error: "manual_discount_disabled" });
});

app.post("/api/orders/:id/items", async (req, res) => {
  const id = String(req.params.id);
  const restId = parseRestaurantIdFromReq(req);

  try {
    const order = await get("SELECT * FROM orders WHERE id=?", [id]);
    if (!order) return res.status(404).json({ error: "not_found" });
    if (!orderBelongsToRestaurant(order, restId))
      return res.status(404).json({ error: "not_found" });

    const status = String(order.status || "placed");
    const orderType = String(order.order_type || "delivery");
    if (status === "cancelled")
      return res.status(409).json({ error: "order_closed" });
    if (orderType === "delivery" && status === "delivered")
      return res.status(409).json({ error: "order_closed" });

    const allowedEdit =
      orderType === "dinein" ||
      orderType === "takeaway" ||
      (orderType === "delivery" &&
        (status === "accepted" || status === "preparing"));
    if (!allowedEdit)
      return res.status(409).json({ error: "order_type_not_allowed" });

    // Handle Bulk Request from Mobile App CartContext
    if (req.body.items && Array.isArray(req.body.items)) {
      let isNewFlag =
        status === "placed" || status === "accepted" || status === "preparing"
          ? 1
          : 0;

      for (const reqItem of req.body.items) {
        let name = String(reqItem.name || "").trim();
        let price = getOrderItemPrice(reqItem);
        let quantity = Math.max(1, Number(reqItem.quantity) || 1);
        let portion = String(reqItem.portion || "full").trim();
        let addonsJson = normalizeAddons(reqItem.addons || []);

        const existing = await get(
          "SELECT id, quantity, is_new FROM order_items WHERE order_id=? AND name=? AND price=? AND (portion IS ? OR portion=?) AND addons=? ORDER BY id DESC LIMIT 1",
          [id, name, price, portion, portion, addonsJson],
        );

        if (existing && existing.id) {
          // Keep it as new if it was new, or mark as new again if appended
          await run("UPDATE order_items SET quantity=?, is_new=? WHERE id=?", [
            Number(existing.quantity || 0) + quantity,
            isNewFlag,
            existing.id,
          ]);
        } else {
          await run(
            "INSERT INTO order_items(order_id, item_id, name, price, quantity, portion, addons, is_new) VALUES (?,?,?,?,?,?,?,?)",
            [
              id,
              getOrderItemId(reqItem),
              name,
              price,
              quantity,
              portion,
              addonsJson,
              isNewFlag,
            ],
          );
        }
      }

      // Update has_new_items on order if it's new items added
      if (isNewFlag) {
        await run("UPDATE orders SET has_new_items=1 WHERE id=?", [id]);
      }
    } else {
      // Original Single Item Logic (Admin POS)
      const itemId = Number(req.body?.itemId);
      const qtyRaw = Number(req.body?.quantity ?? 1);
      const quantity = Number.isFinite(qtyRaw)
        ? Math.max(1, Math.round(qtyRaw))
        : 1;
      const portionRaw = String(req.body?.portion || "full")
        .trim()
        .toLowerCase();
      const portion =
        portionRaw === "half"
          ? "half"
          : portionRaw === "qtr" || portionRaw === "quarter"
            ? "quarter"
            : "full";
      const addons = Array.isArray(req.body?.addons) ? req.body.addons : [];

      if (!Number.isFinite(itemId) || itemId <= 0)
        return res.status(400).json({ error: "invalid_item" });
      const item = await get("SELECT * FROM category_items WHERE id=?", [
        itemId,
      ]);
      if (!item) return res.status(404).json({ error: "item_not_found" });
      if (Number(item.enabled || 0) <= 0)
        return res.status(409).json({ error: "item_disabled" });

      const baseRaw = Number(item.price || 0);
      const base = Number.isFinite(baseRaw) ? baseRaw : 0;
      const unit =
        portion === "half"
          ? Math.round(base * 0.6)
          : portion === "quarter"
            ? Math.round(base * 0.35)
            : base;

      const cleanAddons = (() => {
        const list = Array.isArray(addons) ? addons : [];
        return list
          .map((a) => ({
            label: String(a?.label || "").trim(),
            price: Number(a?.price || 0),
          }))
          .filter((a) => a.label && Number.isFinite(a.price));
      })();
      const addonsTotal = cleanAddons.reduce((s, a) => s + a.price, 0);
      const price = unit + addonsTotal;
      const name = `${String(item.title || "").trim()} (${portion === "half" ? "HALF" : portion === "quarter" ? "QTR" : "FULL"})`;
      const addonsJson = normalizeAddons(cleanAddons);

      let isNewFlag =
        status === "placed" || status === "accepted" || status === "preparing"
          ? 1
          : 0;

      const existing = await get(
        "SELECT id, quantity FROM order_items WHERE order_id=? AND name=? AND price=? AND (portion IS ? OR portion=?) AND addons=? ORDER BY id DESC LIMIT 1",
        [id, name, price, portion, portion, addonsJson],
      );
      if (existing && existing.id) {
        await run("UPDATE order_items SET quantity=?, is_new=? WHERE id=?", [
          Number(existing.quantity || 0) + quantity,
          isNewFlag,
          existing.id,
        ]);
      } else {
        await run(
          "INSERT INTO order_items(order_id, item_id, name, price, quantity, portion, addons, is_new) VALUES (?,?,?,?,?,?,?,?)",
          [id, itemId, name, price, quantity, portion, addonsJson, isNewFlag],
        );
      }
      if (isNewFlag) {
        await run("UPDATE orders SET has_new_items=1 WHERE id=?", [id]);
      }
    }

    const sums = await all(
      "SELECT price, quantity FROM order_items WHERE order_id=?",
      [id],
    );
    const subtotal = (sums || []).reduce(
      (s, r) => s + Number(r.price || 0) * Number(r.quantity || 0),
      0,
    );
    const deliveryFee =
      orderType === "delivery"
        ? Math.max(0, Number(order.delivery_fee || 0))
        : 0;
    const discountPct = await getDiscountPct();
    const discount = Math.max(0, (subtotal * discountPct) / 100);
    const total = Math.max(0, subtotal + deliveryFee - discount);

    await run("UPDATE orders SET subtotal=?, discount=?, total=? WHERE id=?", [
      subtotal,
      discount,
      total,
      id,
    ]);

    const updated = await get("SELECT * FROM orders WHERE id=?", [id]);
    const items = await all(
      "SELECT * FROM order_items WHERE order_id=? ORDER BY id ASC",
      [id],
    );

    res.json({
      ...updated,
      items: (items || []).map((r) => ({
        ...r,
        addons: (() => {
          try {
            return JSON.parse(String(r.addons || "[]"));
          } catch {
            return [];
          }
        })(),
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/orders/:id/items/:rowId", async (req, res) => {
  const id = String(req.params.id);
  const restId = parseRestaurantIdFromReq(req);
  const rowId = Number(req.params.rowId);
  const qtyRaw = Number(req.body?.quantity);
  const quantity = Number.isFinite(qtyRaw)
    ? Math.max(0, Math.round(qtyRaw))
    : NaN;
  if (!Number.isFinite(rowId) || rowId <= 0)
    return res.status(400).json({ error: "invalid_row" });
  if (!Number.isFinite(quantity))
    return res.status(400).json({ error: "invalid_quantity" });
  try {
    const order = await get("SELECT * FROM orders WHERE id=?", [id]);
    if (!order) return res.status(404).json({ error: "not_found" });
    if (!orderBelongsToRestaurant(order, restId))
      return res.status(404).json({ error: "not_found" });
    const status = String(order.status || "placed");
    const orderType = String(order.order_type || "delivery");
    if (status === "cancelled")
      return res.status(409).json({ error: "order_closed" });
    if (orderType === "delivery" && status === "delivered")
      return res.status(409).json({ error: "order_closed" });
    const allowedEdit =
      orderType === "dinein" ||
      orderType === "takeaway" ||
      (orderType === "delivery" &&
        (status === "accepted" || status === "preparing"));
    if (!allowedEdit)
      return res.status(409).json({ error: "order_type_not_allowed" });

    const row = await get(
      "SELECT * FROM order_items WHERE id=? AND order_id=?",
      [rowId, id],
    );
    if (!row) return res.status(404).json({ error: "item_not_found" });

    if (quantity <= 0) {
      await run("DELETE FROM order_items WHERE id=? AND order_id=?", [
        rowId,
        id,
      ]);
    } else {
      await run("UPDATE order_items SET quantity=? WHERE id=? AND order_id=?", [
        quantity,
        rowId,
        id,
      ]);
    }

    const sums = await all(
      "SELECT price, quantity FROM order_items WHERE order_id=?",
      [id],
    );
    const subtotal = (sums || []).reduce(
      (s, r) => s + Number(r.price || 0) * Number(r.quantity || 0),
      0,
    );
    const deliveryFee =
      orderType === "delivery"
        ? Math.max(0, Number(order.delivery_fee || 0))
        : 0;
    const discountPct = await getDiscountPct();
    const discount = Math.max(0, (subtotal * discountPct) / 100);
    const total = Math.max(0, subtotal + deliveryFee - discount);
    await run("UPDATE orders SET subtotal=?, discount=?, total=? WHERE id=?", [
      subtotal,
      discount,
      total,
      id,
    ]);

    const updated = await get("SELECT * FROM orders WHERE id=?", [id]);
    const items = await all(
      "SELECT * FROM order_items WHERE order_id=? ORDER BY id ASC",
      [id],
    );
    res.json({
      ...updated,
      items: (items || []).map((r) => ({
        ...r,
        addons: (() => {
          try {
            return JSON.parse(String(r.addons || "[]"));
          } catch {
            return [];
          }
        })(),
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/orders/:id/items/:rowId", async (req, res) => {
  const id = String(req.params.id);
  const restId = parseRestaurantIdFromReq(req);
  const rowId = Number(req.params.rowId);
  if (!Number.isFinite(rowId) || rowId <= 0)
    return res.status(400).json({ error: "invalid_row" });
  try {
    const order = await get("SELECT * FROM orders WHERE id=?", [id]);
    if (!order) return res.status(404).json({ error: "not_found" });
    if (!orderBelongsToRestaurant(order, restId))
      return res.status(404).json({ error: "not_found" });
    const status = String(order.status || "placed");
    const orderType = String(order.order_type || "delivery");
    if (status === "cancelled")
      return res.status(409).json({ error: "order_closed" });
    if (orderType === "delivery" && status === "delivered")
      return res.status(409).json({ error: "order_closed" });
    const allowedEdit =
      orderType === "dinein" ||
      orderType === "takeaway" ||
      (orderType === "delivery" &&
        (status === "accepted" || status === "preparing"));
    if (!allowedEdit)
      return res.status(409).json({ error: "order_type_not_allowed" });

    await run("DELETE FROM order_items WHERE id=? AND order_id=?", [rowId, id]);

    const sums = await all(
      "SELECT price, quantity FROM order_items WHERE order_id=?",
      [id],
    );
    const subtotal = (sums || []).reduce(
      (s, r) => s + Number(r.price || 0) * Number(r.quantity || 0),
      0,
    );
    const deliveryFee =
      orderType === "delivery"
        ? Math.max(0, Number(order.delivery_fee || 0))
        : 0;
    const discountPct = await getDiscountPct();
    const discount = Math.max(0, (subtotal * discountPct) / 100);
    const total = Math.max(0, subtotal + deliveryFee - discount);
    await run("UPDATE orders SET subtotal=?, discount=?, total=? WHERE id=?", [
      subtotal,
      discount,
      total,
      id,
    ]);

    const updated = await get("SELECT * FROM orders WHERE id=?", [id]);
    const items = await all(
      "SELECT * FROM order_items WHERE order_id=? ORDER BY id ASC",
      [id],
    );
    res.json({
      ...updated,
      items: (items || []).map((r) => ({
        ...r,
        addons: (() => {
          try {
            return JSON.parse(String(r.addons || "[]"));
          } catch {
            return [];
          }
        })(),
      })),
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});
app.put("/api/orders/:id/status", async (req, res) => {
  const id = String(req.params.id);
  const restId = parseRestaurantIdFromReq(req);
  const status = String(req.body?.status || "").trim();
  const lat = req.body?.lat != null ? Number(req.body.lat) : null;
  const lng = req.body?.lng != null ? Number(req.body.lng) : null;
  const token = req.headers["x-driver-token"];
  let driverId = req.body?.driverId != null ? Number(req.body.driverId) : null;
  try {
    if (token && driverTokens.has(String(token))) {
      driverId = driverTokens.get(String(token)).id;
    }
    const order = await get("SELECT * FROM orders WHERE id=?", [id]);
    if (!order) return res.status(404).json({ error: "not_found" });
    if (!orderBelongsToRestaurant(order, restId))
      return res.status(404).json({ error: "not_found" });
    const now = Date.now();
    if (String(order.order_type || "delivery") === "delivery") {
      await run(
        "UPDATE orders SET status=?, last_status_at=?, driver_id=COALESCE(?, driver_id), driver_lat=COALESCE(?, driver_lat), driver_lng=COALESCE(?, driver_lng) WHERE id=?",
        [status || order.status, now, driverId, lat, lng, id],
      );
    } else {
      await run("UPDATE orders SET status=?, last_status_at=? WHERE id=?", [
        status || order.status,
        now,
        id,
      ]);
    }

    // Auto-release dining table if completed
    // (Logic handled dynamically by `status NOT IN ('delivered','cancelled','completed')`)
    const finalStatus = (status || order.status || "").toLowerCase();
    // Removed literal UPDATE tables because tables availability is calculated on-the-fly

    const updated = await get("SELECT * FROM orders WHERE id=?", [id]);
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Super Admin APIs
app.get("/api/super/stats", async (req, res) => {
  const tf = req.query.timeframe || "day";
  try {
    const totalUsers = await get("SELECT COUNT(*) AS c FROM users");
    const activeRest = await get(
      "SELECT COUNT(*) AS c FROM restaurants WHERE status='active'",
    );

    let timeClause = "TRUE";
    if (tf === "day") timeClause = "created_at >= " + (Date.now() - 86400000);
    else if (tf === "week")
      timeClause = "created_at >= " + (Date.now() - 7 * 86400000);
    else if (tf === "month")
      timeClause = "created_at >= " + (Date.now() - 30 * 86400000);

    const orders = await get(
      `SELECT COUNT(*) AS c, SUM(total) AS rev FROM orders WHERE ${timeClause}`,
    );
    const cancelled = await get(
      `SELECT COUNT(*) AS c FROM orders WHERE status='cancelled' AND ${timeClause}`,
    );

    res.json({
      totalUsers: totalUsers?.c || 0,
      activeRestaurants: activeRest?.c || 0,
      totalOrders: orders?.c || 0,
      totalRevenue: orders?.rev || 0,
      totalCommission: (orders?.rev || 0) * 0.05, // 5% default
      cancelledOrders: cancelled?.c || 0,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/super/analytics/partners", async (req, res) => {
  const tf = req.query.timeframe || "month";
  try {
    let timeClause = "TRUE";
    if (tf === "day") timeClause = "created_at >= " + (Date.now() - 86400000);
    else if (tf === "week")
      timeClause = "created_at >= " + (Date.now() - 7 * 86400000);
    else if (tf === "month")
      timeClause = "created_at >= " + (Date.now() - 30 * 86400000);

    const rests = await all(
      "SELECT id, name, commission_rate FROM restaurants",
    );
    const result = [];

    for (const r of rests) {
      const stats = await get(
        `SELECT 
        COUNT(CASE WHEN status NOT IN ('cancelled') THEN 1 END) as success,
        COUNT(CASE WHEN status='cancelled' THEN 1 END) as cancelled,
        SUM(CASE WHEN status NOT IN ('cancelled') THEN total ELSE 0 END) as sales
        FROM orders WHERE restaurant_id=? AND ${timeClause}`,
        [r.id],
      );

      const paid = await get(
        "SELECT SUM(amount) as s FROM restaurant_payments WHERE restaurant_id=?",
        [r.id],
      );

      const commRate = r.commission_rate || 5;
      const profit = (stats.sales || 0) * (commRate / 100);
      const paidAmt = paid.s || 0;

      result.push({
        id: r.id,
        name: r.name,
        success_orders: stats.success || 0,
        cancelled_orders: stats.cancelled || 0,
        net_orders: stats.success || 0,
        sales_amount: stats.sales || 0,
        commission_rate: commRate,
        your_profit: profit,
        paid_amount: paidAmt,
        due_amount: Math.max(0, profit - paidAmt),
      });
    }
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/super/payments", async (req, res) => {
  const { restaurant_id, amount, month, year, notes } = req.body;
  try {
    await run(
      "INSERT INTO restaurant_payments(restaurant_id, amount, month, year, notes, created_at) VALUES (?,?,?,?,?,?)",
      [restaurant_id, amount, month, year, notes, Date.now()],
    );
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/super/reports/commissions", async (req, res) => {
  const tf = req.query.timeframe || "month";
  try {
    let timeClause = "TRUE";
    if (tf === "day") timeClause = "created_at >= " + (Date.now() - 86400000);
    else if (tf === "week")
      timeClause = "created_at >= " + (Date.now() - 7 * 86400000);
    else if (tf === "month")
      timeClause = "created_at >= " + (Date.now() - 30 * 86400000);

    const data = await all(`
            SELECT r.id, r.name, r.logo,
            COUNT(o.id) as total_orders,
            SUM(o.total) as total_sales,
            SUM(o.total * COALESCE(r.commission_rate, 5) / 100) as commission
            FROM restaurants r
            LEFT JOIN orders o ON o.restaurant_id = r.id AND o.status NOT IN ('cancelled') AND ${timeClause.replace("created_at", "o.created_at")}
            GROUP BY r.id
        `);
    res.json(data);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

async function fetchFirstOk(urls) {
  let lastErr = null;
  for (const url of urls) {
    try {
      if (typeof fetch !== "function") {
        throw new Error("fetch_not_available");
      }
      const r = await fetch(url, { cache: "no-store" });
      if (!r.ok) throw new Error(`${r.status} ${r.statusText}`);
      return await r.text();
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error("all_failed");
}

const vendorCache = {
  react: null,
  reactDom: null,
};

function readFirstExisting(paths) {
  for (const p of paths) {
    try {
      if (!fs.existsSync(p)) continue;
      const txt = fs.readFileSync(p, "utf8");
      if (txt) return txt;
    } catch {}
  }
  return null;
}

app.get("/admin/vendor/react.js", async (req, res) => {
  try {
    if (!vendorCache.react) {
      vendorCache.react =
        readFirstExisting([
          path.join(
            __dirname,
            "..",
            "node_modules",
            "react",
            "umd",
            "react.production.min.js",
          ),
          path.join(
            __dirname,
            "..",
            "node_modules",
            "react",
            "umd",
            "react.development.js",
          ),
        ]) ||
        (await fetchFirstOk([
          "https://cdn.jsdelivr.net/npm/react@18.3.1/umd/react.production.min.js",
          "https://unpkg.com/react@18/umd/react.production.min.js",
          "https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.production.min.js",
        ]));
    }
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    res.send(vendorCache.react);
  } catch (e) {
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    res
      .status(500)
      .send(
        `(function(){window.__adminFallback&&window.__adminFallback('React bundle download failed. Check internet / firewall, then reload.');})();`,
      );
  }
});

app.get("/admin/vendor/react-dom.js", async (req, res) => {
  try {
    if (!vendorCache.reactDom) {
      vendorCache.reactDom =
        readFirstExisting([
          path.join(
            __dirname,
            "..",
            "node_modules",
            "react-dom",
            "umd",
            "react-dom.production.min.js",
          ),
          path.join(
            __dirname,
            "..",
            "node_modules",
            "react-dom",
            "umd",
            "react-dom.development.js",
          ),
        ]) ||
        (await fetchFirstOk([
          "https://cdn.jsdelivr.net/npm/react-dom@18.3.1/umd/react-dom.production.min.js",
          "https://unpkg.com/react-dom@18/umd/react-dom.production.min.js",
          "https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.production.min.js",
        ]));
    }
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    res.send(vendorCache.reactDom);
  } catch (e) {
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    res
      .status(500)
      .send(
        `(function(){window.__adminFallback&&window.__adminFallback('ReactDOM bundle download failed. Check internet / firewall, then reload.');})();`,
      );
  }
});

// ════════════════════════════════════════════════════════════════
// PANEL LOGIN — role-based auth for 3 admin panels
// ════════════════════════════════════════════════════════════════
const PANEL_USERS = [
  {
    username: "restaurant",
    password: "rest123",
    role: "restaurant",
    name: "Restaurant Admin",
    restaurant_id: 1,
  },
  {
    username: "admin",
    password: "admin123",
    role: "restaurant",
    name: "Main Admin",
    restaurant_id: 1,
  },
  {
    username: "office",
    password: "office123",
    role: "office",
    name: "Office Admin",
    restaurant_id: 1,
  },
  {
    username: "kitchen",
    password: "kitchen123",
    role: "kitchen",
    name: "Kitchen Staff",
    restaurant_id: 1,
  },
];

app.post("/api/panel-login", (req, res) => {
  const { username, password } = req.body || {};
  const user = PANEL_USERS.find(
    (u) => u.username === username && u.password === password,
  );
  if (!user) {
    return res.status(401).json({ error: "Invalid username or password" });
  }
  const token = Buffer.from(user.role + ":" + Date.now()).toString("base64");
  res.json({
    token,
    role: user.role,
    name: user.name,
    restaurant_id: user.restaurant_id,
  });
});

// ════════════════════════════════════════════════════════════════
// PANEL ENTRY POINT REDIRECTS  (must be BEFORE static middleware)
// ════════════════════════════════════════════════════════════════
app.get("/", (req, res) => res.redirect("/admin/"));
app.get(["/admin", "/admin/"], (req, res) =>
  res.redirect("/admin/restaurant-login.html"),
);
app.get(["/office", "/office/"], (req, res) =>
  res.redirect("/office/index.html"),
);
app.get(["/kitchen", "/kitchen/"], (req, res) =>
  res.redirect("/kitchen/login.html"),
);

// Admin static with no-cache headers to ensure UI updates reflect immediately
app.use(
  "/admin",
  (req, res, next) => {
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate",
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("Surrogate-Control", "no-store");
    next();
  },
  express.static(path.join(__dirname, "public"), {
    etag: false,
    maxAge: 0,
  }),
);

// Shared CSS serving
app.use("/css", express.static(path.join(__dirname, "public", "css")));

// Office Admin panel static serving
const officeDir = path.join(__dirname, "public", "office");
if (!fs.existsSync(officeDir)) fs.mkdirSync(officeDir, { recursive: true });
app.use(
  "/office",
  (req, res, next) => {
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate",
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    next();
  },
  express.static(officeDir, { etag: false, maxAge: 0 }),
);

// Kitchen Display panel static serving
const kitchenDir = path.join(__dirname, "public", "kitchen-display");
if (!fs.existsSync(kitchenDir)) fs.mkdirSync(kitchenDir, { recursive: true });
app.use(
  "/kitchen",
  (req, res, next) => {
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate",
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    next();
  },
  express.static(kitchenDir, { etag: false, maxAge: 0 }),
);

// Super Admin dashboard static serving
app.use(
  "/super",
  (req, res, next) => {
    res.setHeader(
      "Cache-Control",
      "no-store, no-cache, must-revalidate, proxy-revalidate",
    );
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
    res.setHeader("Surrogate-Control", "no-store");
    next();
  },
  express.static(path.join(__dirname, "..", "super-admin-dashboard"), {
    etag: false,
    maxAge: 0,
  }),
);

// ════════════════════════════════════════════════════════════════
// Load extension routes (home, SSE, admin dashboard, analytics …)
// ════════════════════════════════════════════════════════════════
try {
  require("./extensions")(app, db);
} catch (extErr) {
  console.error("⚠️  Failed to load extensions:", extErr.message);
}

// ════════════════════════════════════════════════════════════════
// NOTEPAD MENU IMPORT
// Format:
//   1. Kottu
//   1.1. Cheese Kottu - 1200rs
//   2. Rice
//   2.1. Rice and Curry
//   2.1.1. Omelette - 250rs
// Level 1 = category. Level 2 with children = subcategory; without children = item.
// Level 3+ = item under the nearest level-2 subcategory.
// ════════════════════════════════════════════════════════════════
const NOTEPAD_MENU_PATH = path.join(__dirname, "..", "assets", "menu.txt");
const NOTEPAD_MENU_IMAGES_DIR = path.join(
  __dirname,
  "..",
  "assets",
  "menusimages",
);

function slugFromLabel(label, fallback = "menu") {
  const s = String(label || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || fallback;
}

function parseMenuItemLineText(rawText) {
  let text = String(rawText || "").trim();
  let price = 0;

  const priceMatch = text.match(
    /(?:-|:)?\s*([0-9][0-9,]*(?:[.][0-9]{1,2})?)\s*(rs\.?|lkr)?\s*$/i,
  );
  if (priceMatch) {
    price = Number(String(priceMatch[1]).replace(/,/g, ""));
    text = text
      .slice(0, priceMatch.index)
      .replace(/[-:]\s*$/, "")
      .trim();
  }

  return { title: text, price: Number.isFinite(price) ? price : 0 };
}

function imagePathForMenuNumber(sourceNumber) {
  const clean = String(sourceNumber || "").trim();
  if (!clean || !/^\d+(?:\.\d+)*$/.test(clean)) return "";
  const exts = [".png", ".jpg", ".jpeg", ".webp"];
  for (const ext of exts) {
    const filename = `${clean}${ext}`;
    const diskPath = path.join(NOTEPAD_MENU_IMAGES_DIR, filename);
    if (fs.existsSync(diskPath)) return `/assets/menusimages/${filename}`;
  }
  return `/assets/menusimages/${clean}.png`;
}

function menuIdFromSourceNumber(sourceNumber) {
  const clean = String(sourceNumber || "").trim();
  if (!clean || !/^\d+(?:\.\d+)*$/.test(clean)) return null;
  const parts = clean
    .split(".")
    .map((x) => Number(x))
    .filter((n) => Number.isFinite(n) && n >= 0);
  if (!parts.length) return null;
  let id = 0;
  for (const p of parts.slice(0, 6)) {
    id = id * 100 + Math.round(p);
    if (!Number.isFinite(id) || id <= 0) return null;
  }
  if (id > 2000000000) return null;
  return id;
}

function parsePriceValue(raw) {
  const s = String(raw || "").trim();
  if (!s) return null;
  const m = s.match(/([0-9][0-9,]*(?:[.][0-9]{1,2})?)/);
  if (!m) return null;
  const n = Number(String(m[1]).replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

function parseBoolValue(raw) {
  const s = String(raw || "")
    .trim()
    .toLowerCase();
  if (!s) return true;
  if (["1", "true", "yes", "y", "on"].includes(s)) return true;
  if (["0", "false", "no", "n", "off"].includes(s)) return false;
  return true;
}

function parseNotepadMenu(source) {
  const nodes = [];
  const nodeRegex = /^(\d+(?:\.\d+)*)\.\s*(.+)$/;

  let current = null;
  let addonsMode = false;

  const lines = String(source || "").split(/\r?\n/);
  for (const rawLine of lines) {
    const line = String(rawLine || "").trim();
    if (!line) {
      if (addonsMode) addonsMode = false;
      continue;
    }
    if (line.startsWith("#")) continue;

    if (current && addonsMode) {
      const am = line.match(/^\d+\.\s*(.+)$/);
      const bm = line.match(/^[*-]\s*(.+)$/);
      const addonText = (am?.[1] || bm?.[1] || "").trim();
      if (addonText && /-/.test(addonText)) {
        const parsed = parseMenuItemLineText(addonText);
        if (parsed.title) {
          current.addons.push({
            label: parsed.title,
            price: Number(parsed.price || 0),
            enabled: true,
          });
        }
        continue;
      }
    }

    const m = line.match(nodeRegex);
    if (m) {
      addonsMode = false;
      const number = m[1];
      const parts = number.split(".").map((x) => Number(x));
      const parsed = parseMenuItemLineText(m[2]);
      if (!parsed.title) {
        current = null;
        continue;
      }
      const node = {
        number,
        parts,
        level: parts.length,
        title: parsed.title,
        price: parsed.price,
        shortDescription: "",
        description: "",
        sizes: {},
        image: "",
        isSpicy: null,
        isVeg: null,
        isPopular: null,
        prepTimeMins: null,
        addons: [],
      };
      nodes.push(node);
      current = node;
      continue;
    }

    if (!current) continue;

    if (/^select\s+extra\s+addons$/i.test(line)) {
      addonsMode = true;
      continue;
    }

    addonsMode = false;
    const kv = line.match(/^([a-zA-Z][a-zA-Z\s]*)\s*-\s*(.*)$/);
    if (kv) {
      const key = String(kv[1] || "")
        .trim()
        .toLowerCase()
        .replace(/\s+/g, " ");
      const value = String(kv[2] || "").trim();

      if (key === "short description" || key === "shortdescription") {
        current.shortDescription = value;
        continue;
      }
      if (key === "description") {
        current.description = value;
        continue;
      }
      if (key === "image") {
        current.image = value;
        continue;
      }
      if (key === "spicy") {
        current.isSpicy = parseBoolValue(value);
        continue;
      }
      if (key === "veg") {
        current.isVeg = parseBoolValue(value);
        continue;
      }
      if (key === "popular") {
        current.isPopular = parseBoolValue(value);
        continue;
      }
      if (key === "preparation time" || key === "preparation time mins") {
        const n = parsePriceValue(value);
        if (n != null) current.prepTimeMins = Math.round(n);
        continue;
      }
      if (["half", "full", "medium", "large"].includes(key)) {
        const n = parsePriceValue(value);
        if (n != null) current.sizes[key] = n;
        continue;
      }
    }

    if (!current.description) {
      current.description = line;
    } else {
      current.description = `${current.description} ${line}`.trim();
    }
  }

  const hasChildren = new Set();
  for (const node of nodes) {
    if (node.level <= 1) continue;
    for (let i = 1; i < node.parts.length; i += 1) {
      hasChildren.add(node.parts.slice(0, i).join("."));
    }
  }

  const categories = [];
  const byNumber = new Map(nodes.map((n) => [n.number, n]));
  const categoryMap = new Map();
  const subcategoryMap = new Map();

  for (const node of nodes) {
    if (node.level === 1) {
      const cat = {
        sourceNumber: node.number,
        name: node.title,
        description: node.description || "",
        items: [],
        subcategories: [],
      };
      categories.push(cat);
      categoryMap.set(node.number, cat);
      continue;
    }

    const catKey = String(node.parts[0]);
    const category = categoryMap.get(catKey);
    if (!category) continue;

    if (node.level === 2 && hasChildren.has(node.number)) {
      const sub = {
        sourceNumber: node.number,
        name: node.title,
        description: node.description || "",
        items: [],
      };
      category.subcategories.push(sub);
      subcategoryMap.set(node.number, sub);
      continue;
    }

    const sizes = node.sizes || {};
    const full =
      sizes.full != null ? Number(sizes.full) : Number(node.price || 0);
    const half = sizes.half != null ? Number(sizes.half) : null;
    const medium = sizes.medium != null ? Number(sizes.medium) : null;
    const large = sizes.large != null ? Number(sizes.large) : null;

    const itemPayload = {
      sourceNumber: node.number,
      name: node.title,
      price: Number.isFinite(full) ? full : 0,
      shortDescription: node.shortDescription || "",
      description: node.description || "",
      sizes: {
        ...(half != null ? { half } : {}),
        ...(Number.isFinite(full) && full > 0 ? { full } : {}),
        ...(medium != null ? { medium } : {}),
        ...(large != null ? { large } : {}),
      },
      image: node.image || "",
      isSpicy: node.isSpicy === true,
      isVeg: node.isVeg === true,
      isPopular: node.isPopular === true,
      prepTimeMins:
        node.prepTimeMins != null && Number.isFinite(Number(node.prepTimeMins))
          ? Math.round(Number(node.prepTimeMins))
          : null,
      addons: Array.isArray(node.addons) ? node.addons : [],
    };

    if (node.level === 2) {
      category.items.push(itemPayload);
      continue;
    }

    const subKey = node.parts.slice(0, 2).join(".");
    let subcategory = subcategoryMap.get(subKey);
    if (!subcategory) {
      const subNode = byNumber.get(subKey);
      subcategory = {
        sourceNumber: subKey,
        name: subNode?.title || `Sub ${subKey}`,
        items: [],
      };
      category.subcategories.push(subcategory);
      subcategoryMap.set(subKey, subcategory);
    }
    subcategory.items.push(itemPayload);
  }

  return categories.filter(
    (cat) => cat.items.length || cat.subcategories.length,
  );
}

async function syncNotepadMenuToDb(restaurantId = 1) {
  const rid = Number(restaurantId) || 1;
  if (!fs.existsSync(NOTEPAD_MENU_PATH)) {
    return { ok: false, skipped: true, error: "assets/menu.txt not found" };
  }

  const source = fs.readFileSync(NOTEPAD_MENU_PATH, "utf8");
  const categories = parseNotepadMenu(source);
  if (!categories.length) {
    return { ok: false, skipped: true, error: "No menu lines parsed" };
  }

  await run("DELETE FROM category_items WHERE restaurant_id=?", [rid]);
  await run("DELETE FROM subcategories WHERE restaurant_id=?", [rid]);
  await run("DELETE FROM categories WHERE restaurant_id=?", [rid]);

  let categoryCount = 0;
  let subcategoryCount = 0;
  let itemCount = 0;

  for (let cIndex = 0; cIndex < categories.length; cIndex += 1) {
    const category = categories[cIndex];
    const slugBase = slugFromLabel(category.name, `category-${cIndex + 1}`);
    const slug = `${slugBase}-${rid}`;
    const useSubcategories = category.subcategories.length > 0 ? 1 : 0;
    const catRow = await run(
      "INSERT INTO categories(label, slug, image, sort, use_subcategories, restaurant_id) VALUES (?,?,?,?,?,?)",
      [category.name, slug, "", cIndex, useSubcategories, rid],
    );
    const categoryId = catRow.id;
    categoryCount += 1;

    for (let i = 0; i < category.items.length; i += 1) {
      const item = category.items[i];
      const sizes =
        item?.sizes && typeof item.sizes === "object" ? item.sizes : {};
      const fullPrice =
        sizes.full != null && Number.isFinite(Number(sizes.full))
          ? Number(sizes.full)
          : Number(item?.price || 0);
      const halfPrice =
        sizes.half != null && Number.isFinite(Number(sizes.half))
          ? Number(sizes.half)
          : null;
      const mediumPrice =
        sizes.medium != null && Number.isFinite(Number(sizes.medium))
          ? Number(sizes.medium)
          : null;
      const largePrice =
        sizes.large != null && Number.isFinite(Number(sizes.large))
          ? Number(sizes.large)
          : null;
      const allowHalf = halfPrice != null && halfPrice > 0 ? 1 : 0;
      const allowFull = fullPrice != null && fullPrice > 0 ? 1 : 0;
      const shortDesc = String(item?.shortDescription || "").trim();
      const desc = String(item?.description || "").trim();
      const prepTime =
        item?.prepTimeMins != null && Number.isFinite(Number(item.prepTimeMins))
          ? Math.max(1, Math.round(Number(item.prepTimeMins)))
          : 15;
      const isPopular = item?.isPopular ? 1 : 0;
      const isSpicy = item?.isSpicy ? 1 : 0;
      const isVeg = item?.isVeg ? 1 : 0;
      const addonsJson = normalizeAddons(item?.addons || []);
      const imgRaw = String(item?.image || "").trim();
      const img = normalizeImagePath(
        imgRaw || imagePathForMenuNumber(item.sourceNumber),
      );
      const forcedId = menuIdFromSourceNumber(item.sourceNumber);
      await run(
        "INSERT OR REPLACE INTO category_items(id, category_id, restaurant_id, subcategory_id, title, short_description, description, price, half_price, medium_price, large_price, image, sort, enabled, allow_half, allow_full, addons, is_best_seller, is_popular, is_spicy, is_veg, prep_time_mins) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        [
          forcedId,
          categoryId,
          rid,
          null,
          item.name,
          shortDesc,
          desc,
          fullPrice,
          halfPrice,
          mediumPrice,
          largePrice,
          img,
          i,
          1,
          allowHalf,
          allowFull,
          addonsJson,
          isPopular,
          isPopular,
          isSpicy,
          isVeg,
          prepTime,
        ],
      );
      itemCount += 1;
    }

    for (let sIndex = 0; sIndex < category.subcategories.length; sIndex += 1) {
      const subcategory = category.subcategories[sIndex];
      const subRow = await run(
        "INSERT INTO subcategories(category_id, label, image, sort, enabled, restaurant_id) VALUES (?,?,?,?,?,?)",
        [categoryId, subcategory.name, "", sIndex, 1, rid],
      );
      const subcategoryId = subRow.id;
      subcategoryCount += 1;

      for (let i = 0; i < subcategory.items.length; i += 1) {
        const item = subcategory.items[i];
        const sizes =
          item?.sizes && typeof item.sizes === "object" ? item.sizes : {};
        const fullPrice =
          sizes.full != null && Number.isFinite(Number(sizes.full))
            ? Number(sizes.full)
            : Number(item?.price || 0);
        const halfPrice =
          sizes.half != null && Number.isFinite(Number(sizes.half))
            ? Number(sizes.half)
            : null;
        const mediumPrice =
          sizes.medium != null && Number.isFinite(Number(sizes.medium))
            ? Number(sizes.medium)
            : null;
        const largePrice =
          sizes.large != null && Number.isFinite(Number(sizes.large))
            ? Number(sizes.large)
            : null;
        const allowHalf = halfPrice != null && halfPrice > 0 ? 1 : 0;
        const allowFull = fullPrice != null && fullPrice > 0 ? 1 : 0;
        const shortDesc = String(item?.shortDescription || "").trim();
        const desc = String(item?.description || "").trim();
        const prepTime =
          item?.prepTimeMins != null &&
          Number.isFinite(Number(item.prepTimeMins))
            ? Math.max(1, Math.round(Number(item.prepTimeMins)))
            : 15;
        const isPopular = item?.isPopular ? 1 : 0;
        const isSpicy = item?.isSpicy ? 1 : 0;
        const isVeg = item?.isVeg ? 1 : 0;
        const addonsJson = normalizeAddons(item?.addons || []);
        const imgRaw = String(item?.image || "").trim();
        const img = normalizeImagePath(
          imgRaw || imagePathForMenuNumber(item.sourceNumber),
        );
        const forcedId = menuIdFromSourceNumber(item.sourceNumber);
        await run(
          "INSERT OR REPLACE INTO category_items(id, category_id, restaurant_id, subcategory_id, title, short_description, description, price, half_price, medium_price, large_price, image, sort, enabled, allow_half, allow_full, addons, is_best_seller, is_popular, is_spicy, is_veg, prep_time_mins) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
          [
            forcedId,
            categoryId,
            rid,
            subcategoryId,
            item.name,
            shortDesc,
            desc,
            fullPrice,
            halfPrice,
            mediumPrice,
            largePrice,
            img,
            i,
            1,
            allowHalf,
            allowFull,
            addonsJson,
            isPopular,
            isPopular,
            isSpicy,
            isVeg,
            prepTime,
          ],
        );
        itemCount += 1;
      }
    }
  }

  return {
    ok: true,
    restaurant_id: rid,
    categories: categoryCount,
    subcategories: subcategoryCount,
    items: itemCount,
  };
}

app.all("/api/admin/menu/import-notepad", async (req, res) => {
  try {
    const restaurantId =
      req.body?.restaurant_id ||
      req.query?.restaurant_id ||
      req.headers["x-restaurant-id"] ||
      1;
    const result = await syncNotepadMenuToDb(restaurantId);
    res.json(result);
  } catch (e) {
    res.status(500).json({ ok: false, error: e.message });
  }
});

let notepadImportTimer = null;
function scheduleNotepadImport() {
  if (notepadImportTimer) clearTimeout(notepadImportTimer);
  notepadImportTimer = setTimeout(async () => {
    try {
      const result = await syncNotepadMenuToDb(1);
      if (result.ok) {
        console.log(
          `Menu notepad synced: ${result.categories} categories, ${result.subcategories} subcategories, ${result.items} items`,
        );
      }
    } catch (e) {
      console.error("Menu notepad sync failed:", e.message);
    }
  }, 500);
}

try {
  if (fs.existsSync(NOTEPAD_MENU_PATH)) {
    scheduleNotepadImport();
    fs.watchFile(NOTEPAD_MENU_PATH, { interval: 1500 }, scheduleNotepadImport);
  }
} catch (e) {
  console.error("Menu notepad watcher failed:", e.message);
}

const PORT = process.env.PORT || 4000;
const HOST = process.env.HOST || "0.0.0.0";
function startServer(port, triesLeft = 10) {
  const server = app.listen(port, HOST, () => {
    const localBase = `http://localhost:${port}`;
    const boundBase =
      HOST === "0.0.0.0" ? `http://0.0.0.0:${port}` : `http://${HOST}:${port}`;
    console.log(`Isuru Eats admin/API running on ${localBase}`);
    console.log(`Bound host: ${boundBase}`);
    console.log(`Open admin: ${localBase}/admin/`);
  });
  server.on("error", (err) => {
    if (err && err.code === "EADDRINUSE" && triesLeft > 0) {
      const nextPort = port + 1;
      console.log(`Port ${port} is already in use. Trying ${nextPort}...`);
      startServer(nextPort, triesLeft - 1);
      return;
    }
    throw err;
  });
}

const initialPort = Number.parseInt(String(PORT), 10) || 4000;
startServer(initialPort);
