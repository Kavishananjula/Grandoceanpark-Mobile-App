import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import FooterNav from "../components/FooterNav";
import { customerDisplayName } from "../constants/headerDisplay";
import { useCart } from "../context/CartContext";
import { useOrderTracking } from "../hooks/useOrderTracking";

const STATUSBAR_HEIGHT =
  StatusBar.currentHeight || (Platform.OS === "ios" ? 44 : 0);

const ORANGE = "#FF7A35";
const GREEN = "#57BD5E";
const PAGE_BG = "#F4F5FA";

const flow = ["pending", "accepted", "ready", "completed"];

function normalizeStatus(raw: string) {
  const s = String(raw || "")
    .toLowerCase()
    .trim();
  if (s === "placed") return "pending";
  if (s === "preparing") return "accepted";
  if (s === "out_for_delivery" || s === "served" || s === "delivered")
    return "completed";
  if (s === "rejected") return "cancelled";
  return s || "pending";
}

function orderIdShort(id: string) {
  const clean = String(id || "").trim();
  if (!clean) return "—";
  const digits = clean.replace(/\D/g, "");
  if (digits.length >= 3) return `#${digits.slice(-3).padStart(3, "0")}`;
  const tail = clean.replace(/^IS-?/i, "").trim();
  if (tail) return `#${tail.slice(-3).padStart(3, "0")}`;
  return `#${clean.slice(-3).padStart(3, "0")}`;
}

function getLiveUi(status: string) {
  const s = String(status || "")
    .toLowerCase()
    .trim();
  if (s === "accepted") {
    return { color: "#2196F3", icon: "thumbs-up" as const, dot: "#90CAF9" };
  }
  if (s === "ready") {
    return { color: "#9C27B0", icon: "bag-check" as const, dot: "#E1BEE7" };
  }
  if (s === "completed") {
    return {
      color: "#4CAF50",
      icon: "checkmark-done" as const,
      dot: "#B9E7BE",
    };
  }
  if (s === "cancelled") {
    return {
      color: "#EF4444",
      icon: "close-circle" as const,
      dot: "#FCA5A5",
    };
  }
  return {
    color: "#4CAF50",
    icon: "checkmark-circle" as const,
    dot: "#B9E7BE",
  };
}

export default function TrackScreen() {
  const router = useRouter();
  const {
    customerName,
    restaurantName,
    orderType,
    pendingOrderMeta,
    orderStatus,
    lastOrderId,
    lastOrder,
    API_HOST,
    clearLastOrderTracking,
  } = useCart();
  const { status: socketStatus } = useOrderTracking(lastOrderId || "");

  const [orderFromApi, setOrderFromApi] = useState<any | null>(null);
  const completionAlertShown = useRef(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const id = String(lastOrderId || "").trim();
      if (!id) {
        setOrderFromApi(null);
        return;
      }
      try {
        const res1 = await fetch(`${API_HOST}/api/orders/${id}/track`);
        if (res1.ok) {
          const data = await res1.json().catch(() => null);
          if (!alive) return;
          setOrderFromApi(data?.order || data || null);
          return;
        }
      } catch {}

      try {
        const res2 = await fetch(`${API_HOST}/api/orders/${id}`);
        if (!res2.ok) return;
        const data = await res2.json().catch(() => null);
        if (!alive) return;
        setOrderFromApi(data?.order || data || null);
      } catch {
        // ignore
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, [API_HOST, lastOrderId, orderStatus]);

  const status = normalizeStatus(socketStatus || orderStatus || "pending");

  useEffect(() => {
    if (status !== "completed" || completionAlertShown.current) return;
    completionAlertShown.current = true;

    Alert.alert("Order Complete", "Your order is complete.", [
      {
        text: "OK",
        onPress: () => {
          clearLastOrderTracking();
          router.replace("/");
        },
      },
    ]);
  }, [clearLastOrderTracking, router, status]);

  const currentIdx = Math.max(0, flow.indexOf(status));
  const liveUi = getLiveUi(status);
  const displayName = customerDisplayName(customerName);
  const serviceType = (() => {
    const raw =
      (pendingOrderMeta?.orderType as any) ||
      (orderFromApi?.orderType as any) ||
      orderType ||
      "takeaway";
    const s = String(raw || "")
      .toLowerCase()
      .trim()
      .replace(/[\s_-]+/g, "");
    if (s === "dinein" || s === "dining") return "dinein";
    if (s === "takeaway" || s === "pickup") return "takeaway";
    return "delivery";
  })();
  const serviceLabel =
    serviceType === "delivery"
      ? "Delivery"
      : serviceType === "dinein"
        ? "Dine In"
        : "Takeaway";
  const serviceIcon =
    serviceType === "delivery"
      ? "bicycle"
      : serviceType === "dinein"
        ? "restaurant"
        : "fast-food";
  const itemsRaw = Array.isArray(orderFromApi?.items)
    ? orderFromApi.items
    : Array.isArray(orderFromApi?.order?.items)
      ? orderFromApi.order.items
      : [];
  const items = itemsRaw
    .map((it: any) => {
      const name = String(it?.dishName || it?.name || it?.title || "Item");
      const portionRaw = String(it?.portionType || it?.portion || "")
        .toLowerCase()
        .trim();
      const portion = portionRaw === "half" ? "Half" : "Full";
      const qtyRaw = Number(it?.quantity ?? it?.qty ?? 1);
      const quantity = Number.isFinite(qtyRaw)
        ? Math.max(1, Math.round(qtyRaw))
        : 1;
      const unitRaw = Number(it?.unitPrice ?? it?.price ?? it?.amount ?? 0);
      const unitPrice = Number.isFinite(unitRaw) ? Math.max(0, unitRaw) : 0;
      const lineRaw = Number(it?.lineTotal);
      const lineTotal = Number.isFinite(lineRaw)
        ? Math.max(0, lineRaw)
        : unitPrice * quantity;
      return { name, portion, quantity, lineTotal };
    })
    .filter((x: any) => x && x.name);

  const subtotalApi = Number(orderFromApi?.subtotal);
  const subtotal = Number.isFinite(subtotalApi)
    ? Math.max(0, subtotalApi)
    : items.reduce((s: number, it: any) => s + Number(it.lineTotal || 0), 0);

  const totalApi = Number(orderFromApi?.totalAmount ?? orderFromApi?.total);
  const total = Number.isFinite(totalApi)
    ? Math.max(0, totalApi)
    : Number(lastOrder?.total ?? 0) || subtotal;

  const paymentMethodRaw = String(
    orderFromApi?.paymentMethod || orderFromApi?.method || "",
  )
    .toLowerCase()
    .trim();
  const paymentMethod =
    paymentMethodRaw === "card"
      ? "Card"
      : serviceType === "takeaway"
        ? "Cash at counter"
        : "Cash";
  const paymentStatusRaw = String(orderFromApi?.paymentStatus || "")
    .toLowerCase()
    .trim();
  const paid = paymentStatusRaw === "paid";
  const orderId = orderIdShort(lastOrderId || orderFromApi?.orderNumber || "");

  return (
    <View style={styles.container}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle="light-content"
      />

      <View style={styles.headerWrapper}>
        <LinearGradient
          colors={["#3B2514", "#5A371F", "#D4AF37"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.header, { paddingTop: STATUSBAR_HEIGHT + 8 }]}
        >
          <View style={styles.sunOrb} />
          <View style={styles.headerTop}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {displayName.charAt(0).toUpperCase() || "H"}
              </Text>
            </View>
            <View style={styles.headerIdentity}>
              <Text style={styles.greeting}>☀️ Good Afternoon</Text>
              <Text style={styles.nameText}>{displayName}</Text>
              <Text style={styles.restaurantText} numberOfLines={1}>
                {orderFromApi?.restaurant?.name ||
                  restaurantName ||
                  "Grand Oceanpark"}
              </Text>
            </View>
            <TouchableOpacity style={styles.toolButton} activeOpacity={0.75}>
              <Ionicons name="restaurant-outline" size={19} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.titleRow}>
            <Text style={styles.title}>Tracking</Text>
            <View style={styles.divider} />
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>Live Tracking</Text>
            <View style={{ flex: 1 }} />
            <View style={styles.servicePill}>
              <Ionicons name={serviceIcon as any} size={13} color="#FFFFFF" />
              <Text style={styles.servicePillText}>{serviceLabel}</Text>
            </View>
          </View>
        </LinearGradient>
        <View style={styles.headerCurve} />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        scrollEnabled={true}
        bounces={false}
      >
        <Text style={styles.sectionTitle}>Live Order Status</Text>

        <View style={styles.statusCard}>
          <View style={[styles.liveUpdate, { backgroundColor: liveUi.color }]}>
            <View style={styles.liveIconBox}>
              <Ionicons
                name={liveUi.icon as any}
                size={25}
                color={liveUi.color}
              />
            </View>
            <View style={styles.liveCopy}>
              <View style={styles.liveLabelRow}>
                <View
                  style={[styles.whiteDot, { backgroundColor: liveUi.dot }]}
                />
                <Text style={styles.liveLabel}>LIVE UPDATE</Text>
              </View>
              <Text style={styles.liveTitle}>{liveTitle(status)}</Text>
              <Text style={styles.liveSub}>{liveSubtitle(status)}</Text>
            </View>
            <View style={styles.etaPill}>
              <Ionicons name="time-outline" size={12} color="#FFFFFF" />
              <Text style={styles.etaText}>15-25 mins</Text>
            </View>
          </View>

          <View style={styles.timeline}>
            <TimelineStep
              title="Order Placed"
              sub="Your order has been received"
              done={currentIdx >= 0}
              active={currentIdx === 0}
              icon="checkmark-circle"
              accent="#4CAF50"
            />
            <TimelineStep
              title="Order Accepted"
              sub="Restaurant is reviewing your order"
              done={currentIdx >= 1}
              active={currentIdx === 1}
              icon="thumbs-up"
              accent="#2196F3"
            />
            <TimelineStep
              title={serviceType === "delivery" ? "On the Way" : "Ready"}
              sub={
                serviceType === "delivery"
                  ? "Driver will bring your order"
                  : "Your order is ready"
              }
              done={currentIdx >= 2}
              active={currentIdx === 2}
              icon={serviceType === "delivery" ? "bicycle" : "bag-check"}
              accent={serviceType === "delivery" ? "#FF7A35" : "#9C27B0"}
            />
            <TimelineStep
              title={serviceType === "delivery" ? "Delivered" : "Completed"}
              sub="Order finished"
              done={currentIdx >= 3}
              active={currentIdx >= 3}
              icon={serviceType === "delivery" ? "home" : "checkmark-done"}
              accent="#4CAF50"
              last
            />
          </View>
        </View>

        <View style={{ height: 14 }} />

        <Text style={styles.detailTitle}>
          {serviceType === "delivery"
            ? "Delivery Details"
            : serviceType === "dinein"
              ? "Table Details"
              : "Pickup Details"}
        </Text>
        <View style={styles.detailCard}>
          <View style={styles.pickupRow}>
            <View style={styles.pickupIconWrap}>
              <Ionicons name="storefront-outline" size={18} color="#7C3AED" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.pickupSmall}>
                {serviceType === "delivery"
                  ? "Delivering from"
                  : serviceType === "dinein"
                    ? "Dining at"
                    : "Pick up from"}
              </Text>
              <Text style={styles.pickupName} numberOfLines={1}>
                {orderFromApi?.restaurant?.name ||
                  restaurantName ||
                  "Restaurant"}
              </Text>
              <Text style={styles.pickupSub} numberOfLines={1}>
                We will notify you when it is ready
              </Text>
            </View>
          </View>
          <View style={styles.orderIdRow}>
            <Text style={styles.orderIdLabel}>Order ID</Text>
            <Text style={styles.orderIdValue}>{orderId}</Text>
          </View>
        </View>

        <Text style={styles.detailTitle}>Order Summary</Text>
        <View style={styles.detailCard}>
          {items.length > 0 ? (
            <View style={styles.summaryRow}>
              <View style={styles.summaryLeft}>
                <View style={styles.summaryIconWrap}>
                  <Ionicons
                    name="fast-food-outline"
                    size={18}
                    color="#111827"
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.summaryItemName} numberOfLines={1}>
                    {items[0].name} ({String(items[0].portion).toUpperCase()})
                  </Text>
                  <View style={styles.summaryMetaRow}>
                    <View style={styles.portionPill}>
                      <Text style={styles.portionText}>{items[0].portion}</Text>
                    </View>
                    <Text style={styles.qtyText}>× {items[0].quantity}</Text>
                  </View>
                </View>
              </View>
              <Text style={styles.summaryPrice}>
                LKR {Number(items[0].lineTotal || 0).toLocaleString("en-LK")}
              </Text>
            </View>
          ) : (
            <Text style={styles.emptySummary}>No items found</Text>
          )}

          <View style={styles.divLine} />
          <View style={styles.totalsRow}>
            <Text style={styles.totalLabel}>Subtotal</Text>
            <Text style={styles.totalValue}>
              LKR {Number(subtotal || 0).toLocaleString("en-LK")}
            </Text>
          </View>
          <View style={styles.divLine} />
          <View style={styles.totalsRow}>
            <Text style={styles.totalPaidLabel}>Total Paid</Text>
            <Text style={styles.totalPaidValue}>
              LKR {Number(total || 0).toLocaleString("en-LK")}
            </Text>
          </View>

          <View style={styles.paymentRow}>
            <View style={styles.paymentLeft}>
              <Ionicons
                name={
                  paymentMethod === "Card" ? "card-outline" : "cash-outline"
                }
                size={18}
                color="#16A34A"
              />
              <Text style={styles.paymentText}>{paymentMethod}</Text>
            </View>
            <View style={styles.paidPill}>
              <View
                style={[
                  styles.paidDot,
                  { backgroundColor: paid ? "#16A34A" : "#F59E0B" },
                ]}
              />
              <Text style={styles.paidText}>{paid ? "Paid" : "Pending"}</Text>
            </View>
          </View>
        </View>

        <View style={{ height: 96 }} />
      </ScrollView>

      <FooterNav />
    </View>
  );
}

function liveTitle(status: string) {
  if (status === "accepted") return "Order Accepted";
  if (status === "ready") return "Ready";
  if (status === "completed") return "Completed";
  if (status === "cancelled") return "Cancelled";
  return "Order Placed";
}

function liveSubtitle(status: string) {
  if (status === "accepted") return "Restaurant accepted your order";
  if (status === "ready") return "Your order is ready";
  if (status === "completed") return "Your order is complete";
  if (status === "cancelled") return "Your order was cancelled";
  return "Your order has been received";
}

function TimelineStep({
  title,
  sub,
  done,
  active,
  icon,
  accent,
  last,
}: {
  title: string;
  sub: string;
  done: boolean;
  active: boolean;
  icon: string;
  accent: string;
  last?: boolean;
}) {
  const markerBg = done ? accent : "#E9E9E9";
  const outerBg = done ? "#FFFFFF" : "#F2F2F2";
  const outerBorder = done ? accent : "#D9D9D9";
  return (
    <View style={styles.stepRow}>
      <View style={styles.stepMarkerCol}>
        <View
          style={[
            styles.stepOuter,
            {
              backgroundColor: outerBg,
              borderColor: outerBorder,
              borderWidth: 1,
            },
            !done && styles.stepOuterPending,
          ]}
        >
          <View
            style={[
              styles.stepInner,
              { backgroundColor: markerBg },
              !done && styles.stepInnerPending,
            ]}
          >
            {done ? (
              <Ionicons name={icon as any} size={12} color="#FFFFFF" />
            ) : null}
          </View>
        </View>
        {!last ? (
          <View
            style={[
              styles.stepLine,
              done && { backgroundColor: `${accent}55` },
            ]}
          />
        ) : null}
      </View>
      <View style={styles.stepBody}>
        <Text style={[styles.stepTitle, !done && styles.stepTitleMuted]}>
          {title}
        </Text>
        <Text style={[styles.stepSub, !done && styles.stepSubMuted]}>
          {sub}
        </Text>
      </View>
      {active ? (
        <View style={[styles.nowPill, { backgroundColor: `${accent}1A` }]}>
          <Text style={[styles.nowText, { color: accent }]}>Now</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: PAGE_BG },
  headerWrapper: { zIndex: 10 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 24,
    overflow: "hidden",
  },
  headerCurve: {
    position: "absolute",
    bottom: -1,
    left: 0,
    right: 0,
    height: 24,
    backgroundColor: PAGE_BG,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  sunOrb: {
    position: "absolute",
    top: -48,
    right: -30,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  headerTop: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
    marginBottom: 14,
  },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 14,
    borderWidth: 1.4,
    borderColor: "rgba(255,255,255,0.6)",
    backgroundColor: "rgba(255,255,255,0.17)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#FFFFFF", fontWeight: "800", fontSize: 20 },
  headerIdentity: { flex: 1, marginLeft: 10 },
  greeting: { color: "rgba(255,255,255,0.85)", fontSize: 12 },
  nameText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 17,
    letterSpacing: -0.3,
  },
  restaurantText: {
    color: "rgba(255,255,255,0.92)",
    fontWeight: "600",
    fontSize: 12,
    marginTop: 3,
  },
  toolButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 15,
  },
  title: { color: "#FFFFFF", fontSize: 17, fontWeight: "900" },
  divider: {
    width: 1,
    height: 16,
    backgroundColor: "rgba(255,255,255,0.4)",
    marginHorizontal: 10,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#40C468",
    marginRight: 6,
  },
  liveText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  servicePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#6555C9",
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  servicePillText: { color: "#FFFFFF", fontSize: 12, fontWeight: "900" },
  scroll: { flex: 1, marginTop: 0 },
  scrollContent: { paddingHorizontal: 13, paddingTop: 10, paddingBottom: 120 },
  successStrip: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    shadowColor: "#F97316",
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 3,
    marginHorizontal: 3,
  },
  successCheck: {
    width: 15,
    height: 15,
    borderRadius: 8,
    backgroundColor: GREEN,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
  },
  successText: { color: "#282828", fontSize: 13, fontWeight: "800" },
  amountPill: {
    backgroundColor: "#FFF0E8",
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
  },
  amountText: { color: ORANGE, fontSize: 12, fontWeight: "900" },
  heroCard: {
    minHeight: 251,
    backgroundColor: "#FFFDFB",
    borderRadius: 23,
    marginTop: 10,
    paddingTop: 48,
    alignItems: "center",
    overflow: "hidden",
  },
  confetti: { position: "absolute", fontSize: 18, opacity: 0.48 },
  confettiLeft: { left: 16, top: 38 },
  confettiRight: { right: 42, top: 67 },
  sparkle: { position: "absolute", fontSize: 15, opacity: 0.5 },
  sparkleLeft: { left: 58, top: 96 },
  sparkleRight: { right: 92, top: 119 },
  confirmRing: {
    width: 82,
    height: 82,
    borderRadius: 41,
    backgroundColor: "#D6F0D9",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmCircle: {
    width: 61,
    height: 61,
    borderRadius: 31,
    backgroundColor: GREEN,
    alignItems: "center",
    justifyContent: "center",
  },
  confirmTitle: {
    marginTop: 20,
    color: "#252525",
    fontSize: 19,
    fontWeight: "900",
  },
  confirmSub: {
    marginTop: 3,
    color: "#9D9D9D",
    fontSize: 12,
    fontWeight: "600",
  },
  orderIdPill: {
    marginTop: 19,
    backgroundColor: "#F8F9FA",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 9,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  orderIdMuted: { color: "#9A9A9A", fontSize: 12, fontWeight: "700" },
  orderIdText: { color: "#1F1F1F", fontSize: 13, fontWeight: "900" },
  sectionTitle: {
    marginTop: 8,
    marginBottom: 8,
    color: "#252525",
    fontSize: 14,
    fontWeight: "900",
  },
  statusCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 14,
    elevation: 2,
  },
  liveUpdate: {
    minHeight: 70,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    overflow: "hidden",
  },
  liveIconBox: {
    width: 52,
    height: 52,
    borderRadius: 17,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
  },
  liveCopy: { flex: 1 },
  liveLabelRow: { flexDirection: "row", alignItems: "center", gap: 5 },
  whiteDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#FFFFFF",
  },
  liveLabel: { color: "#FFFFFF", fontSize: 9, fontWeight: "900" },
  liveTitle: { color: "#FFFFFF", fontSize: 17, fontWeight: "900" },
  liveSub: {
    color: "rgba(255,255,255,0.9)",
    fontSize: 11,
    fontWeight: "600",
    marginTop: 1,
  },
  etaPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    backgroundColor: "rgba(255,255,255,0.22)",
    borderRadius: 13,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  etaText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },
  timeline: { paddingHorizontal: 18, paddingTop: 10, paddingBottom: 20 },
  stepRow: {
    minHeight: 50,
    flexDirection: "row",
    alignItems: "flex-start",
  },
  stepMarkerCol: { alignItems: "center", width: 28 },
  stepOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  stepOuterDone: { backgroundColor: "#DFF4E1" },
  stepOuterPending: {
    backgroundColor: "#F2F2F2",
    borderWidth: 1,
    borderColor: "#D9D9D9",
  },
  stepInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  stepInnerDone: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: GREEN,
  },
  stepInnerPending: { backgroundColor: "#E9E9E9" },
  stepLine: {
    width: 2,
    flex: 1,
    minHeight: 25,
    backgroundColor: "#E5E5E5",
  },
  stepLineDone: { backgroundColor: "#B9E7BE" },
  stepBody: { flex: 1, paddingLeft: 9, paddingBottom: 13 },
  stepTitle: { color: "#262626", fontSize: 13, fontWeight: "900" },
  stepTitleMuted: { color: "#B6B6B6" },
  stepSub: {
    color: "#8B8B8B",
    fontSize: 10.5,
    fontWeight: "600",
    marginTop: 2,
  },
  stepSubMuted: { color: "#C2C2C2" },
  nowPill: {
    backgroundColor: "#EFFBEF",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    marginTop: 2,
  },
  nowText: { color: GREEN, fontSize: 10, fontWeight: "900" },
  detailTitle: {
    marginTop: 10,
    marginBottom: 8,
    color: "#252525",
    fontSize: 14,
    fontWeight: "900",
  },
  detailCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    padding: 14,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 14,
    elevation: 2,
  },
  pickupRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  pickupIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#F3E8FF",
    alignItems: "center",
    justifyContent: "center",
  },
  pickupSmall: { fontSize: 10.5, fontWeight: "700", color: "#9CA3AF" },
  pickupName: { fontSize: 13, fontWeight: "900", color: "#111827" },
  pickupSub: {
    fontSize: 10.5,
    fontWeight: "600",
    color: "#9CA3AF",
    marginTop: 1,
  },
  orderIdRow: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#EEF2F7",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  orderIdLabel: { fontSize: 11, fontWeight: "800", color: "#6B7280" },
  orderIdValue: { fontSize: 12, fontWeight: "900", color: "#111827" },
  summaryRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  summaryLeft: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  summaryIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: "#F3F4F6",
    alignItems: "center",
    justifyContent: "center",
  },
  summaryItemName: { fontSize: 12, fontWeight: "900", color: "#111827" },
  summaryMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  portionPill: {
    backgroundColor: "#F3F4F6",
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  portionText: { fontSize: 10, fontWeight: "800", color: "#111827" },
  qtyText: { fontSize: 11, fontWeight: "800", color: "#6B7280" },
  summaryPrice: { fontSize: 12, fontWeight: "900", color: "#F97316" },
  emptySummary: { fontSize: 12, fontWeight: "800", color: "#9CA3AF" },
  divLine: { height: 1, backgroundColor: "#EEF2F7", marginVertical: 10 },
  totalsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  totalLabel: { fontSize: 12, fontWeight: "800", color: "#6B7280" },
  totalValue: { fontSize: 12, fontWeight: "900", color: "#111827" },
  totalPaidLabel: { fontSize: 13, fontWeight: "900", color: "#111827" },
  totalPaidValue: { fontSize: 16, fontWeight: "900", color: "#F97316" },
  paymentRow: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  paymentLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
  paymentText: { fontSize: 12, fontWeight: "800", color: "#111827" },
  paidPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
    backgroundColor: "#F8FAFC",
  },
  paidDot: { width: 7, height: 7, borderRadius: 4 },
  paidText: { fontSize: 11, fontWeight: "900", color: "#111827" },
});
