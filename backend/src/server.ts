import cors from "cors";
import "dotenv/config";
import express from "express";
import rateLimit from "express-rate-limit";
import helmet from "helmet";
import { createServer } from "http";
import morgan from "morgan";
import { Server } from "socket.io";

import fs from "fs";
import path from "path";
import prisma from "./config/database";
import { initFirebase } from "./config/firebase";
import { setupSocket } from "./config/socket";

// Routes
import customerAuthRoutes from "./routes/auth/customer";
import restaurantAuthRoutes from "./routes/auth/restaurant";
import superAdminAuthRoutes from "./routes/auth/superAdmin";

const app = express();
const httpServer = createServer(app);

// Socket.IO
const io = new Server(httpServer, {
  cors: {
    origin: process.env.CORS_ORIGINS?.split(",") || "*",
    methods: ["GET", "POST"],
    credentials: true,
  },
});

// ── Middleware ────────────────────────────────────
app.use(helmet());
app.use(morgan("combined"));
app.use(
  cors({
    origin: process.env.CORS_ORIGINS?.split(",") || "*",
    credentials: true,
  }),
);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use("/uploads", express.static(path.join(__dirname, "../uploads")));
(() => {
  const candidates = [
    path.resolve(process.cwd(), "assets"),
    path.resolve(process.cwd(), "..", "assets"),
  ];
  const assetsDir = candidates.find((p) => fs.existsSync(p));
  if (assetsDir) {
    app.use(
      "/assets",
      express.static(assetsDir, {
        etag: false,
        maxAge: 0,
      }),
    );
  }
})();

// Rate limiting
const isProd =
  String(process.env.NODE_ENV || "").toLowerCase() === "production";
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: isProd ? 100 : 10000,
  message: { error: "Too many requests, please try again later" },
  skip: (req) => {
    if (!isProd) return true;
    if (req.method === "OPTIONS") return true;
    if (req.method !== "GET") return false;
    if (/^\/restaurants\/[^/]+\/menu$/.test(req.path)) return true;
    if (/^\/restaurants\/slug\/[^/]+$/.test(req.path)) return true;
    return false;
  },
});
app.use("/api/", limiter);

// ── Socket Setup ──────────────────────────────────
setupSocket(io);
app.set("io", io);

// ── Firebase Init ─────────────────────────────────
initFirebase();

// ── Routes ────────────────────────────────────────
app.use("/api/auth", customerAuthRoutes);
app.use("/api/admin/auth", restaurantAuthRoutes);
app.use("/api/super/auth", superAdminAuthRoutes);

// Protected routes loading dynamically
const superRoutes =
  require("./routes/super").default || require("./routes/super");
const adminRoutes =
  require("./routes/admin").default || require("./routes/admin");
const mobileRoutes =
  require("./routes/mobile").default || require("./routes/mobile");

app.use("/api/super", superRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api", mobileRoutes);

// Health check (includes DB — if this fails, start PostgreSQL / fix DATABASE_URL)
app.get("/health", async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
      service: "IsuruEats API",
    });
  } catch (e: any) {
    res.json({
      status: "error",
      database: "disconnected",
      hint: "Start MySQL (e.g. docker compose up -d db) and set DATABASE_URL in backend/.env",
      message: e?.message || "Database unreachable",
      timestamp: new Date().toISOString(),
      service: "IsuruEats API",
    });
  }
});

app.get("/qr/table/:restaurantId/:tableNumber", (req, res) => {
  const restaurantId = String(req.params.restaurantId || "").trim();
  const tableNumber = String(req.params.tableNumber || "").trim();
  const appDeepLink = `isurueats://table/${encodeURIComponent(tableNumber)}?restaurantId=${encodeURIComponent(restaurantId)}`;
  const packageId = String(process.env.ANDROID_APP_PACKAGE || "").trim();
  const playStoreUrl =
    String(
      process.env.ANDROID_PLAY_STORE_URL || process.env.PLAY_STORE_URL || "",
    ).trim() ||
    (packageId
      ? `https://play.google.com/store/apps/details?id=${encodeURIComponent(packageId)}`
      : "");
  const apkUrl = String(
    process.env.ANDROID_APK_URL || process.env.APK_DOWNLOAD_URL || "",
  ).trim();
  const autoRedirectUrl = apkUrl || playStoreUrl || appDeepLink;

  res.type("html").send(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Open IsuruEats</title>
    <style>
      body{margin:0;font-family:Arial,sans-serif;background:#f8fafc;color:#0f172a}
      .wrap{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
      .card{max-width:520px;width:100%;background:#fff;border:1px solid #e2e8f0;border-radius:24px;padding:28px;box-shadow:0 20px 50px rgba(15,23,42,.08)}
      .badge{display:inline-block;background:#ede9fe;color:#6d28d9;padding:6px 12px;border-radius:999px;font-weight:700;font-size:12px}
      h1{margin:14px 0 8px;font-size:28px}
      p{color:#475569;line-height:1.6}
      .actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:20px}
      .btn{display:inline-block;padding:12px 18px;border-radius:14px;text-decoration:none;font-weight:700}
      .btn-primary{background:#2563eb;color:#fff}
      .btn-secondary{background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe}
      .hint{margin-top:14px;font-size:13px;color:#64748b}
    </style>
    <script>
      const deepLink = ${JSON.stringify(appDeepLink)};
      const autoRedirectUrl = ${JSON.stringify(autoRedirectUrl)};
      window.addEventListener("load", function () {
        try { window.location.href = deepLink; } catch {}
        if (autoRedirectUrl && autoRedirectUrl !== deepLink) {
          setTimeout(function () {
            try { window.location.href = autoRedirectUrl; } catch {}
          }, 1200);
        }
      });
    </script>
  </head>
  <body>
    <div class="wrap">
      <div class="card">
        <span class="badge">Table ${tableNumber}</span>
        <h1>Open IsuruEats</h1>
        <p>If the app is not installed, your device will continue to the download page automatically.</p>
        <div class="actions">
          <a class="btn btn-primary" href="${appDeepLink}">Open App</a>
          ${
            apkUrl
              ? `<a class="btn btn-secondary" href="${apkUrl}">Download APK</a>`
              : ""
          }
          ${
            playStoreUrl
              ? `<a class="btn btn-secondary" href="${playStoreUrl}">Open Play Store</a>`
              : ""
          }
        </div>
        <div class="hint">Restaurant ${restaurantId} • Table ${tableNumber}</div>
      </div>
    </div>
  </body>
</html>`);
});

// Error handler
app.use((err: any, req: any, res: any, next: any) => {
  console.error(err.stack);
  res.status(err.status || 500).json({
    error: err.message || "Internal server error",
  });
});

const PORT = Number(process.env.PORT) || 4000;
/** Listen on all interfaces so phones on LAN can reach http://YOUR_PC_IP:4000 */
const HOST = process.env.HOST || "0.0.0.0";

httpServer.listen(PORT, HOST, () => {
  console.log(`
🚀 IsuruEats Server Started
━━━━━━━━━━━━━━━━━━━━━━━━━━━
🔌 http://localhost:${PORT}  (same machine)
🌐 http://${HOST === "0.0.0.0" ? "<your-LAN-IP>" : HOST}:${PORT}  (phone / other PC)
❤️  GET http://localhost:${PORT}/health  → must show database: connected
🌍 Environment: ${process.env.NODE_ENV || "development"}
📡 Socket.IO: Active
  `);
});

export { io };
