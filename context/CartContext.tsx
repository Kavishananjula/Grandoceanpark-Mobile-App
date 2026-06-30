import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import * as SecureStore from "expo-secure-store";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { getSocket } from "../config/api";
import {
  ENABLE_MULTI_RESTAURANT,
  SINGLE_RESTAURANT,
} from "../constants/appFeatures";

export type CartLine = {
  key: string;
  id: string;
  menuCode?: string;
  name: string;
  price: number;
  image?: string;
  desc?: string;
  portion?: "quarter" | "half" | "full" | null;
  addons?: { label: string; price: number }[];
  quantity: number;
};

export type OrderContact = {
  name: string;
  phone: string;
  address: string;
  lat?: number;
  lng?: number;
};

export type PaymentMethod = "cod" | "card";

export type OrderType = "delivery" | "takeaway" | "dinein";

export type OrderStatus =
  | "pending"
  | "accepted"
  | "preparing"
  | "ready"
  | "served"
  | "completed";

export type SessionStatus = "active" | "bill_requested" | "closed";

export interface SessionOrder {
  id: string;
  orderNumber: string;
  items: CartLine[];
  subtotal: number;
  serviceCharge: number;
  total: number;
  status: OrderStatus;
  placedAt: Date;
  estimatedMins: number;
  note?: string;
}

export interface TableSession {
  sessionId: string;
  tableId: string;
  tableNumber: number;
  restaurantId: string;
  restaurantName: string;
  customerId: string;
  customerName: string;
  startedAt: Date;
  endedAt?: Date;
  status: SessionStatus;
  orders: SessionOrder[];
  totalAmount: number;
}

export type Order = {
  id: string;
  createdAt: number;
  items: CartLine[];
  contact: OrderContact;
  method: PaymentMethod;
  orderType: OrderType;
  tableNo: number | null;
  deliveryFee: number;
  subtotal: number;
  total: number;
};

export type SavedCard = {
  brand?: string;
  nameOnCard: string;
  expiry: string;
  last4: string;
  updatedAt: number;
};

// Orders older than this are auto-cleared on app restart (no stale tracking)
const ORDER_TRACKING_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

type CartContextValue = {
  items: CartLine[];
  itemCount: number;
  subtotal: number;
  serviceCharge: number;
  deliveryFee: number;
  total: number;
  lastOrder: Order | null;
  lastOrderId: string;
  orderStatus: string | null;
  clearLastOrderTracking: () => void;
  setLiveOrderTracking: (orderId: string | null) => void;
  toast: string | null;
  customerPhone: string;
  setCustomerPhone: (phoneE164: string) => void;
  customerName: string;
  setCustomerName: (name: string) => void;
  isAuthed: boolean;
  setIsAuthed: (v: boolean) => void;
  savedCard: SavedCard | null;
  setSavedCard: (card: SavedCard | null) => void;
  hydrated: boolean;
  pendingContact: OrderContact | null;
  setPendingContact: (contact: OrderContact | null) => void;
  pendingOrderMeta: { orderType: OrderType; tableNo: number | null } | null;
  restaurantId: string | null;
  restaurantName: string | null;
  setRestaurantId: (id: string | null, name?: string | null) => void;
  setPendingOrderMeta: (
    meta: { orderType: OrderType; tableNo: number | null } | null,
  ) => void;
  orderType: OrderType;
  setOrderType: (type: OrderType) => void;
  setAuth: (params: {
    customerId: string;
    customerName: string;
    customerPhone: string;
  }) => Promise<void>;
  logout: () => void;
  addItem: (
    item: Omit<CartLine, "key" | "quantity"> & { quantity?: number },
  ) => void;
  removeItem: (key: string) => void;
  setQuantity: (key: string, quantity: number) => void;
  clearCart: () => void;
  placeOrder: (
    contact: OrderContact,
    method: PaymentMethod,
    meta?: { orderType: OrderType; tableNo: number | null },
  ) => Promise<Order>;
  notify: (message: string) => void;
  // ── Dine-In Session
  activeSession: TableSession | null;
  sessionDurationSecs: number;
  isSessionActive: boolean;
  currentOrderStatus: OrderStatus | null;
  latestOrder: SessionOrder | null;
  sessionTotal: number;

  // ── Session Actions
  startDineInSession: (params: {
    tableId: string;
    tableNumber: number;
    restaurantId: string;
    restaurantName: string;
  }) => Promise<void>;
  placeSessionOrder: (params: {
    items: CartLine[];
    note?: string;
    paymentMethod: PaymentMethod;
  }) => Promise<SessionOrder>;
  requestBill: () => Promise<void>;
  endSession: () => Promise<void>;

  API_HOST: string;
  recentSearches: string[];
  addRecentSearch: (q: string) => void;
  /** Bumps when this restaurant's tables change over the socket (POS reserve / session / bill) */
  tableLiveRevision: number;
};

const CartContext = createContext<CartContextValue | null>(null);
const PROFILE_KEY = "isurueats.profile.v1";

/** Menu quick-add uses ids like `menu-<dishUuid>` — API needs the bare dish id for FK checks */
function normalizeDishIdForApi(raw: string): string {
  const s = String(raw || "").trim();
  if (s.startsWith("menu-")) return s.slice(5);
  return s;
}

function makeKey(item: {
  id: string;
  portion?: CartLine["portion"];
  addons?: { label: string; price: number }[];
}) {
  const p = item.portion ? `:${item.portion}` : "";
  const addons = Array.isArray(item.addons) ? item.addons : [];
  const a =
    addons.length === 0
      ? ""
      : `:${addons
          .map((x) => ({
            label: String(x?.label || "").trim(),
            price: Number(x?.price || 0),
          }))
          .filter((x) => x.label && Number.isFinite(x.price))
          .sort((x, y) =>
            x.label === y.label
              ? x.price - y.price
              : x.label.localeCompare(y.label),
          )
          .map((x) => `${encodeURIComponent(x.label)}@${x.price}`)
          .join(",")}`;
  return `${item.id}${p}${a}`;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const initialApiHost = (() => {
    const envRaw = String(
      (process.env?.EXPO_PUBLIC_API_URL as string | undefined) || "",
    ).trim();
    const env = envRaw.replace(/\/$/, "");
    if (env && !/[<>]/.test(env)) {
      try {
        const parsed = new URL(env);
        void parsed;
        const e = env.trim().replace(/\/$/, "");
        if (/^https?:\/\/localhost:4001$/i.test(e))
          return "http://localhost:4000";
        if (/^https?:\/\/localhost:4003$/i.test(e))
          return "http://localhost:4000";
        return e;
      } catch {}
    }
    const host =
      Constants?.expoGoConfig?.debuggerHost?.split?.(":")?.[0] ||
      Constants?.expoConfig?.hostUri?.split?.(":")?.[0] ||
      (Constants as any)?.manifest2?.extra?.expoClient?.hostUri?.split?.(
        ":",
      )?.[0];
    if (host) return `http://${host}:4000`;
    return "http://localhost:4000";
  })();
  const [apiHostState, setApiHostState] = useState<string>(initialApiHost);
  const API_HOST = apiHostState;

  const [items, setItems] = useState<CartLine[]>([]);
  const [lastOrder, setLastOrder] = useState<Order | null>(null);
  const [lastOrderId, setLastOrderId] = useState<string>("");
  const [orderStatus, setOrderStatus] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastOrderIdRef = useRef("");
  const orderCompleteLockRef = useRef(false);
  const [customerPhone, setCustomerPhone] = useState<string>("");
  const [customerName, setCustomerName] = useState<string>("");
  const [isAuthed, setIsAuthed] = useState(false);
  const [savedCard, setSavedCard] = useState<SavedCard | null>(null);
  const [restaurantId, setRestaurantIdState] = useState<string | null>(
    ENABLE_MULTI_RESTAURANT ? null : "1",
  );
  const [restaurantName, setRestaurantNameState] = useState<string | null>(
    ENABLE_MULTI_RESTAURANT ? null : SINGLE_RESTAURANT.name,
  );
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [pendingContact, setPendingContact] = useState<OrderContact | null>(
    null,
  );
  const [pendingOrderMeta, setPendingOrderMeta] = useState<{
    orderType: OrderType;
    tableNo: number | null;
  } | null>(null);
  /** Persisted service mode; used when placing orders if meta is missing */
  const [orderType, setOrderTypeState] = useState<OrderType>("delivery");
  const [tableLiveRevision, setTableLiveRevision] = useState(0);

  useEffect(() => {
    let cancelled = false;

    const withTimeout = async (p: Promise<Response>, ms: number) => {
      return await Promise.race([
        p,
        new Promise<null>((resolve) => setTimeout(() => resolve(null), ms)),
      ]);
    };

    const parseBase = (raw: string) => {
      try {
        const u = new URL(raw);
        return {
          protocol: u.protocol || "http:",
          hostname: u.hostname,
          port: Number(u.port || 0) || null,
        };
      } catch {
        return { protocol: "http:", hostname: "", port: null };
      }
    };

    const unique = (arr: string[]) =>
      arr.filter((v, i) => arr.indexOf(v) === i);

    const pickBest = async () => {
      const env = String(process.env?.EXPO_PUBLIC_API_URL || "")
        .trim()
        .replace(/\/$/, "");

      const { hostname } = parseBase(API_HOST);
      const host =
        (env ? parseBase(env).hostname : "") ||
        hostname ||
        Constants?.expoGoConfig?.debuggerHost?.split?.(":")?.[0] ||
        Constants?.expoConfig?.hostUri?.split?.(":")?.[0] ||
        (Constants as any)?.manifest2?.extra?.expoClient?.hostUri?.split?.(
          ":",
        )?.[0] ||
        "";

      const basePort = env ? parseBase(env).port : parseBase(API_HOST).port;
      const ports = [basePort || 4000, 4000, 4001, 4002, 4003, 4010].filter(
        (p, i, a) => a.indexOf(p) === i,
      );

      const candidates = unique([
        ...(env ? [env] : []),
        ...(!host ? [] : ports.map((p) => `http://${host}:${p}`)),
      ]);

      let bestLegacy: string | null = null;
      let bestBackend: string | null = null;

      for (const base of candidates) {
        try {
          const res = await withTimeout(fetch(`${base}/health`), 900);
          if (res) {
            const data = await (res as Response).json().catch(() => null);
            const service = String(data?.service || "");
            if (service === "IsuruEats Legacy") {
              bestLegacy = base;
              break;
            }
            if (service === "IsuruEats API") {
              bestBackend = base;
            }
          }

          if (!bestLegacy) {
            const probe = await withTimeout(
              fetch(`${base}/api/admin/tables?restaurant_id=1`, {
                headers: { "x-restaurant-id": "1" },
              }),
              900,
            );
            if (probe && (probe as Response).ok) {
              const j = await (probe as Response).json().catch(() => null);
              if (Array.isArray(j)) {
                bestLegacy = base;
                break;
              }
            }
          }
        } catch {}
      }

      const chosen = bestLegacy || bestBackend || null;
      if (chosen && !cancelled) setApiHostState(chosen);
    };

    pickBest();
    return () => {
      cancelled = true;
    };
  }, []);

  const buildApiCandidates = useCallback(() => {
    const env = String(process.env?.EXPO_PUBLIC_API_URL || "")
      .trim()
      .replace(/\/$/, "");
    const safeEnv = env && !/[<>]/.test(env) ? env : "";
    const parseBase = (raw: string) => {
      try {
        const u = new URL(raw);
        return {
          protocol: u.protocol || "http:",
          hostname: u.hostname,
          port: Number(u.port || 0) || null,
        };
      } catch {
        return { protocol: "http:", hostname: "", port: null };
      }
    };
    const unique = (arr: string[]) =>
      arr.filter((v, i) => arr.indexOf(v) === i);
    const { hostname } = parseBase(API_HOST);
    const host =
      (safeEnv ? parseBase(safeEnv).hostname : "") ||
      hostname ||
      Constants?.expoGoConfig?.debuggerHost?.split?.(":")?.[0] ||
      Constants?.expoConfig?.hostUri?.split?.(":")?.[0] ||
      (Constants as any)?.manifest2?.extra?.expoClient?.hostUri?.split?.(
        ":",
      )?.[0] ||
      "";
    const basePort = safeEnv
      ? parseBase(safeEnv).port
      : parseBase(API_HOST).port;
    const ports = [basePort || 4000, 4000, 4001, 4002, 4003, 4010].filter(
      (p, i, a) => a.indexOf(p) === i,
    );
    const list = unique([
      API_HOST,
      ...(safeEnv ? [safeEnv] : []),
      ...(!host ? [] : ports.map((p) => `http://${host}:${p}`)),
    ]);
    return list.map((x) => x.replace(/\/$/, "")).filter(Boolean);
  }, [API_HOST]);

  useEffect(() => {
    lastOrderIdRef.current = lastOrderId;
  }, [lastOrderId]);

  useEffect(() => {
    orderCompleteLockRef.current = false;
  }, [lastOrderId]);

  // ── Dine-In Session State
  const [activeSession, setActiveSession] = useState<TableSession | null>(null);
  const activeSessionRef = useRef<TableSession | null>(null);
  const [sessionDurationSecs, setSessionDurationSecs] = useState(0);
  const sessionTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    activeSessionRef.current = activeSession;
  }, [activeSession]);

  // ── Computed Values
  const isSessionActive =
    activeSession !== null && activeSession.status === "active";

  const latestOrder =
    activeSession && activeSession.orders.length > 0
      ? activeSession.orders[activeSession.orders.length - 1]
      : null;

  const currentOrderStatus = latestOrder ? latestOrder.status : null;

  const sessionTotal = activeSession
    ? activeSession.orders.reduce((sum, o) => sum + o.total, 0)
    : 0;

  const profileRef = useRef<{
    customerPhone: string;
    customerName: string;
    isAuthed: boolean;
    savedCard: SavedCard | null;
    lastOrderId: string;
    orderPlacedAt: number; // unix ms — used to expire stale tracking
    restaurantId: string | null;
    restaurantName: string | null;
    recentSearches: string[];
    orderType: OrderType;
  }>({
    customerPhone: "",
    customerName: "",
    isAuthed: false,
    savedCard: null,
    lastOrderId: "",
    orderPlacedAt: 0,
    restaurantId: ENABLE_MULTI_RESTAURANT ? null : null,
    restaurantName: ENABLE_MULTI_RESTAURANT ? null : SINGLE_RESTAURANT.name,
    recentSearches: [],
    orderType: "delivery" as OrderType,
  });

  const persistProfile = useCallback(
    (patch: Partial<typeof profileRef.current>) => {
      const next = { ...profileRef.current, ...patch };
      profileRef.current = next;
      (async () => {
        try {
          await SecureStore.setItemAsync(PROFILE_KEY, JSON.stringify(next));
        } catch {}
      })();
    },
    [],
  );

  /** Sync with GET /track + socket `order_status`; clears tracking so a new order can be placed */
  const applyTrackedOrderStatus = useCallback(
    (rawStatus: string) => {
      const s = String(rawStatus || "")
        .toLowerCase()
        .trim();
      if (!s) return;
      setOrderStatus(s);
      const trackedId = String(lastOrderIdRef.current || "").trim();
      if (trackedId) {
        setActiveSession((prev) => {
          if (!prev) return prev;
          const idx = prev.orders.findIndex((o) => o.id === trackedId);
          if (idx < 0) return prev;
          const updated = {
            ...prev,
            orders: prev.orders.map((o) =>
              o.id === trackedId ? { ...o, status: s as any } : o,
            ),
          };
          SecureStore.setItemAsync("activeSession", JSON.stringify(updated));
          return updated;
        });
      }
      const terminal = new Set([
        "delivered",
        "completed",
        "cancelled",
        "rejected",
        "served",
      ]);
      if (!terminal.has(s)) return;
      if (orderCompleteLockRef.current) return;
      orderCompleteLockRef.current = true;
      const cancelled = s === "cancelled" || s === "rejected";
      setToast(cancelled ? "Order was cancelled." : "Your order is complete!");
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => {
        setToast(null);
        const hasSession =
          !!activeSessionRef.current &&
          activeSessionRef.current.status !== "closed";
        if (!hasSession) {
          setLastOrder(null);
          setLastOrderId("");
          setOrderStatus(null);
          persistProfile({ lastOrderId: "", orderPlacedAt: 0 });
        }
        orderCompleteLockRef.current = false;
      }, 2000);
    },
    [persistProfile],
  );

  const setRestaurant = (id: string | null, name: string | null) => {
    if (id !== restaurantId) {
      setItems([]);
    }
    setRestaurantIdState(id);
    setRestaurantNameState(name);
    persistProfile({ restaurantId: id, restaurantName: name });
  };

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const raw = await SecureStore.getItemAsync(PROFILE_KEY);
        if (!alive) return;
        if (raw) {
          const data = JSON.parse(raw);
          const phone =
            typeof data?.customerPhone === "string" ? data.customerPhone : "";
          const name =
            typeof data?.customerName === "string" ? data.customerName : "";
          // Some older profiles may miss `isAuthed`; treat a saved phone+name as authenticated.
          const authed = data?.isAuthed === true || (!!phone && !!name);
          const card =
            data?.savedCard && typeof data.savedCard === "object"
              ? data.savedCard
              : null;
          const rId = ENABLE_MULTI_RESTAURANT
            ? data?.restaurantId
              ? String(data.restaurantId)
              : null
            : data?.restaurantId
              ? String(data.restaurantId)
              : "1";
          const rName = ENABLE_MULTI_RESTAURANT
            ? data?.restaurantName
              ? String(data.restaurantName)
              : null
            : data?.restaurantName
              ? String(data.restaurantName)
              : SINGLE_RESTAURANT.name;
          const recents = Array.isArray(data?.recentSearches)
            ? data.recentSearches
            : [];
          const oType = data?.orderType || "delivery";

          // ── Order tracking TTL check ──────────────────────────────
          // Only restore lastOrderId if the order was placed within the last 30 minutes.
          // This prevents stale order confirmations from showing on every app restart.
          const placedAt = Number(data?.orderPlacedAt ?? 0);
          const isRecentOrder =
            placedAt > 0 && Date.now() - placedAt < ORDER_TRACKING_TTL_MS;
          const ordId =
            isRecentOrder && typeof data?.lastOrderId === "string"
              ? data.lastOrderId
              : "";

          // If there was a stale order ID, wipe it from storage now
          if (
            !isRecentOrder &&
            typeof data?.lastOrderId === "string" &&
            data.lastOrderId
          ) {
            (async () => {
              try {
                const cleaned = { ...data, lastOrderId: "", orderPlacedAt: 0 };
                await SecureStore.setItemAsync(
                  PROFILE_KEY,
                  JSON.stringify(cleaned),
                );
              } catch {}
            })();
          }

          if (phone) setCustomerPhone(phone);
          if (name) setCustomerName(name);
          setIsAuthed(authed);
          if (card && typeof card.last4 === "string")
            setSavedCard(card as SavedCard);
          if (ordId) setLastOrderId(ordId); // only set if order is recent
          setRestaurantIdState(rId);
          if (rName) setRestaurantNameState(rName);

          profileRef.current = {
            customerPhone: phone,
            customerName: name,
            isAuthed: authed,
            savedCard: card as SavedCard | null,
            lastOrderId: ordId,
            orderPlacedAt: isRecentOrder ? placedAt : 0,
            restaurantId: rId,
            restaurantName: rName,
            recentSearches: recents,
            orderType: oType as OrderType,
          };
          setRecentSearches(recents);
          setOrderTypeState(oType as OrderType);
        }

        // ── Load saved session
        const savedSession = await SecureStore.getItemAsync("activeSession");
        if (savedSession) {
          const session = JSON.parse(savedSession);
          // Restore dates
          session.startedAt = new Date(session.startedAt);
          session.orders = session.orders.map((o: SessionOrder) => ({
            ...o,
            placedAt: new Date(o.placedAt),
          }));

          if (session.status === "active") {
            setActiveSession(session);
            startSessionTimer(new Date(session.startedAt));
          }
        }
      } catch {
      } finally {
        if (alive) setHydrated(true);
      }
    }
    load();
    return () => {
      alive = false;
    };
  }, []);

  /** Single-restaurant mode: resolve UUID from slug (fixes stale id "1" in storage) */
  useEffect(() => {
    if (!hydrated || ENABLE_MULTI_RESTAURANT) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `${API_HOST}/api/restaurants/slug/${encodeURIComponent(SINGLE_RESTAURANT.slug)}`,
        );
        const data = await res.json();
        if (cancelled || !data?.ok || !data?.restaurant?.id) return;
        const id = String(data.restaurant.id);
        const name = data.restaurant.name || SINGLE_RESTAURANT.name;
        setRestaurantIdState(id);
        setRestaurantNameState(name);
        persistProfile({ restaurantId: id, restaurantName: name });
      } catch {
        /* API may be offline during splash */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrated, API_HOST, persistProfile]);

  // ── Session Timer
  const startSessionTimer = (startedAt: Date) => {
    if (sessionTimerRef.current) {
      clearInterval(sessionTimerRef.current);
    }

    const updateTimer = () => {
      const now = new Date();
      const diffSecs = Math.floor((now.getTime() - startedAt.getTime()) / 1000);
      setSessionDurationSecs(diffSecs);
    };

    updateTimer(); // immediate
    sessionTimerRef.current = setInterval(updateTimer, 1000);
  };

  const stopSessionTimer = () => {
    if (sessionTimerRef.current) {
      clearInterval(sessionTimerRef.current);
      sessionTimerRef.current = null;
    }
    setSessionDurationSecs(0);
  };

  // ── Simulate order status progression
  const simulateOrderStatusProgression = useCallback((orderId: string) => {
    const statuses: OrderStatus[] = [
      "pending",
      "accepted",
      "preparing",
      "ready",
      "served",
    ];
    let currentIdx = 0;

    const interval = setInterval(() => {
      currentIdx++;
      if (currentIdx >= statuses.length) {
        clearInterval(interval);
        return;
      }

      const newStatus = statuses[currentIdx];

      setActiveSession((prev) => {
        if (!prev) return prev;
        const updated = {
          ...prev,
          orders: prev.orders.map((o) =>
            o.id === orderId ? { ...o, status: newStatus } : o,
          ),
        };
        SecureStore.setItemAsync("activeSession", JSON.stringify(updated));
        return updated;
      });
    }, 8000); // Every 8 seconds for demo
  }, []);

  // Polling for live order updates
  useEffect(() => {
    if (!lastOrderId || !API_HOST) {
      setOrderStatus(null);
      return;
    }

    // Skip polling for local draft IDs that never reached the server
    if (lastOrderId.startsWith("ord_")) {
      setOrderStatus(null);
      setLastOrderId("");
      setLastOrder(null);
      persistProfile({ lastOrderId: "", orderPlacedAt: 0 });
      return;
    }

    let alive = true;
    const poll = async () => {
      try {
        const res = await fetch(`${API_HOST}/api/orders/${lastOrderId}/track`);
        if (!alive) return;
        if (res.status === 404) {
          setOrderStatus(null);
          setLastOrderId("");
          setLastOrder(null);
          persistProfile({ lastOrderId: "", orderPlacedAt: 0 });
          return;
        }
        if (!res.ok) return;
        const data = await res.json();
        const rawStatus = String(data?.status || data?.order?.status || "")
          .toLowerCase()
          .trim();
        if (!alive) return;
        applyTrackedOrderStatus(rawStatus);
      } catch (e) {
        // Silently ignore — network may not be available yet
      }
    };

    // Delay first poll by 2s to avoid firing during splash screen
    const delay = setTimeout(() => {
      if (!alive) return;
      poll();
    }, 2000);
    const timer = setInterval(poll, 10000);
    return () => {
      alive = false;
      clearTimeout(delay);
      clearInterval(timer);
    };
  }, [lastOrderId, API_HOST, applyTrackedOrderStatus]);

  // Polling for active session updates (e.g. POS added items)
  useEffect(() => {
    if (!activeSession || activeSession.status !== "active" || !API_HOST)
      return;

    let alive = true;
    const pollSession = async () => {
      try {
        const token = await AsyncStorage.getItem("customerToken");
        const res = await fetch(
          `${API_HOST}/api/tables/session/${activeSession.sessionId}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          },
        );
        if (!alive || !res.ok) return;
        const data = await res.json();
        if (data.success && data.session) {
          const s = data.session;
          // Restore dates
          s.startedAt = new Date(s.startedAt);
          s.orders = s.orders.map((o: any) => ({
            ...o,
            placedAt: new Date(o.placedAt),
          }));

          setActiveSession((prev) => {
            if (!prev || prev.sessionId !== s.id) return prev;
            // Only update if something changed (e.g. order count)
            if (JSON.stringify(prev.orders) === JSON.stringify(s.orders))
              return prev;
            SecureStore.setItemAsync("activeSession", JSON.stringify(s));
            return s;
          });
        }
      } catch {}
    };

    const timer = setInterval(pollSession, 8000);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [activeSession?.sessionId, activeSession?.status, API_HOST]);

  // Real-time status → same completion path as polling (deduped with orderCompleteLockRef)
  useEffect(() => {
    if (!lastOrderId || lastOrderId.startsWith("ord_")) return;

    const s = getSocket();
    const oid = lastOrderId;

    const joinOrder = () => {
      s.emit("join_order", oid);
    };
    joinOrder();
    s.on("connect", joinOrder);

    const onOrderStatus = (payload: { orderId?: string; status?: string }) => {
      const id = payload?.orderId;
      const st = payload?.status;
      if (!id || st === undefined || st === null) return;
      if (id !== lastOrderIdRef.current) return;
      applyTrackedOrderStatus(String(st));
    };
    s.on("order_status", onOrderStatus);

    return () => {
      s.off("connect", joinOrder);
      s.off("order_status", onOrderStatus);
    };
  }, [lastOrderId, applyTrackedOrderStatus]);

  useEffect(() => {
    if (!restaurantId || String(restaurantId).trim() === "") return;
    const s = getSocket();
    const join = () => {
      s.emit("join_restaurant", restaurantId);
    };
    join();
    s.on("connect", join);
    const onTableUpdated = () => {
      setTableLiveRevision((n) => n + 1);
    };
    s.on("table_updated", onTableUpdated);
    return () => {
      s.off("connect", join);
      s.off("table_updated", onTableUpdated);
    };
  }, [restaurantId]);

  const logout = () => {
    setItems([]);
    setLastOrder(null);
    setLastOrderId("");
    setOrderStatus(null);
    setToast(null);
    setCustomerPhone("");
    setCustomerName("");
    setIsAuthed(false);
    setSavedCard(null);
    setRestaurantIdState(ENABLE_MULTI_RESTAURANT ? null : null);
    setRestaurantNameState(
      ENABLE_MULTI_RESTAURANT ? null : SINGLE_RESTAURANT.name,
    );
    setPendingContact(null);
    setPendingOrderMeta(null);
    setRecentSearches([]);
    profileRef.current = {
      customerPhone: "",
      customerName: "",
      isAuthed: false,
      savedCard: null,
      lastOrderId: "",
      orderPlacedAt: 0,
      restaurantId: ENABLE_MULTI_RESTAURANT ? null : null,
      restaurantName: ENABLE_MULTI_RESTAURANT ? null : SINGLE_RESTAURANT.name,
      recentSearches: [],
      orderType: "delivery",
    };
    SecureStore.deleteItemAsync(PROFILE_KEY);
    SecureStore.deleteItemAsync("activeSession");
  };

  const deliveryFee = 150;

  const setOrderType = useCallback((t: OrderType) => {
    setOrderTypeState(t);
    persistProfile({ orderType: t });
  }, []);

  const setRestaurantId = useCallback(
    (id: string | null, name?: string | null) => {
      if (!ENABLE_MULTI_RESTAURANT) {
        const resolvedId =
          id != null && String(id).trim() !== ""
            ? String(id)
            : profileRef.current.restaurantId;
        const resolvedName = name || SINGLE_RESTAURANT.name;
        if (resolvedId) {
          setRestaurantIdState(resolvedId);
          setRestaurantNameState(resolvedName);
          persistProfile({
            restaurantId: resolvedId,
            restaurantName: resolvedName,
          });
        }
        return;
      }
      const currentId = profileRef.current.restaurantId;
      const newId = id != null ? String(id) : null;
      const newName = name || null;

      // Clear cart if switching to a different restaurant
      if (currentId !== null && newId !== null && currentId !== newId) {
        setItems([]);
        setToast("Cart cleared — new restaurant selected!");
        if (toastTimer.current) clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 2500);
      }

      setRestaurantIdState(newId);
      setRestaurantNameState(newName);
      persistProfile({ restaurantId: newId, restaurantName: newName });
    },
    [],
  );

  const addItem = useCallback(
    (incoming: Omit<CartLine, "key" | "quantity"> & { quantity?: number }) => {
      const key = makeKey(incoming);
      const qty = Number(incoming.quantity ?? 1);
      const price = Number(incoming.price ?? 0);

      if (!Number.isFinite(qty) || qty === 0) return;
      if (!Number.isFinite(price)) return;

      setItems((prev) => {
        const idx = prev.findIndex((p) => p.key === key);
        if (idx >= 0) {
          if (qty < 0) {
            const nextQty = prev[idx].quantity + qty;
            if (nextQty <= 0) return prev.filter((p) => p.key !== key);
            const next = prev.slice();
            next[idx] = { ...next[idx], quantity: nextQty };
            return next;
          }
          const next = prev.slice();
          next[idx] = { ...next[idx], quantity: next[idx].quantity + qty };
          return next;
        }
        if (qty < 0) return prev;
        return [
          ...prev,
          { ...incoming, key, quantity: qty, price } as CartLine,
        ];
      });
      setToast(
        qty > 0 ? `${incoming.name} added to cart` : `${incoming.name} updated`,
      );
      if (toastTimer.current) clearTimeout(toastTimer.current);
      toastTimer.current = setTimeout(() => setToast(null), 1800);
    },
    [],
  );

  const removeItem = useCallback((key: string) => {
    setItems((prev) => prev.filter((p) => p.key !== key));
  }, []);

  const setQuantity = useCallback((key: string, q: number) => {
    setItems((prev) =>
      prev.map((it) =>
        it.key === key ? { ...it, quantity: Math.max(1, q) } : it,
      ),
    );
  }, []);

  const clearCart = useCallback(() => setItems([]), []);

  const value: CartContextValue = useMemo(() => {
    const subtotal = items.reduce(
      (sum, it) => sum + (Number(it.price) || 0) * (Number(it.quantity) || 0),
      0,
    );
    const serviceCharge =
      orderType === "dinein" ? Math.round(subtotal * 0.05) : 0;
    const fee = orderType === "delivery" ? deliveryFee : 0;

    return {
      items,
      itemCount: items.reduce((sum, it) => sum + (Number(it.quantity) || 0), 0),
      subtotal,
      serviceCharge,
      deliveryFee: fee,
      total: subtotal + serviceCharge + fee,
      lastOrder,
      lastOrderId,
      orderStatus,
      clearLastOrderTracking: () => {
        setLastOrder(null);
        setLastOrderId("");
        setOrderStatus(null);
        persistProfile({
          lastOrderId: "",
          orderPlacedAt: 0,
          restaurantId: profileRef.current.restaurantId,
        });
      },
      setLiveOrderTracking: (orderId) => {
        const clean = String(orderId || "").trim();
        if (!clean) {
          setLastOrder(null);
          setLastOrderId("");
          setOrderStatus(null);
          persistProfile({ lastOrderId: "", orderPlacedAt: 0 });
          return;
        }
        setLastOrderId(clean);
        persistProfile({ lastOrderId: clean, orderPlacedAt: Date.now() });
      },
      toast,
      customerPhone,
      setCustomerPhone: (p) => {
        setCustomerPhone(p);
        persistProfile({ customerPhone: p });
      },
      customerName,
      setCustomerName: (n) => {
        setCustomerName(n);
        persistProfile({ customerName: n });
      },
      isAuthed,
      setIsAuthed: (v: boolean) => {
        setIsAuthed(v);
        persistProfile({ isAuthed: v });
      },
      savedCard,
      setSavedCard: (c) => {
        setSavedCard(c);
        persistProfile({ savedCard: c });
      },
      orderType,
      setOrderType,
      setAuth: async (p) => {
        setCustomerPhone(p.customerPhone);
        setCustomerName(p.customerName);
        setIsAuthed(true);
        persistProfile({
          customerPhone: p.customerPhone,
          customerName: p.customerName,
          isAuthed: true,
        });
      },
      hydrated,
      pendingContact,
      setPendingContact,
      restaurantId,
      restaurantName,
      setRestaurantId,
      pendingOrderMeta,
      setPendingOrderMeta,
      logout,
      startDineInSession: async (params) => {
        setRestaurantId(params.restaurantId, params.restaurantName);
        setOrderType("dinein");
        try {
          const now = new Date();
          const token = await AsyncStorage.getItem("customerToken");
          const res = await fetch(`${API_HOST}/api/tables/session/start`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
            body: JSON.stringify({
              tableId: params.tableId,
              tableNumber: params.tableNumber,
              restaurantId: params.restaurantId,
              paxCount: 1,
            }),
          });

          const responseText = await res.text();
          let data: any = null;
          try {
            data = responseText ? JSON.parse(responseText) : null;
          } catch {
            data = null;
          }
          const sessionId = data?.session?.id || `SES-${Date.now()}`;

          const session: TableSession = {
            sessionId,
            tableId: params.tableId,
            tableNumber: params.tableNumber,
            restaurantId: String(params.restaurantId),
            restaurantName: params.restaurantName,
            customerId: profileRef.current.customerPhone,
            customerName: profileRef.current.customerName,
            startedAt: now,
            status: "active",
            orders: [],
            totalAmount: 0,
          };

          setActiveSession(session);
          startSessionTimer(now);
          setPendingOrderMeta({
            orderType: "dinein",
            tableNo: params.tableNumber,
          });

          await SecureStore.setItemAsync(
            "activeSession",
            JSON.stringify(session),
          );
        } catch (e) {
          // Fallback to local session if server is offline
          const now = new Date();
          const session: TableSession = {
            sessionId: `SES-${Date.now()}`,
            tableId: params.tableId,
            tableNumber: params.tableNumber,
            restaurantId: String(params.restaurantId),
            restaurantName: params.restaurantName,
            customerId: profileRef.current.customerPhone,
            customerName: profileRef.current.customerName,
            startedAt: now,
            status: "active",
            orders: [],
            totalAmount: 0,
          };
          setActiveSession(session);
          startSessionTimer(now);
          setPendingOrderMeta({
            orderType: "dinein",
            tableNo: params.tableNumber,
          });
          await SecureStore.setItemAsync(
            "activeSession",
            JSON.stringify(session),
          );
        }
      },
      placeSessionOrder: async (params) => {
        const resolvedRestaurantId = String(
          activeSession?.restaurantId || restaurantId || "",
        ).trim();
        const resolvedTableNo =
          activeSession?.tableNumber ?? pendingOrderMeta?.tableNo ?? null;

        if (!resolvedRestaurantId) {
          throw new Error("Missing restaurant");
        }
        if (!resolvedTableNo || !Number.isFinite(Number(resolvedTableNo))) {
          throw new Error("Missing table");
        }

        const subtotal = params.items.reduce((sum, item) => {
          const addonsTotal =
            item.addons?.reduce((a, b) => a + b.price, 0) || 0;
          return sum + (item.price + addonsTotal) * item.quantity;
        }, 0);
        const serviceCharge = Math.round(subtotal * 0.05);
        const total = subtotal + serviceCharge;

        const token = await AsyncStorage.getItem("customerToken");
        const headers: any = { "Content-Type": "application/json" };
        if (token) headers["Authorization"] = `Bearer ${token}`;

        const contact = {
          name: profileRef.current.customerName || "Guest",
          phone:
            profileRef.current.customerPhone || customerPhone || "0771234567",
          address: "",
        };

        const payloadItems = params.items.map((i) => ({
          dishId: normalizeDishIdForApi(i.id),
          menuCode: i.menuCode,
          name: i.name,
          unitPrice: i.price,
          price: i.price,
          quantity: i.quantity,
          portion: i.portion,
          addons: i.addons,
        }));

        const body = {
          restaurantId: resolvedRestaurantId,
          orderType: "dinein",
          tableNumber: Number(resolvedTableNo),
          deliveryAddress: null,
          customerNote: params.note || null,
          contact,
          method: params.paymentMethod === "card" ? "card" : "cod",
          paymentMethod: params.paymentMethod === "card" ? "card" : "cash",
          items: payloadItems,
        };

        let serverOrderId = "";

        try {
          const trackedOrderId = String(
            latestOrder?.id ||
              activeSession?.orders?.[activeSession.orders.length - 1]?.id ||
              "",
          ).trim();

          const candidates = buildApiCandidates();
          let lastErr: Error | null = null;

          for (const base of candidates) {
            try {
              let createdId = "";
              let shouldCreateOrder = true;

              if (trackedOrderId) {
                const addRes = await fetch(
                  `${base}/api/orders/${encodeURIComponent(trackedOrderId)}/items`,
                  {
                    method: "POST",
                    headers,
                    body: JSON.stringify({ items: payloadItems }),
                  },
                );
                if (addRes.ok) {
                  createdId = trackedOrderId;
                  shouldCreateOrder = false;
                }
              }

              if (shouldCreateOrder) {
                const res = await fetch(`${base}/api/orders`, {
                  method: "POST",
                  headers,
                  body: JSON.stringify(body),
                });
                const responseText = await res.text().catch(() => "");
                let result: any = {};
                try {
                  result = responseText ? JSON.parse(responseText) : {};
                } catch {
                  result = {};
                }
                if (!res.ok) {
                  const msg =
                    (typeof result?.error === "string" && result.error) ||
                    (typeof result?.message === "string" && result.message) ||
                    responseText?.slice(0, 120) ||
                    `Order failed (${res.status})`;
                  if ([404, 405, 500, 502, 503].includes(res.status)) {
                    lastErr = new Error(String(msg));
                    continue;
                  }
                  throw new Error(String(msg));
                }
                createdId = String(result?.id || result?.order?.id || "");
              }

              if (!createdId) throw new Error("Order failed");
              serverOrderId = createdId;
              if (String(API_HOST) !== String(base)) setApiHostState(base);
              break;
            } catch (e) {
              lastErr = e instanceof Error ? e : new Error("Order failed");
              const m = String(lastErr.message || "");
              if (
                /network request failed/i.test(m) ||
                /failed to fetch/i.test(m) ||
                /timeout/i.test(m)
              ) {
                continue;
              }
            }
          }

          if (!serverOrderId) throw lastErr || new Error("Order failed");

          const now = Date.now();
          setLastOrderId(serverOrderId);
          setOrderStatus("pending");
          persistProfile({
            lastOrderId: serverOrderId,
            orderPlacedAt: now,
            orderType: "dinein",
          });

          const order: SessionOrder = {
            id: serverOrderId,
            orderNumber: serverOrderId,
            items: params.items,
            subtotal,
            serviceCharge,
            total,
            status: "pending",
            placedAt: new Date(),
            estimatedMins: 20,
            note: params.note,
          };

          setActiveSession((prev) => {
            if (!prev) return prev;
            const updated: TableSession = {
              ...prev,
              orders: [...prev.orders, order],
              totalAmount: prev.totalAmount + total,
            };
            SecureStore.setItemAsync("activeSession", JSON.stringify(updated));
            return updated;
          });

          setItems([]);
          return order;
        } catch (e) {
          setToast("Order failed. Please try again.");
          if (toastTimer.current) clearTimeout(toastTimer.current);
          toastTimer.current = setTimeout(() => setToast(null), 3000);
          throw e;
        }
      },
      requestBill: async () => {
        const orderId = String(lastOrderId || "").trim();
        if (!orderId) throw new Error("Missing order");
        try {
          const token = await AsyncStorage.getItem("customerToken");
          const headers: any = { "Content-Type": "application/json" };
          if (token) headers["Authorization"] = `Bearer ${token}`;
          const res = await fetch(
            `${API_HOST}/api/orders/${orderId}/request-bill`,
            {
              method: "POST",
              headers,
            },
          );
          const txt = await res.text().catch(() => "");
          let data: any = {};
          try {
            data = txt ? JSON.parse(txt) : {};
          } catch {
            data = {};
          }
          if (!res.ok) {
            const msg =
              (typeof data?.error === "string" && data.error) ||
              txt?.slice(0, 120) ||
              "Request bill failed";
            throw new Error(String(msg));
          }
          if (data?.order?.status) {
            applyTrackedOrderStatus(String(data.order.status));
          }
        } finally {
          setActiveSession((prev) => {
            if (!prev) return prev;
            const updated = {
              ...prev,
              status: "bill_requested" as SessionStatus,
            };
            SecureStore.setItemAsync("activeSession", JSON.stringify(updated));
            return updated;
          });
        }
      },
      endSession: async () => {
        stopSessionTimer();
        setActiveSession(null);
        await SecureStore.deleteItemAsync("activeSession");
      },
      activeSession,
      sessionDurationSecs,
      isSessionActive,
      currentOrderStatus,
      latestOrder,
      sessionTotal,
      addItem,
      removeItem,
      setQuantity,
      clearCart,
      placeOrder: async (contact, method, meta) => {
        // Server enforces one active order per restaurant; avoid stale client-only blocks here.
        const resolvedOrderType =
          meta?.orderType ??
          pendingOrderMeta?.orderType ??
          orderType ??
          "delivery";
        const tableNo = meta?.tableNo ?? pendingOrderMeta?.tableNo ?? null;

        if (!restaurantId || String(restaurantId).trim() === "") {
          setToast("Select a restaurant before placing an order.");
          if (toastTimer.current) clearTimeout(toastTimer.current);
          toastTimer.current = setTimeout(() => setToast(null), 3500);
          throw new Error("Missing restaurant");
        }

        const sub = items.reduce((sum, it) => sum + it.price * it.quantity, 0);
        const fee = resolvedOrderType === "delivery" ? deliveryFee : 0;
        const draft: Order = {
          id: `ord_${Date.now()}`,
          createdAt: Date.now(),
          items: [...items],
          contact,
          method,
          orderType: resolvedOrderType,
          tableNo,
          deliveryFee: fee,
          subtotal: sub,
          total: sub + fee,
        };

        try {
          const token = await AsyncStorage.getItem("customerToken");
          const headers: any = { "Content-Type": "application/json" };
          if (token) headers["Authorization"] = `Bearer ${token}`;

          const tn =
            resolvedOrderType === "dinein" &&
            tableNo != null &&
            Number(tableNo) > 0
              ? Number(tableNo)
              : null;
          const body = {
            restaurantId: restaurantId,
            orderType: resolvedOrderType,
            ...(tn != null ? { tableNumber: tn } : {}),
            deliveryAddress: contact?.address || null,
            customerNote: null,
            contact: {
              name: contact?.name || customerName || "Guest",
              phone: contact?.phone || customerPhone || "",
              address: contact?.address || "",
            },
            paymentMethod: method === "card" ? "card" : "cash",
            items: draft.items.map((i) => ({
              dishId: normalizeDishIdForApi(i.id),
              menuCode: i.menuCode,
              name: i.name,
              unitPrice: i.price,
              quantity: i.quantity,
              portion: i.portion,
              addons: i.addons,
            })),
          };

          // If we are actively tracking a dinein order, just append items to it instead of creating a new order
          if (
            resolvedOrderType === "dinein" &&
            lastOrderId &&
            String(lastOrderId).trim() !== ""
          ) {
            const res = await fetch(
              `${API_HOST}/api/orders/${lastOrderId}/items`,
              {
                method: "POST",
                headers,
                body: JSON.stringify({ items: body.items }),
              },
            );
            if (res.ok) {
              const now = Date.now();
              // preserve the last order, just update time
              persistProfile({ orderPlacedAt: now });
              setToast("Items sent to Kitchen!");
              if (toastTimer.current) clearTimeout(toastTimer.current);
              toastTimer.current = setTimeout(() => setToast(null), 2500);
              setItems([]);
              return draft; // fake returning it, checkout doesn't use the return value structurally beyond routing
            }
            throw new Error("Failed to add items to existing table order");
          }

          let res = await fetch(`${API_HOST}/api/orders`, {
            method: "POST",
            headers,
            body: JSON.stringify(body),
          });
          let responseText = await res.text();
          let result: any = {};
          try {
            result = responseText ? JSON.parse(responseText) : {};
          } catch {
            result = {};
          }

          if (
            res.status === 401 &&
            String(result?.error || "")
              .toLowerCase()
              .includes("token") &&
            headers.Authorization
          ) {
            await AsyncStorage.removeItem("customerToken");
            const guestHeaders = { "Content-Type": "application/json" };
            res = await fetch(`${API_HOST}/api/orders`, {
              method: "POST",
              headers: guestHeaders,
              body: JSON.stringify(body),
            });
            responseText = await res.text();
            try {
              result = responseText ? JSON.parse(responseText) : {};
            } catch {
              result = {};
            }
          }

          if (!res.ok) {
            const msg =
              (typeof result?.error === "string" && result.error) ||
              (typeof result?.message === "string" && result.message) ||
              (res.status === 409
                ? "You already have an active order. Finish or cancel it first."
                : responseText?.slice(0, 120) ||
                  `Order failed (${res.status})`);
            throw new Error(String(msg));
          }

          if (result.success || result.ok || result.id || result.order) {
            const now = Date.now();
            const orderId = String(
              result.order?.id || result.id || result.orderId || draft.id,
            );
            const final = { ...draft, id: orderId };
            setLastOrder(final);
            setLastOrderId(orderId);
            setOrderStatus("pending");
            setOrderTypeState(resolvedOrderType);
            persistProfile({
              lastOrderId: orderId,
              orderPlacedAt: now,
              orderType: resolvedOrderType,
            });
            const cn =
              (contact?.name && String(contact.name).trim()) || customerName;
            if (cn && cn !== customerName) {
              setCustomerName(cn);
              persistProfile({ customerName: cn });
            }
            setItems([]);
            return final;
          }
          throw new Error("Order failed");
        } catch (e) {
          // Don't save a fake order ID -- let the user retry
          setToast("Order failed. Please try again.");
          if (toastTimer.current) clearTimeout(toastTimer.current);
          toastTimer.current = setTimeout(() => setToast(null), 3000);
          throw e;
        }
      },
      notify: (m) => {
        setToast(m);
        if (toastTimer.current) clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 1800);
      },
      API_HOST,
      recentSearches,
      addRecentSearch: (q: string) => {
        const clean = String(q || "").trim();
        if (!clean) return;
        setRecentSearches((prev) => {
          const next = [
            clean,
            ...prev.filter((x) => x.toLowerCase() !== clean.toLowerCase()),
          ].slice(0, 10);
          persistProfile({ recentSearches: next });
          return next;
        });
      },
      tableLiveRevision,
    };
  }, [
    items,
    lastOrder,
    lastOrderId,
    orderStatus,
    toast,
    customerPhone,
    customerName,
    isAuthed,
    savedCard,
    hydrated,
    pendingContact,
    restaurantId,
    restaurantName,
    pendingOrderMeta,
    API_HOST,
    recentSearches,
    activeSession,
    sessionDurationSecs,
    isSessionActive,
    currentOrderStatus,
    latestOrder,
    sessionTotal,
    orderType,
    tableLiveRevision,
    applyTrackedOrderStatus,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
