import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import FooterNav from "../../components/FooterNav";
import SubHeader from "../../components/SubHeader";
import { useCart } from "../../context/CartContext";

const AppColors = {
  primary: "#3B2514",
  cardBg: "#FFFFFF",
  textDark: "#1C1C2E",
  textMedium: "#6B7280",
  textLight: "#9CA3AF",
  background: "#F8F9FA",
  amber: "#F59E0B",
  blue: "#3B82F6",
  green: "#22C55E",
  red: "#EF4444",
  divider: "#F0F0F0",
};

type TabKey = "pending" | "completed" | "canceled";

type OrderRow = {
  id: string;
  orderNumber: string;
  status: string;
  totalAmount: number;
  restaurantName: string;
  itemsSummary: string;
  createdAt: string;
};

function statusColor(status: string) {
  const s = status.toLowerCase();
  if (CANCELLED.has(s)) return AppColors.red;
  if (COMPLETED.has(s)) return AppColors.green;
  return AppColors.amber;
}

const PENDING = new Set([
  "pending",
  "accepted",
  "preparing",
  "ready",
  "out_for_delivery",
]);
const COMPLETED = new Set(["delivered", "completed", "served"]);
const CANCELLED = new Set(["cancelled", "rejected", "canceled"]);

export default function OrdersScreen() {
  const router = useRouter();
  const { tab: initialTab } = useLocalSearchParams<{ tab: string }>();
  const { restaurantId, API_HOST } = useCart();

  const [tab, setTab] = useState<TabKey>("pending");
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (
      initialTab === "pending" ||
      initialTab === "completed" ||
      initialTab === "canceled"
    ) {
      setTab(initialTab as TabKey);
    }
  }, [initialTab]);

  const loadOrders = useCallback(async () => {
    if (!restaurantId) {
      setError("Restaurant not loaded yet.");
      setLoading(false);
      return;
    }
    try {
      setError(null);
      const token = await AsyncStorage.getItem("customerToken");
      const headers: Record<string, string> = {};
      if (token) headers.Authorization = `Bearer ${token}`;

      const res = await fetch(
        `${API_HOST}/api/orders?tab=${tab}&restaurantId=${encodeURIComponent(restaurantId)}`,
        { headers },
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to load orders");
      }
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch (e: any) {
      setError(e?.message || "Could not load orders");
      setOrders([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [API_HOST, restaurantId, tab]);

  useEffect(() => {
    setLoading(true);
    loadOrders();
  }, [loadOrders]);

  const onRefresh = () => {
    setRefreshing(true);
    loadOrders();
  };

  return (
    <View style={styles.container}>
      <SubHeader title="My Orders" />

      <View style={styles.tabBar}>
        <View style={styles.tabContainer}>
          {(["pending", "completed", "canceled"] as TabKey[]).map((t) => (
            <TouchableOpacity
              key={t}
              style={[styles.tabBtn, tab === t && styles.tabBtnActive]}
              onPress={() => setTab(t)}
            >
              <Text style={[styles.tabTxt, tab === t && styles.tabTxtActive]}>
                {t === "pending"
                  ? "Pending"
                  : t === "completed"
                    ? "Completed"
                    : "Canceled"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color={AppColors.primary} />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        >
          {error ? (
            <Text style={styles.errorTxt}>{error}</Text>
          ) : orders.length === 0 ? (
            <Text style={styles.emptyTxt}>No {tab} orders yet.</Text>
          ) : (
            orders.map((o) => (
              <TouchableOpacity
                key={o.id}
                style={styles.card}
                activeOpacity={0.85}
                onPress={() => router.push("/track")}
              >
                <View style={styles.cardTop}>
                  <Text style={styles.orderId}>
                    #{o.orderNumber || o.id.slice(-6).toUpperCase()}
                  </Text>
                  <View
                    style={[
                      styles.statusPill,
                      { backgroundColor: statusColor(o.status) + "22" },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusTxt,
                        { color: statusColor(o.status) },
                      ]}
                    >
                      {o.status}
                    </Text>
                  </View>
                </View>
                <Text style={styles.restName}>{o.restaurantName}</Text>
                <Text style={styles.itemsTxt} numberOfLines={2}>
                  {o.itemsSummary || "—"}
                </Text>
                <View style={styles.cardBottom}>
                  <Text style={styles.totalTxt}>
                    LKR {Number(o.totalAmount || 0).toLocaleString()}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={14}
                    color={AppColors.textLight}
                  />
                </View>
              </TouchableOpacity>
            ))
          )}
          <View style={{ height: 100 }} />
        </ScrollView>
      )}

      <FooterNav />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: AppColors.background },
  tabBar: { paddingHorizontal: 18, paddingBottom: 8 },
  tabContainer: {
    flexDirection: "row",
    backgroundColor: "#EEE",
    borderRadius: 12,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 10,
  },
  tabBtnActive: { backgroundColor: "#FFF" },
  tabTxt: { fontSize: 13, fontWeight: "600", color: AppColors.textLight },
  tabTxtActive: { color: AppColors.primary },
  scroll: { flex: 1 },
  scrollContent: { padding: 18, paddingBottom: 110 },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  card: {
    backgroundColor: AppColors.cardBg,
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  orderId: { fontSize: 15, fontWeight: "800", color: AppColors.textDark },
  statusPill: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  statusTxt: { fontSize: 11, fontWeight: "700", textTransform: "capitalize" },
  restName: {
    fontSize: 13,
    fontWeight: "600",
    color: AppColors.textMedium,
    marginBottom: 4,
  },
  itemsTxt: { fontSize: 12, color: AppColors.textLight, marginBottom: 10 },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  totalTxt: { fontSize: 15, fontWeight: "800", color: AppColors.primary },
  emptyTxt: {
    textAlign: "center",
    color: AppColors.textLight,
    marginTop: 40,
    fontSize: 14,
  },
  errorTxt: {
    textAlign: "center",
    color: AppColors.red,
    marginTop: 20,
    fontSize: 14,
  },
});
