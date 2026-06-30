// screens/HomeScreen.tsx

import { Ionicons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    Alert,
    Animated,
    Dimensions,
    Image,
    Linking,
    Platform,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import FooterNav from "../components/FooterNav";
import { customerDisplayName } from "../constants/headerDisplay";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const STATUSBAR_HEIGHT =
  StatusBar.currentHeight || (Platform.OS === "ios" ? 44 : 0);

// ─── Types ────────────────────────────────────────────────────────
type OrderType = "delivery" | "takeaway" | "dinein";

interface Category {
  id: string;
  slug?: string;
  name: string;
  emoji: string;
  gradient: string[];
  itemCount: number;
  /** Admin-uploaded or absolute URL */
  image?: string | null;
  /** Cache-bust when admin re-uploads category image */
  updatedAt?: number;
}

/** Home category strip: 5 circular tiles per row (reference UI) */
const CATEGORY_COLS = 5;
const CATEGORY_GAP = 8;
const CATEGORY_H_PAD = 20;
const categoryTileWidth =
  (SCREEN_WIDTH - CATEGORY_H_PAD * 2 - CATEGORY_GAP * (CATEGORY_COLS - 1)) /
  CATEGORY_COLS;

const HOME_CATEGORY_IMAGES = [
  require("../assets/homecategories/1.png"),
  require("../assets/homecategories/2.png"),
  require("../assets/homecategories/3.png"),
  require("../assets/homecategories/4.png"),
  require("../assets/homecategories/5.png"),
  require("../assets/homecategories/6.png"),
  require("../assets/homecategories/7.png"),
  require("../assets/homecategories/8.png"),
];

/** Stock photos when `category.image` is empty — keyword match on slug + name */
const CATEGORY_STOCK: { keys: string[]; uri: string }[] = [
  {
    keys: ["rice", "curry", "bath"],
    uri: "https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?w=400&q=80",
  },
  {
    keys: ["burger"],
    uri: "https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80",
  },
  {
    keys: ["shawarma", "wrap"],
    uri: "https://images.unsplash.com/photo-1529006557810-274b9b2fc783?w=400&q=80",
  },
  {
    keys: ["dessert", "sweet", "cake"],
    uri: "https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&q=80",
  },
  {
    keys: ["beverage", "drink", "juice", "tea"],
    uri: "https://images.unsplash.com/photo-1556679343-c7306c19756b?w=400&q=80",
  },
  {
    keys: ["chinese"],
    uri: "https://images.unsplash.com/photo-1525755662778-ce_fdccc6e237?w=400&q=80",
  },
  {
    keys: ["indian"],
    uri: "https://images.unsplash.com/photo-1585937421612-70a008356f36?w=400&q=80",
  },
  {
    keys: ["kottu", "kotthu"],
    uri: "https://images.unsplash.com/photo-1626082927389-6cd097cdc6ec?w=400&q=80",
  },
  {
    keys: ["pizza"],
    uri: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&q=80",
  },
  {
    keys: ["short", "snack", "bite"],
    uri: "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=400&q=80",
  },
];

/** Admin-uploaded category image only (restaurant panel) */
function resolveAdminCategoryImageUri(
  cat: Category,
  apiBase: string,
): string | null {
  const raw = (cat.image || "").trim();
  if (!raw) return null;
  const v = cat.updatedAt ? `?v=${cat.updatedAt}` : "";
  if (/^https?:\/\//i.test(raw)) return `${raw}${v}`;
  const base = apiBase.replace(/\/$/, "");
  const path = `${base}${raw.startsWith("/") ? "" : "/"}${raw}`;
  return `${path}${v}`;
}

function resolveStockCategoryImageUri(cat: Category): string | null {
  const hay = `${cat.slug || ""} ${cat.name || ""}`.toLowerCase();
  for (const row of CATEGORY_STOCK) {
    if (row.keys.some((k) => hay.includes(k))) return row.uri;
  }
  return null;
}

/** Prefer admin image; otherwise keyword stock photos */
function resolveCategoryImageUri(
  cat: Category,
  apiBase: string,
): string | null {
  return (
    resolveAdminCategoryImageUri(cat, apiBase) ||
    resolveStockCategoryImageUri(cat)
  );
}

interface Banner {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  emoji: string;
  gradient: string[];
  discount?: string;
  /** Stock photo behind text (demo / marketing) */
  imageUrl?: string;
}

interface SpecialOffer {
  id: string;
  title: string;
  subtitle: string;
  originalPrice: number;
  offerPrice: number;
  emoji: string;
  /** 2–3 hex stops for a bright multi-colour card */
  gradient: string[];
  badge: string;
  validUntil: string;
}

interface PopularItem {
  id: string;
  menuCode?: string;
  name: string;
  description: string;
  price: number;
  rating: number;
  reviewCount: number;
  totalOrders?: number;
  emoji: string;
  isSpicy?: boolean;
  isVeg?: boolean;
  isPopular?: boolean;
  prepTime: number;
  image?: string;
  /** When true, tapping opens menu instead of dish (placeholder rows) */
  skipDetail?: boolean;
}

// ─── Mock Data ─────────────────────────────────────────────────────
const BANNERS: Banner[] = [
  {
    id: "1",
    title: "Grand Weekend",
    subtitle: "50% OFF on Large Pizzas",
    badge: "⏰ Limited Time",
    emoji: "🍕",
    gradient: ["#3B2514", "#5A371F"],
    discount: "50%",
    imageUrl:
      "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=1200&q=80",
  },
  {
    id: "2",
    title: "Oceanpark Deals",
    subtitle: "Free delivery over LKR 2,500",
    badge: "🚀 Today Only",
    emoji: "🛵",
    gradient: ["#5A371F", "#D4AF37"],
    discount: "FREE",
    imageUrl:
      "https://images.unsplash.com/photo-1526367790999-0150786686a2?w=1200&q=80",
  },
  {
    id: "3",
    title: "Chef's Specials",
    subtitle: "Freshly made signature dishes",
    badge: "✨ Just Added",
    emoji: "✨",
    gradient: ["#2A1A0E", "#3B2514"],
    discount: "NEW",
    imageUrl:
      "https://images.unsplash.com/photo-1544025162-d76694265947?w=1200&q=80",
  },
];

/** When API returns no popular dishes, show these placeholders */
const FALLBACK_CATEGORIES: Category[] = [
  {
    id: "c1",
    name: "Breakfast",
    emoji: "🥞",
    gradient: ["#3B2514", "#5A371F"],
    itemCount: 12,
  },
  {
    id: "c2",
    name: "Main Meals",
    emoji: "🍛",
    gradient: ["#5A371F", "#D4AF37"],
    itemCount: 25,
  },
  {
    id: "c3",
    name: "Kottu",
    emoji: "🥘",
    gradient: ["#2A1A0E", "#3B2514"],
    itemCount: 8,
  },
  {
    id: "c4",
    name: "Appetizers & Snacks",
    emoji: "🍗",
    gradient: ["#3B2514", "#D4AF37"],
    itemCount: 15,
  },
  {
    id: "c5",
    name: "Drinks",
    emoji: "🥤",
    gradient: ["#5A371F", "#3B2514"],
    itemCount: 10,
  },
  {
    id: "c6",
    name: "Tea & Coffee",
    emoji: "☕",
    gradient: ["#D4AF37", "#5A371F"],
    itemCount: 6,
  },
  {
    id: "c7",
    name: "Ice Cream",
    emoji: "🍨",
    gradient: ["#3B2514", "#2A1A0E"],
    itemCount: 12,
  },
  {
    id: "c8",
    name: "Desserts",
    emoji: "🍰",
    gradient: ["#5A371F", "#D4AF37"],
    itemCount: 9,
  },
];

const FALLBACK_POPULAR: PopularItem[] = [
  {
    id: "demo-1",
    name: "Egg Fried Rice",
    description: "Fragrant basmati rice with eggs, leeks & carrots.",
    price: 850,
    rating: 4.9,
    reviewCount: 124,
    emoji: "🍚",
    prepTime: 15,
    isPopular: true,
    skipDetail: true,
    image:
      "https://images.unsplash.com/photo-1588166524941-3bf61a9c41db?w=800&q=80",
  },
  {
    id: "demo-2",
    name: "Seafood Kottu",
    description: "Chopped roti with calamari, prawns & fish.",
    price: 1450,
    rating: 4.8,
    reviewCount: 89,
    emoji: "🥘",
    prepTime: 18,
    isPopular: true,
    skipDetail: true,
    image:
      "https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=800&q=80",
  },
  {
    id: "demo-3",
    name: "Pizza Margherita",
    description: "Fresh tomato sauce, mozzarella & basil.",
    price: 1850,
    rating: 4.9,
    reviewCount: 210,
    emoji: "🍕",
    prepTime: 15,
    isPopular: true,
    skipDetail: true,
    image:
      "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80",
  },
  {
    id: "demo-4",
    name: "BBQ Chicken Pizza",
    description: "Smoky BBQ chicken, onions & bell peppers.",
    price: 2450,
    rating: 4.7,
    reviewCount: 56,
    emoji: "�",
    prepTime: 18,
    isPopular: true,
    skipDetail: true,
    image:
      "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=800&q=80",
  },
  {
    id: "demo-5",
    name: "Mixed Grill",
    description: "Steak, chicken, sausage & egg with chips.",
    price: 3200,
    rating: 4.9,
    reviewCount: 72,
    emoji: "🥩",
    prepTime: 25,
    isPopular: true,
    skipDetail: true,
    image:
      "https://images.unsplash.com/photo-1544025162-d76694265947?w=800&q=80",
  },
];

const hasUploadedPopularImage = (item: PopularItem): boolean => {
  const raw = String(item.image || "").trim();
  return raw.length > 0;
};

function resolveRemoteImage(raw: string | null | undefined, apiBase: string): string {
  const value = String(raw || "").trim();
  if (!value) return "";
  if (/^https?:\/\//i.test(value)) return value;
  return `${apiBase.replace(/\/$/, "")}${value.startsWith("/") ? "" : "/"}${value}`;
}

const SPECIAL_OFFERS: SpecialOffer[] = [
  {
    id: "1",
    title: "Combo Deal",
    subtitle: "Egg Rice + Chicken Devilled",
    originalPrice: 2300,
    offerPrice: 1900,
    emoji: "🍱",
    gradient: ["#3B2514", "#5A371F", "#D4AF37"],
    badge: "Save 17%",
    validUntil: "2h 30m",
  },
  {
    id: "2",
    title: "Family Feast",
    subtitle: "Large Pizza + Wings + Drinks",
    originalPrice: 4200,
    offerPrice: 3560,
    emoji: "🍕",
    gradient: ["#5A371F", "#D4AF37", "#3B2514"],
    badge: "Best Value",
    validUntil: "5h 00m",
  },
  {
    id: "3",
    title: "Lunch Special",
    subtitle: "Rice & Curry (12-3pm)",
    originalPrice: 1200,
    offerPrice: 850,
    emoji: "🍛",
    gradient: ["#2A1A0E", "#3B2514", "#5A371F"],
    badge: "Save 29%",
    validUntil: "1h 45m",
  },
];

// ─── Greeting helper ───────────────────────────────────────────────
const getGreeting = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { text: "Good Morning", icon: "☀️" };
  if (h >= 12 && h < 17) return { text: "Good Afternoon", icon: "🌤️" };
  if (h >= 17 && h < 21) return { text: "Good Evening", icon: "🌆" };
  return { text: "Good Night", icon: "🌙" };
};

// ─── Floating Circle ──────────────────────────────────────────────
const FloatingCircle = ({
  size,
  style,
  delay,
}: {
  size: number;
  style: any;
  delay: number;
}) => {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 1,
          duration: 4000,
          delay,
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: 4000,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, []);
  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -18],
  });
  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: "rgba(255,255,255,1)",
          transform: [{ translateY }],
        },
        style,
      ]}
    />
  );
};

// ══════════════════════════════════════════════════════════════════
// ─── HEADER ───────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════
const ORDER_TYPE_OPTIONS: {
  key: OrderType;
  emoji: string;
  label: string;
  short: string;
}[] = [
  { key: "delivery", emoji: "🛵", label: "Delivery", short: "Delivery" },
  { key: "takeaway", emoji: "🥡", label: "Takeaway", short: "Takeaway" },
  { key: "dinein", emoji: "🍽️", label: "Dine-In", short: "Dine-In" },
];

const HomeHeader = ({
  customerName,
  restaurantName,
  orderType,
  setOrderType,
  cartCount,
  onRestaurantPress,
  onCartPress,
  onNotificationPress,
  onProfilePress,
  headerAnim,
  showProfileMenu,
  setShowProfileMenu,
  onLogout,
}: {
  customerName: string;
  restaurantName: string;
  orderType: OrderType;
  setOrderType: (t: OrderType) => void;
  cartCount: number;
  onRestaurantPress: () => void;
  onCartPress: () => void;
  onNotificationPress: () => void;
  onProfilePress: () => void;
  headerAnim: Animated.Value;
  showProfileMenu: boolean;
  setShowProfileMenu: (v: boolean) => void;
  onLogout: () => void;
}) => {
  // keep greeting "live" without needing parent rerenders
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 60 * 1000);
    return () => clearInterval(t);
  }, []);
  const greeting = getGreeting();
  const router = useRouter();

  const translateY = headerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-80, 0],
  });

  const titleName = customerDisplayName(customerName);
  const initial = titleName.charAt(0).toUpperCase();

  return (
    <Animated.View
      style={[
        styles.headerWrapper,
        { opacity: headerAnim, transform: [{ translateY }] },
      ]}
    >
      <LinearGradient
        colors={["#3B2514", "#5A371F", "#D4AF37"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        {/* Floating decorative circles */}
        <FloatingCircle
          size={180}
          style={{ top: -60, right: -50, opacity: 0.1 }}
          delay={0}
        />
        <FloatingCircle
          size={100}
          style={{ top: 40, left: -30, opacity: 0.08 }}
          delay={1200}
        />
        <FloatingCircle
          size={60}
          style={{ bottom: 30, right: 90, opacity: 0.12 }}
          delay={600}
        />
        <FloatingCircle
          size={45}
          style={{ top: 25, right: 130, opacity: 0.07 }}
          delay={1800}
        />

        <View style={{ height: STATUSBAR_HEIGHT }} />

        {/* ── TOP ROW ── */}
        <View style={styles.headerTopRow}>
          {/* LEFT: Profile icon + Customer name */}
          <TouchableOpacity
            style={styles.profileArea}
            onPress={() => setShowProfileMenu(!showProfileMenu)}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={["rgba(255,255,255,0.35)", "rgba(255,255,255,0.2)"]}
              style={styles.profileAvatar}
            >
              <Text style={styles.profileInitial}>{initial}</Text>
            </LinearGradient>

            <View style={styles.profileNameArea}>
              <View style={styles.greetingSmallRow}>
                <Text style={styles.greetingSmallIcon}>{greeting.icon}</Text>
                <Text style={styles.greetingSmallText}>{greeting.text}</Text>
              </View>
              <View style={{ flexDirection: "row", alignItems: "center" }}>
                <Text style={styles.profileName} numberOfLines={1}>
                  {titleName}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={14}
                  color="#FFF"
                  style={{ marginLeft: 4 }}
                />
              </View>
              <Text style={styles.headerRestaurantSub} numberOfLines={1}>
                {restaurantName}
              </Text>
            </View>
          </TouchableOpacity>

          {/* RIGHT: Status Icons */}
          <View style={styles.headerRightArea}>
            <View style={styles.iconsRow}>
              <TouchableOpacity
                style={styles.iconBtn}
                onPress={onNotificationPress}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="notifications-outline"
                  size={21}
                  color="#FFFFFF"
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.iconBtn}
                onPress={onCartPress}
                activeOpacity={0.8}
              >
                <Ionicons name="cart-outline" size={21} color="#FFFFFF" />
                {cartCount > 0 && (
                  <View style={styles.cartBadge}>
                    <Text style={styles.cartBadgeText}>{cartCount}</Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* PROFILE DROPDOWN MENU */}
        {showProfileMenu && (
          <View style={styles.profileDropdown}>
            <TouchableOpacity
              style={styles.dropdownItem}
              onPress={() => {
                setShowProfileMenu(false);
                router.push("/orders");
              }}
            >
              <Ionicons name="receipt-outline" size={18} color="#2d3436" />
              <Text style={styles.dropdownText}>My Orders</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.dropdownItem}
              onPress={() => {
                setShowProfileMenu(false);
                router.push("/profile");
              }}
            >
              <Ionicons name="person-outline" size={18} color="#2d3436" />
              <Text style={styles.dropdownText}>Profile Settings</Text>
            </TouchableOpacity>
            <View style={styles.dropdownDivider} />
            <TouchableOpacity
              style={[styles.dropdownItem, { marginBottom: 0 }]}
              onPress={() => {
                setShowProfileMenu(false);
                onLogout();
                router.replace("/");
              }}
            >
              <Ionicons name="log-out-outline" size={18} color="#FF5252" />
              <Text style={[styles.dropdownText, { color: "#FF5252" }]}>
                Logout
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ── ORDER TYPE (compact chips, same accent as dine-in) ── */}
        <View style={styles.orderTypeChipsWrap}>
          {ORDER_TYPE_OPTIONS.map((opt) => {
            const active = orderType === opt.key;
            return (
              <TouchableOpacity
                key={opt.key}
                activeOpacity={0.85}
                onPress={() => setOrderType(opt.key)}
                style={[
                  styles.orderTypeChip,
                  active && styles.orderTypeChipActive,
                ]}
              >
                {active ? (
                  <LinearGradient
                    colors={["#FFFFFF", "#FFF5F0"]}
                    style={styles.orderTypeChipGrad}
                  >
                    <Text style={styles.orderTypeChipEmoji}>{opt.emoji}</Text>
                    <Text style={styles.orderTypeChipLabelActive}>
                      {opt.short}
                    </Text>
                  </LinearGradient>
                ) : (
                  <View style={styles.orderTypeChipInnerMuted}>
                    <Text style={styles.orderTypeChipEmojiMuted}>
                      {opt.emoji}
                    </Text>
                    <Text style={styles.orderTypeChipLabelMuted}>
                      {opt.short}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
        <Text style={styles.orderTypeSubHint} numberOfLines={1}>
          {orderType === "delivery"
            ? "Delivering to your address"
            : orderType === "takeaway"
              ? "Pick up at restaurant"
              : "Order at your table"}
        </Text>

        {/* ── SEARCH BAR ── */}
        <TouchableOpacity style={styles.searchBar} activeOpacity={0.85}>
          <Ionicons name="search-outline" size={20} color="#9E9E9E" />
          <Text style={styles.searchPlaceholder}>
            Search your favourite dish...
          </Text>
          <View style={styles.searchMicBtn}>
            <Ionicons name="mic-outline" size={17} color="#D4AF37" />
          </View>
        </TouchableOpacity>

        <View style={{ height: 8 }} />
      </LinearGradient>

      {/* Bottom curve */}
      <View style={styles.headerCurve} />
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════

// DINE-IN QR MODAL REMOVED - Using /dinein/scan screen instead

// ─── DINE-IN QR SCAN BANNER ───────────────────────────────────────
// ══════════════════════════════════════════════════════════════════
const DineInScanBanner = ({
  tableNumber,
  onScan,
  bannerAnim,
}: {
  tableNumber?: number;
  onScan: () => void;
  bannerAnim: Animated.Value;
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const scanLineAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.06,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 1600,
          useNativeDriver: false,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 1600,
          useNativeDriver: false,
        }),
      ]),
    ).start();
  }, []);

  const translateY = bannerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [40, 0],
  });

  return (
    <Animated.View
      style={[
        styles.dineInBannerOuter,
        { opacity: bannerAnim, transform: [{ translateY }] },
      ]}
    >
      <LinearGradient
        colors={["#0D1B2A", "#1B2A3B", "#203A43"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.dineInBanner}
      >
        {/* BG decorations */}
        <View style={styles.dineInBgBlob1} />
        <View style={styles.dineInBgBlob2} />

        {/* ── Left content ── */}
        <View style={styles.dineInLeft}>
          {tableNumber ? (
            <>
              {/* Connected status */}
              <View style={styles.dineInConnectedRow}>
                <View style={styles.dineInConnectedDot} />
                <Text style={styles.dineInConnectedText}>Table Connected</Text>
              </View>

              {/* Table number */}
              <Text style={styles.dineInTableTitle}>Table {tableNumber}</Text>
              <Text style={styles.dineInTableSub}>
                Dine-In Order • Ready to order
              </Text>
            </>
          ) : (
            <>
              <Text style={styles.dineInNoTableTitle}>Dine-In Order?</Text>
              <Text style={styles.dineInNoTableSub}>
                Scan table QR code to{"\n"}start your order
              </Text>
            </>
          )}

          {/* Scan button */}
          <TouchableOpacity
            onPress={onScan}
            activeOpacity={0.85}
            style={styles.dineInScanBtnWrapper}
          >
            <LinearGradient
              colors={["#11998e", "#38ef7d"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.dineInScanBtnGrad}
            >
              <Ionicons name="qr-code-outline" size={15} color="#FFFFFF" />
              <Text style={styles.dineInScanBtnText}>
                {tableNumber ? "Scan New Table" : "Scan QR Code"}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* ── Right: QR Visual ── */}
        <View style={styles.dineInRight}>
          <Animated.View
            style={[styles.dineInQRBox, { transform: [{ scale: pulseAnim }] }]}
          >
            {/* Corner markers */}
            <View style={[styles.qrCorner, styles.qrCornerTL]} />
            <View style={[styles.qrCorner, styles.qrCornerTR]} />
            <View style={[styles.qrCorner, styles.qrCornerBL]} />
            <View style={[styles.qrCorner, styles.qrCornerBR]} />

            {/* QR dots grid */}
            <View style={styles.qrDotsGrid}>
              {[...Array(16)].map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.qrDot,
                    {
                      opacity: [0, 3, 5, 7, 10, 12, 14].includes(i)
                        ? 0.9
                        : 0.25,
                      borderRadius: [1, 4, 9, 11].includes(i) ? 3 : 1,
                    },
                  ]}
                />
              ))}
            </View>

            {/* Animated scan line */}
            <Animated.View
              style={[
                styles.qrScanLine,
                {
                  top: scanLineAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: ["8%", "82%"],
                  }),
                },
              ]}
            />
          </Animated.View>

          {/* Table number badge under QR */}
          {tableNumber && (
            <View style={styles.dineInTableBadge}>
              <Text style={styles.dineInTableBadgeNum}>{tableNumber}</Text>
            </View>
          )}
        </View>
      </LinearGradient>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// ─── BANNER CAROUSEL ──────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════
// ─── Dot Sub-component ───
const Dot = ({ active }: { active: boolean }) => {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(anim, {
      toValue: active ? 1 : 0,
      duration: 250,
      useNativeDriver: false,
    }).start();
  }, [active]);

  return (
    <Animated.View
      style={[
        styles.dot,
        {
          width: anim.interpolate({
            inputRange: [0, 1],
            outputRange: [8, 24],
          }),
          backgroundColor: anim.interpolate({
            inputRange: [0, 1],
            outputRange: ["#E0E0E0", "#D4AF37"],
          }),
        },
      ]}
    />
  );
};

const BannerCarousel = ({ banners }: { banners: Banner[] }) => {
  const scrollRef = useRef<ScrollView>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const imageBanners = banners.filter((banner) => !!banner.imageUrl);

  useEffect(() => {
    if (imageBanners.length <= 1) return;
    const timer = setInterval(() => {
      const next = (activeIndex + 1) % imageBanners.length;
      scrollRef.current?.scrollTo({
        x: next * (SCREEN_WIDTH - 40),
        animated: true,
      });
      setActiveIndex(next);
    }, 4000);
    return () => clearInterval(timer);
  }, [activeIndex, imageBanners.length]);

  if (imageBanners.length === 0) return null;

  return (
    <View style={styles.carouselSection}>
      <ScrollView
        ref={scrollRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        snapToInterval={SCREEN_WIDTH - 40}
        decelerationRate="fast"
        onMomentumScrollEnd={(e) => {
          const index = Math.round(
            e.nativeEvent.contentOffset.x / (SCREEN_WIDTH - 40),
          );
          setActiveIndex(index);
        }}
      >
        {imageBanners.map((banner) => (
          <TouchableOpacity
            key={banner.id}
            activeOpacity={0.92}
            style={styles.bannerCard}
          >
            <View style={styles.bannerGradient}>
              <Image
                source={{ uri: String(banner.imageUrl) }}
                style={StyleSheet.absoluteFillObject}
                resizeMode="cover"
              />
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Dots */}
      <View style={styles.dotsRow}>
        {imageBanners.map((_, i) => (
          <Dot key={i} active={i === activeIndex} />
        ))}
      </View>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════
// ─── SECTION HEADER ───────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════
const SectionHeader = ({
  title,
  emoji,
  onViewAll,
}: {
  title: string;
  emoji?: string;
  onViewAll?: () => void;
}) => (
  <View style={styles.sectionHeader}>
    <View style={styles.sectionHeaderLeft}>
      <Text style={styles.sectionTitle}>{title}</Text>
    </View>
    {onViewAll && (
      <TouchableOpacity
        onPress={onViewAll}
        activeOpacity={0.7}
        style={styles.viewAllBtn}
      >
        <Text style={styles.viewAllText}>View All</Text>
        <Ionicons name="chevron-forward" size={15} color="#D4AF37" />
      </TouchableOpacity>
    )}
  </View>
);

// ══════════════════════════════════════════════════════════════════
// ─── CATEGORY GRID (circular photos, 5 per row — home reference UI) ─
// ══════════════════════════════════════════════════════════════════
const CategoryItem = ({
  cat,
  onPress,
  apiBase,
  index,
}: {
  cat: Category;
  onPress: (cat: Category) => void;
  apiBase: string;
  index: number;
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const localImage = HOME_CATEGORY_IMAGES[index];
  const adminUri = resolveAdminCategoryImageUri(cat, apiBase);
  const stockUri = resolveStockCategoryImageUri(cat);
  const [imageFailed, setImageFailed] = useState(false);

  useEffect(() => {
    setImageFailed(false);
  }, [cat.id, index, adminUri, stockUri]);

  const fallbackUri = adminUri || stockUri || "";
  const imageSource = !localImage || imageFailed
    ? fallbackUri
      ? { uri: fallbackUri }
      : null
    : localImage;
  const circle = categoryTileWidth;

  const handlePress = () => {
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.94,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 5,
        useNativeDriver: true,
      }),
    ]).start();
    onPress(cat);
  };

  const marginRight =
    index % CATEGORY_COLS < CATEGORY_COLS - 1 ? CATEGORY_GAP : 0;

  return (
    <Animated.View
      style={[
        styles.categoryItemOuter,
        {
          width: categoryTileWidth,
          marginRight,
          transform: [{ scale: scaleAnim }],
        },
      ]}
    >
      <TouchableOpacity
        onPress={handlePress}
        activeOpacity={0.85}
        style={styles.categoryItem}
      >
        <View
          style={[
            styles.categoryCircleShadow,
            { width: circle, height: circle, borderRadius: circle / 2 },
          ]}
        >
          {imageSource ? (
            <ExpoImage
              source={imageSource}
              style={{
                width: circle,
                height: circle,
                borderRadius: circle / 2,
              }}
              contentFit="cover"
              contentPosition="center"
              cachePolicy="none"
              transition={180}
              recyclingKey={`cat-${cat.id}-${index}-${imageFailed ? fallbackUri : "home-category"}`}
              onError={() => setImageFailed(true)}
            />
          ) : (
            <LinearGradient
              colors={cat.gradient as [string, string]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: circle,
                height: circle,
                borderRadius: circle / 2,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={styles.categoryEmojiLarge}>{cat.emoji}</Text>
            </LinearGradient>
          )}
        </View>
        <Text
          style={styles.categoryNamePhoto}
          numberOfLines={1}
          ellipsizeMode="tail"
        >
          {cat.name}
        </Text>
      </TouchableOpacity>
    </Animated.View>
  );
};

const CategoryGrid = ({
  categories,
  onPress,
  apiBase,
}: {
  categories: Category[];
  onPress: (cat: Category) => void;
  apiBase: string;
}) => {
  if (!categories.length) return null;
  return (
    <View style={styles.categoryGrid}>
      {categories.map((cat, index) => (
        <CategoryItem
          key={cat.id}
          cat={cat}
          index={index}
          apiBase={apiBase}
          onPress={onPress}
        />
      ))}
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════
// ─── SPECIAL OFFERS (equal height cards) ──────────────────────────
// ══════════════════════════════════════════════════════════════════
const OFFER_CARD_HEIGHT = 150;

const SpecialOffersRow = ({
  offers,
  onPress,
}: {
  offers: SpecialOffer[];
  onPress: (offer: SpecialOffer) => void;
}) => {
  const CARD_WIDTH = 220 + 12;

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.offersScroll}
      decelerationRate="fast"
      snapToInterval={CARD_WIDTH}
      pagingEnabled={false}
    >
      {offers.map((offer) => (
        <TouchableOpacity
          key={offer.id}
          onPress={() => onPress(offer)}
          activeOpacity={0.88}
          style={styles.offerCardWrapper}
        >
          <View style={[styles.offerCard, { height: OFFER_CARD_HEIGHT }]}>
            <LinearGradient
              colors={offer.gradient as any}
              locations={offer.gradient.length >= 3 ? [0, 0.48, 1] : undefined}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={StyleSheet.absoluteFillObject}
            />
            <View style={styles.offerBgCircle} />
            <View style={styles.offerLeftFull}>
              <View style={styles.offerBadgePill}>
                <Text style={styles.offerBadgeText}>{offer.badge}</Text>
              </View>
              <Text style={styles.offerTitle} numberOfLines={2}>
                {offer.title}
              </Text>
              <Text style={styles.offerSubtitle} numberOfLines={2}>
                {offer.subtitle}
              </Text>
              <View style={styles.offerPriceRow}>
                <Text style={styles.offerNewPrice}>
                  {offer.offerPrice === 0
                    ? "FREE"
                    : `LKR ${offer.offerPrice.toLocaleString()}`}
                </Text>
                <Text style={styles.offerOldPrice}>
                  {offer.originalPrice > 0
                    ? offer.originalPrice.toLocaleString()
                    : ""}
                </Text>
              </View>
              <View style={styles.offerTimerRow}>
                <Ionicons
                  name="time-outline"
                  size={11}
                  color="rgba(255,255,255,0.9)"
                />
                <Text style={styles.offerTimerText}>
                  {offer.validUntil} left
                </Text>
              </View>
            </View>
          </View>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
};

// ══════════════════════════════════════════════════════════════════
// ─── POPULAR ITEM CARD ────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════
const PopularItemCard = ({
  item,
  onAdd,
  onPress,
  apiBase,
}: {
  item: PopularItem;
  onAdd: (item: PopularItem) => void;
  onPress: (item: PopularItem) => void;
  apiBase: string;
}) => {
  const [qty, setQty] = useState(0);
  const addBtnScale = useRef(new Animated.Value(1)).current;
  const popularCount = Number(item.totalOrders || item.reviewCount || 0);

  // Emoji background colors
  const emojiColors: Record<string, string[]> = {
    "🍚": ["#FFF9F0", "#FFE8C2"],
    "🥘": ["#FFF0F0", "#FFD6D6"],
    "🍕": ["#FFF8F0", "#FFE5C2"],
    "🍜": ["#FFFFF0", "#FFFEC2"],
    "🍤": ["#F0F8FF", "#C2DEFF"],
    "🍔": ["#F5F0E8", "#E8D5B0"],
  };
  const bgColors = emojiColors[item.emoji] || ["#F8F5FF", "#E8E0FF"];

  const handleAdd = () => {
    Animated.sequence([
      Animated.timing(addBtnScale, {
        toValue: 0.82,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.spring(addBtnScale, {
        toValue: 1,
        friction: 4,
        useNativeDriver: true,
      }),
    ]).start();
    setQty((q) => q + 1);
    onAdd(item);
  };

  const handleMinus = () => {
    if (qty > 0) setQty((q) => q - 1);
  };

  return (
    <View style={styles.popularCard}>
      <TouchableOpacity onPress={() => onPress(item)} activeOpacity={0.9}>
        {/* ── Full Image / Emoji Area ── */}
        <LinearGradient
          colors={bgColors as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.popularImageFull}
        >
          {/* Image / Emoji */}
          <View style={styles.popularImgBgCircle} />
          {item.image ? (
            <Image
              source={{
                uri: item.image.startsWith("http")
                  ? item.image
                  : `${apiBase.replace(/\/$/, "")}${item.image.startsWith("/") ? "" : "/"}${item.image}`,
              }}
              style={styles.popularCardImgReal}
              resizeMode="cover"
            />
          ) : (
            <Text style={styles.popularEmojiLarge}>{item.emoji}</Text>
          )}

          {/* Badges top-left */}
          <View style={styles.popularTopBadges}>
            <View style={styles.popularOrderBadge}>
              <Text style={styles.popularOrderBadgeText}>
                {popularCount > 0 ? `${popularCount} orders` : "Popular"}
              </Text>
            </View>
            {item.isSpicy && (
              <View
                style={[styles.popularBadge, { backgroundColor: "#FF5252" }]}
              >
                <Text style={styles.popularBadgeText}>🌶️</Text>
              </View>
            )}
            {item.isVeg && (
              <View
                style={[styles.popularBadge, { backgroundColor: "#4CAF50" }]}
              >
                <Text style={styles.popularBadgeText}>🥬</Text>
              </View>
            )}
            {item.isPopular && (
              <View
                style={[styles.popularBadge, { backgroundColor: "#FF9800" }]}
              >
                <Text style={styles.popularBadgeText}>⭐</Text>
              </View>
            )}
          </View>
        </LinearGradient>

        {/* ── Content ── */}
        <View style={styles.popularContent}>
          <Text style={styles.popularName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.popularDesc} numberOfLines={2}>
            {item.description}
          </Text>

          {/* Rating */}
          <View style={styles.popularRatingRow}>
            <Ionicons name="star" size={11} color="#FFD700" />
            <Text style={styles.popularRating}>{item.rating}</Text>
            <Text style={styles.popularReviews}>({item.reviewCount})</Text>
          </View>

          {/* Price + Add button */}
          <View style={styles.popularBottomRow}>
            <View>
              <Text style={styles.popularPricePrefix}>LKR</Text>
              <Text style={styles.popularPrice}>
                {item.price.toLocaleString()}
              </Text>
            </View>

            {qty === 0 ? (
              <Animated.View style={{ transform: [{ scale: addBtnScale }] }}>
                <TouchableOpacity
                  onPress={handleAdd}
                  activeOpacity={0.85}
                  style={styles.addBtnWrapper}
                >
                  <LinearGradient
                    colors={["#F59E0B", "#E07B3A"]}
                    style={styles.addBtnGrad}
                  >
                    <Ionicons name="add" size={20} color="#FFFFFF" />
                  </LinearGradient>
                </TouchableOpacity>
              </Animated.View>
            ) : (
              <View style={styles.qtyRow}>
                <TouchableOpacity style={styles.qtyMinus} onPress={handleMinus}>
                  <Ionicons name="remove" size={14} color="#3B2514" />
                </TouchableOpacity>
                <Text style={styles.qtyNum}>{qty}</Text>
                <TouchableOpacity style={styles.qtyPlus} onPress={handleAdd}>
                  <Ionicons name="add" size={14} color="#FFF" />
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════
// ─── FLOATING CART BAR ────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════
const FloatingCartBar = ({
  cartCount,
  cartTotal,
  onPress,
  visible,
}: {
  cartCount: number;
  cartTotal: number;
  onPress: () => void;
  visible: boolean;
}) => {
  const slideAnim = useRef(new Animated.Value(120)).current;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: visible ? 0 : 120,
      friction: 8,
      tension: 60,
      useNativeDriver: true,
    }).start();
  }, [visible]);

  return (
    <Animated.View
      style={[
        styles.floatingCartBar,
        { transform: [{ translateY: slideAnim }] },
      ]}
    >
      <TouchableOpacity onPress={onPress} activeOpacity={0.9}>
        <LinearGradient
          colors={["#3B2514", "#2A1A0E"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.floatingCartGrad}
        >
          <View style={styles.floatingCartLeft}>
            <View style={styles.floatingCartCount}>
              <Text style={styles.floatingCartCountText}>{cartCount}</Text>
            </View>
            <Text style={styles.floatingCartLabel}>View Your Order</Text>
          </View>
          <View style={styles.floatingCartRight}>
            <Text style={styles.floatingCartPrice}>
              LKR {cartTotal.toLocaleString()}
            </Text>
            <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
          </View>
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// ─── MAIN SCREEN ──────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════
import { useCart } from "../context/CartContext";

export default function HomeScreen() {
  const router = useRouter();
  const {
    customerName,
    customerPhone,
    restaurantId,
    restaurantName: ctxRestaurantName,
    pendingOrderMeta,
    orderType,
    setOrderType,
    itemCount: cartCount,
    subtotal: cartTotal,
    logout,
    API_HOST,
    addItem,
    setPendingOrderMeta,
  } = useCart();

  const tableNumber = pendingOrderMeta?.tableNo;

  const setServiceMode = useCallback(
    (t: OrderType) => {
      if (t === "delivery") {
        const openDeliveryApp = async (
          appUrl: string,
          fallbackUrl: string,
        ) => {
          try {
            await Linking.openURL(appUrl);
          } catch {
            await Linking.openURL(fallbackUrl);
          }
        };

        Alert.alert("Choose delivery service", "Open a delivery app", [
          { text: "Cancel", style: "cancel" },
          {
            text: "PickMe",
            onPress: () => {
              void openDeliveryApp(
                "pickme://",
                "https://pickme.lk/food",
              );
            },
          },
          {
            text: "Uber Eats",
            onPress: () => {
              void openDeliveryApp(
                "ubereats://",
                "https://www.ubereats.com/lk",
              );
            },
          },
        ]);
        return;
      }

      setOrderType(t);
      setPendingOrderMeta({ orderType: t, tableNo: null });
    },
    [setOrderType, setPendingOrderMeta],
  );

  const [activeTab, setActiveTab] = useState("home");
  const [refreshing, setRefreshing] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [loading, setLoading] = useState(true);

  const [categories, setCategories] = useState<Category[]>([]);
  const [popularItems, setPopularItems] = useState<PopularItem[]>([]);
  const [todaySpecials, setTodaySpecials] = useState<Banner[]>(BANNERS);
  const [resData, setResData] = useState<any>(null);

  const fetchTodaySpecials = useCallback(async () => {
    if (!restaurantId) return BANNERS;
    try {
      const res = await fetch(
        `${API_HOST}/api/restaurants/${restaurantId}/special-offers?imagesOnly=1&t=${Date.now()}`,
      );
      const data = await res.json();
      const rows = Array.isArray(data?.offers) ? data.offers : [];
      const imageOffers = rows
        .map((offer: any) => ({
          id: String(offer.id),
          title: String(offer.title || ""),
          subtitle: String(offer.subtitle || ""),
          badge: String(offer.badge || ""),
          emoji: String(offer.emoji || ""),
          gradient: ["#3B2514", "#5A371F"],
          imageUrl: resolveRemoteImage(offer.imageUrl, API_HOST),
        }))
        .filter((offer: Banner) => !!offer.imageUrl)
        .slice(0, 3);
      return imageOffers.length > 0 ? imageOffers : BANNERS;
    } catch (e) {
      console.log("Error fetching today specials", e);
      return BANNERS;
    }
  }, [restaurantId, API_HOST]);

  const fetchHomeData = useCallback(
    async (showLoader = true) => {
      if (!restaurantId) return;
      try {
        if (showLoader) setLoading(true);
        const [res, specials] = await Promise.all([
          fetch(`${API_HOST}/api/restaurants/${restaurantId}?t=${Date.now()}`),
          fetchTodaySpecials(),
        ]);
        const data = await res.json();
        if (data.ok) {
          setCategories(data.categories);
          setPopularItems(
            Array.isArray(data.popularItems)
              ? data.popularItems.filter(hasUploadedPopularImage)
              : [],
          );
          setResData(data.restaurant);
          setTodaySpecials(specials);
        }
      } catch (e) {
        console.log("Error fetching home data", e);
      } finally {
        if (showLoader) setLoading(false);
      }
    },
    [restaurantId, API_HOST, fetchTodaySpecials],
  );

  useEffect(() => {
    setResData(null);
    setCategories([]);
    setPopularItems([]);
    setTodaySpecials(BANNERS);
    fetchHomeData(true);
  }, [fetchHomeData]);

  /** Refresh categories when returning to Home (admin image uploads show up) */
  useFocusEffect(
    useCallback(() => {
      if (restaurantId) fetchHomeData(false);
    }, [restaurantId, fetchHomeData]),
  );

  useEffect(() => {
    if (!restaurantId) return;
    const timer = setInterval(() => fetchHomeData(false), 20000);
    return () => clearInterval(timer);
  }, [restaurantId, fetchHomeData]);

  /** Context updates immediately on “Change restaurant”; API fills resData after fetch */
  let restaurantName =
    resData?.name || ctxRestaurantName || "Grand Oceanpark Restaurant";
  if (restaurantName === "PS Family Restaurant") {
    restaurantName = "Grand Oceanpark Restaurant";
  }

  // Animations
  const headerAnim = useRef(new Animated.Value(0)).current;
  const bannerAnim = useRef(new Animated.Value(0)).current;
  const contentAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(120, [
      Animated.spring(headerAnim, {
        toValue: 1,
        friction: 8,
        tension: 50,
        useNativeDriver: true,
      }),
      Animated.spring(bannerAnim, {
        toValue: 1,
        friction: 8,
        tension: 60,
        useNativeDriver: true,
      }),
      Animated.timing(contentAnim, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const onRefresh = useCallback(async () => {
    if (!restaurantId) return;
    setRefreshing(true);
    try {
      const [res, specials] = await Promise.all([
        fetch(`${API_HOST}/api/restaurants/${restaurantId}?t=${Date.now()}`),
        fetchTodaySpecials(),
      ]);
      const data = await res.json();
      if (data.ok) {
        setCategories(data.categories);
        setPopularItems(
          Array.isArray(data.popularItems)
            ? data.popularItems.filter(hasUploadedPopularImage)
            : [],
        );
        setResData(data.restaurant);
        setTodaySpecials(specials);
      }
    } catch (e) {
      console.log("Error fetching home data", e);
    } finally {
      setRefreshing(false);
    }
  }, [restaurantId, API_HOST, fetchTodaySpecials]);

  const resolvePopularImage = (item: PopularItem) => {
    const raw = (item.image || "").trim();
    if (!raw) return item.emoji;
    if (/^https?:\/\//i.test(raw)) return raw;
    const base = (API_HOST || "").replace(/\/$/, "");
    return `${base}${raw.startsWith("/") ? "" : "/"}${raw}`;
  };

  const handleAddToCart = (item: PopularItem) => {
    if (item.skipDetail) return;
    if (orderType === "dinein" && !tableNumber) {
      router.push("/dinein/scan");
      return;
    }
    addItem({
      id: `menu-${item.id}`,
      menuCode: item.menuCode || item.id,
      name: item.name,
      price: item.price,
      quantity: 1,
      image: resolvePopularImage(item),
      desc: item.description,
    });
  };

  // Table scanning logic moved to /dinein/scan screen

  const handleTabPress = (tab: string) => {
    setActiveTab(tab);
    if (tab === "cart") router.push("/cart/checkout");
    if (tab === "menu") router.push("/menu");
    if (tab === "offers") router.push("/special/1");
    if (tab === "track") router.push("/track");
    if (tab === "more") router.push("/more");
  };

  const visiblePopularItems = popularItems.filter(hasUploadedPopularImage);

  return (
    <View style={styles.screen}>
      <StatusBar
        translucent
        backgroundColor="transparent"
        barStyle="light-content"
      />

      {/* ── HEADER ── */}
      <HomeHeader
        customerName={customerName}
        restaurantName={restaurantName}
        orderType={orderType}
        setOrderType={setServiceMode}
        cartCount={cartCount}
        onRestaurantPress={() => router.push("/service-select")}
        onCartPress={() => router.push("/cart/checkout")}
        onNotificationPress={() => {}}
        onProfilePress={() => router.push("/profile")}
        headerAnim={headerAnim}
        showProfileMenu={showProfileMenu}
        setShowProfileMenu={setShowProfileMenu}
        onLogout={logout}
      />

      {/* ── SCROLL ── */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={["#3B2514"]}
            tintColor="#3B2514"
          />
        }
      >
        <Animated.View style={{ opacity: contentAnim }}>
          {/* ── DINE-IN QR BANNER (only for dine_in) ── */}
          {orderType === "dinein" && (
            <DineInScanBanner
              tableNumber={tableNumber}
              onScan={() => router.push("/dinein/scan")}
              bannerAnim={bannerAnim}
            />
          )}

          {/* ── BANNER CAROUSEL ── */}
          <View style={styles.sectionGap}>
            <BannerCarousel banners={todaySpecials} />
          </View>

          {/* ── CATEGORIES ── */}
          <View style={styles.sectionGap}>
            <SectionHeader
              title="Categories"
              emoji="🔥"
              onViewAll={() => router.push("/menu")}
            />
            <CategoryGrid
              categories={
                categories.length > 0 ? categories : FALLBACK_CATEGORIES
              }
              apiBase={API_HOST}
              onPress={(cat) =>
                router.push({
                  pathname: "/menu",
                  params: {
                    focusCategory: String(cat.id),
                    focusCategorySlug: String(cat.slug || cat.name || ""),
                    focusCategoryName: String(cat.name || ""),
                  },
                })
              }
            />
          </View>

          {/* ── POPULAR ITEMS ── */}
          <View style={styles.sectionGap}>
            <SectionHeader
              title="Popular Items"
              emoji="⭐"
              onViewAll={() => router.push("/menu")}
            />
            {visiblePopularItems.length > 0 ? (
              <View style={styles.popularGrid}>
                {visiblePopularItems.map((item) => (
                  <PopularItemCard
                    key={item.id}
                    item={item}
                    apiBase={API_HOST || ""}
                    onAdd={handleAddToCart}
                    onPress={(item) =>
                      item.skipDetail
                        ? router.push("/menu")
                        : router.push(`/dish/${item.id}`)
                    }
                  />
                ))}
              </View>
            ) : (
              <View style={styles.popularEmptyState}>
                <Text style={styles.popularEmptyTitle}>
                  No uploaded popular item images yet
                </Text>
                <Text style={styles.popularEmptyText}>
                  Upload dish images from admin to show them here.
                </Text>
              </View>
            )}
          </View>

          <View style={{ height: 190 }} />
        </Animated.View>
      </ScrollView>

      {/* ── FLOATING CART BAR ── */}
      <FloatingCartBar
        cartCount={cartCount}
        cartTotal={cartTotal}
        onPress={() => router.push("/cart/checkout")}
        visible={cartCount > 0}
      />

      {/* DINE-IN QR MODAL REMOVED */}

      <FooterNav />
    </View>
  );
}

// ─── STYLES ──────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#FFFFFF" },

  // ── Header ──
  headerWrapper: { zIndex: 10 },
  headerGradient: {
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
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },

  // Top row
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    marginBottom: 14,
  },

  // Profile area (left)
  profileArea: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
  },
  profileAvatar: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.4)",
  },
  profileInitial: {
    fontSize: 20,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  profileNameArea: { flex: 1 },
  greetingSmallRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 2,
  },
  greetingSmallIcon: { fontSize: 12 },
  greetingSmallText: {
    fontSize: 12,
    color: "rgba(255,255,255,0.85)",
    fontWeight: "400",
  },
  profileName: {
    fontSize: 17,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  headerRestaurantSub: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255,255,255,0.88)",
    marginTop: 3,
    maxWidth: SCREEN_WIDTH * 0.52,
  },

  // Right area
  headerRightArea: {
    alignItems: "flex-end",
    gap: 8,
  },
  restaurantNamePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(255,255,255,0.18)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  restaurantNameText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
    maxWidth: 120,
  },
  iconsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  notifDot: {
    position: "absolute",
    top: 7,
    right: 7,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#EE1C25",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
  },
  cartBadgeText: { fontSize: 9, fontWeight: "800", color: "#FFFFFF" },
  cartBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    width: 19,
    height: 19,
    borderRadius: 9.5,
    backgroundColor: "#3B2514",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#D4AF37",
  },
  profileDropdown: {
    position: "absolute",
    top: STATUSBAR_HEIGHT + 65,
    left: 20,
    width: 200,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
    zIndex: 999,
  },
  dropdownItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  dropdownText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2d3436",
  },
  dropdownDivider: {
    height: 1,
    backgroundColor: "#f1f2f6",
    marginVertical: 4,
  },

  orderTypeChipsWrap: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 8,
  },
  orderTypeChip: {
    flex: 1,
    borderRadius: 14,
    overflow: "hidden",
    minHeight: 36,
  },
  orderTypeChipActive: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 4,
    elevation: 3,
  },
  orderTypeChipGrad: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 14,
  },
  orderTypeChipInnerMuted: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 6,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.14)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
  },
  orderTypeChipEmoji: { fontSize: 13 },
  orderTypeChipEmojiMuted: { fontSize: 13, opacity: 0.9 },
  orderTypeChipLabelActive: {
    fontSize: 12,
    fontWeight: "800",
    color: "#3B2514",
  },
  orderTypeChipLabelMuted: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255,255,255,0.92)",
  },
  orderTypeSubHint: {
    fontSize: 11,
    color: "rgba(255,255,255,0.72)",
    marginBottom: 10,
    marginLeft: 2,
  },
  restaurantPickRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "rgba(0,0,0,0.12)",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.18)",
  },
  restaurantPickText: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },

  // Search
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 4,
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 6,
  },
  searchPlaceholder: {
    flex: 1,
    fontSize: 14,
    color: "#BDBDBD",
    height: 46,
    lineHeight: 46,
  },
  searchMicBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#FFF5F0",
    alignItems: "center",
    justifyContent: "center",
  },

  // ── Scroll ──
  scroll: { flex: 1, marginTop: -12 },
  scrollContent: { paddingTop: 16 },
  sectionGap: { marginBottom: 28 },

  // ── Dine-In QR Banner ──
  dineInBannerOuter: {
    marginHorizontal: 20,
    marginBottom: 24,
    borderRadius: 22,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.22,
    shadowRadius: 16,
    elevation: 12,
  },
  dineInBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    minHeight: 145,
    overflow: "hidden",
  },
  dineInBgBlob1: {
    position: "absolute",
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(255,255,255,0.03)",
    top: -40,
    right: -30,
  },
  dineInBgBlob2: {
    position: "absolute",
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "rgba(56,239,125,0.07)",
    bottom: -20,
    left: 70,
  },
  dineInLeft: { flex: 1, paddingRight: 14 },
  dineInConnectedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 6,
  },
  dineInConnectedDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#38ef7d",
  },
  dineInConnectedText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#38ef7d",
  },
  dineInTableTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.5,
    marginBottom: 3,
  },
  dineInTableSub: {
    fontSize: 12,
    color: "rgba(255,255,255,0.65)",
    marginBottom: 14,
  },
  dineInNoTableTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 6,
  },
  dineInNoTableSub: {
    fontSize: 13,
    color: "rgba(255,255,255,0.7)",
    lineHeight: 20,
    marginBottom: 14,
  },
  dineInScanBtnWrapper: {
    borderRadius: 12,
    overflow: "hidden",
    alignSelf: "flex-start",
  },
  dineInScanBtnGrad: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  dineInScanBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  dineInRight: {
    width: 95,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  dineInQRBox: {
    width: 88,
    height: 88,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderRadius: 14,
    padding: 10,
    overflow: "hidden",
    position: "relative",
  },
  qrCorner: {
    position: "absolute",
    width: 18,
    height: 18,
    borderColor: "#38ef7d",
    borderWidth: 2.5,
  },
  qrCornerTL: {
    top: 6,
    left: 6,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderRadius: 4,
  },
  qrCornerTR: {
    top: 6,
    right: 6,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderRadius: 4,
  },
  qrCornerBL: {
    bottom: 6,
    left: 6,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderRadius: 4,
  },
  qrCornerBR: {
    bottom: 6,
    right: 6,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderRadius: 4,
  },
  qrDotsGrid: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 6,
    alignContent: "center",
  },
  qrDot: {
    width: 10,
    height: 10,
    backgroundColor: "#38ef7d",
  },
  qrScanLine: {
    position: "absolute",
    left: 8,
    right: 8,
    height: 2,
    backgroundColor: "#38ef7d",
    borderRadius: 1,
    shadowColor: "#38ef7d",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 4,
    elevation: 4,
  },
  dineInTableBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "rgba(56,239,125,0.15)",
    borderWidth: 1.5,
    borderColor: "#38ef7d",
    alignItems: "center",
    justifyContent: "center",
  },
  dineInTableBadgeNum: {
    fontSize: 17,
    fontWeight: "800",
    color: "#38ef7d",
  },

  // ── Banner Carousel ──
  carouselSection: { paddingHorizontal: 20 },
  bannerCard: {
    width: SCREEN_WIDTH - 40,
    height: 165,
    borderRadius: 22,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 7,
    marginRight: 0,
  },
  bannerGradient: {
    flex: 1,
    overflow: "hidden",
    backgroundColor: "#EFE7DA",
  },
  bannerBottomShade: {
    ...StyleSheet.absoluteFillObject,
  },
  bannerBgCircle1: {
    position: "absolute",
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: "rgba(255,255,255,0.08)",
    top: -40,
    right: -40,
  },
  bannerBgCircle1First: {
    backgroundColor: "rgba(255,255,255,0.14)",
    top: -35,
    right: -35,
  },
  bannerBgCircle2: {
    position: "absolute",
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(255,255,255,0.05)",
    bottom: -20,
    left: 30,
  },
  bannerBgCircle2First: {
    backgroundColor: "rgba(0,0,0,0.06)",
    bottom: -12,
    left: 24,
  },
  bannerContent: { flex: 1 },
  bannerBadge: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    marginBottom: 10,
  },
  bannerBadgeText: { fontSize: 11, fontWeight: "700", color: "#FFFFFF" },
  bannerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.3,
    marginBottom: 4,
  },
  bannerSubtitle: {
    fontSize: 13,
    color: "rgba(255,255,255,0.85)",
    marginBottom: 14,
  },
  bannerBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 9,
  },
  bannerBtnText: { fontSize: 12, fontWeight: "700", color: "#3B2514" },
  bannerRight: {
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  discountBox: {
    backgroundColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 9,
    alignItems: "center",
  },
  discountValue: { fontSize: 16, fontWeight: "800", color: "#FFFFFF" },
  discountOff: {
    fontSize: 9,
    fontWeight: "600",
    color: "rgba(255,255,255,0.8)",
  },
  bannerEmoji: { fontSize: 48 },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginTop: 14,
  },
  dot: { height: 8, borderRadius: 4 },

  // ── Section Header ──
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginBottom: 14,
  },
  sectionHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sectionEmoji: { fontSize: 20 },
  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#212121",
    letterSpacing: -0.3,
  },
  viewAllBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  viewAllText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#EE1C25",
  },

  // ── Category grid (5 cols, circular photos) ──
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: CATEGORY_H_PAD,
    paddingBottom: 4,
  },
  categoryItemOuter: {},
  categoryItem: {
    alignItems: "center",
    backgroundColor: "transparent",
  },
  categoryCircleShadow: {
    backgroundColor: "transparent",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.14,
    shadowRadius: 6,
    elevation: 5,
  },
  categoryEmojiLarge: { fontSize: 30 },
  categoryNamePhoto: {
    marginTop: 8,
    fontSize: 11,
    fontWeight: "800",
    color: "#000000",
    textAlign: "center",
    letterSpacing: -0.2,
    width: "100%",
  },

  // ── Special Offers ──
  offersScroll: {
    paddingHorizontal: 20,
    gap: 12,
  },
  offerCardWrapper: {
    width: 220,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.12,
    shadowRadius: 10,
    elevation: 6,
  },
  offerCard: {
    overflow: "hidden",
    position: "relative",
  },
  offerLeftFull: {
    flex: 1,
    padding: 14,
    justifyContent: "space-between",
    zIndex: 1,
  },
  offerBgCircle: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(255,255,255,0.08)",
    bottom: -25,
    right: -25,
  },
  offerBadgePill: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginBottom: 5,
  },
  offerBadgeText: {
    fontSize: 10,
    fontWeight: "700",
    color: "#FFFFFF",
    textTransform: "uppercase",
  },
  offerTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#FFFFFF",
    marginBottom: 2,
  },
  offerSubtitle: {
    fontSize: 11,
    color: "rgba(255,255,255,0.8)",
    marginBottom: 6,
  },
  offerPriceRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 5,
    marginBottom: 4,
  },
  offerNewPrice: {
    fontSize: 15,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  offerOldPrice: {
    fontSize: 11,
    color: "rgba(255,255,255,0.6)",
    textDecorationLine: "line-through",
  },
  offerTimerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  offerTimerText: {
    fontSize: 10,
    color: "rgba(255,255,255,0.8)",
    fontWeight: "500",
  },
  // ── Popular Items ──
  popularGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 16,
    gap: 12,
  },
  popularEmptyState: {
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingVertical: 18,
    borderRadius: 16,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#EFE7DA",
  },
  popularEmptyTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: "#3B2514",
    marginBottom: 4,
  },
  popularEmptyText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#8A7A68",
    lineHeight: 17,
  },
  popularCard: {
    width: (SCREEN_WIDTH - 32 - 12) / 2,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#F0E6D8",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },

  // Full image area
  popularImageFull: {
    width: "100%",
    height: 110,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    position: "relative",
  },
  popularImgBgCircle: {
    position: "absolute",
    width: 110,
    height: 110,
    borderRadius: 55,
    backgroundColor: "rgba(255,255,255,0.5)",
    top: -20,
    right: -20,
  },
  popularEmojiLarge: {
    fontSize: 62,
    zIndex: 1,
  },
  popularCardImgReal: {
    width: "100%",
    height: "100%",
    position: "absolute",
  },
  popularTopBadges: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    right: 10,
  },
  popularOrderBadge: {
    backgroundColor: "rgba(27,43,58,0.85)",
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 12,
  },
  popularOrderBadgeText: {
    color: "#F59E0B",
    fontSize: 10,
    fontWeight: "800",
  },
  popularBadge: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 10,
  },
  popularBadgeText: {
    fontSize: 10,
    fontWeight: "700",
  },

  // Content
  popularContent: {
    padding: 12,
    gap: 4,
  },
  popularName: {
    fontSize: 14,
    fontWeight: "800",
    color: "#1b2b3a",
  },
  popularDesc: {
    fontSize: 11,
    color: "#9A8878",
    lineHeight: 15,
  },
  popularRatingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginBottom: 8,
  },
  popularRating: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1b2b3a",
  },
  popularReviews: {
    fontSize: 11,
    color: "#9A8878",
  },
  popularBottomRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  popularPricePrefix: {
    fontSize: 10,
    color: "#9A8878",
    fontWeight: "500",
  },
  popularPrice: {
    fontSize: 15,
    fontWeight: "900",
    color: "#F59E0B",
  },

  // Add button
  addBtnWrapper: {
    borderRadius: 12,
    overflow: "hidden",
  },
  addBtnGrad: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },

  // Qty row
  qtyRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
    borderRadius: 10,
    padding: 2,
    gap: 1,
  },
  qtyMinus: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  qtyNum: {
    width: 24,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "700",
    color: "#212121",
  },
  qtyPlus: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: "#F59E0B",
    alignItems: "center",
    justifyContent: "center",
  },

  // ── Floating Cart Bar ──
  floatingCartBar: {
    position: "absolute",
    bottom: 105,
    left: 20,
    right: 20,
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: "#3B2514",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 14,
    zIndex: 50,
  },
  floatingCartGrad: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  floatingCartLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  floatingCartCount: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: "#3B2514",
    alignItems: "center",
    justifyContent: "center",
  },
  floatingCartCountText: {
    fontSize: 13,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  floatingCartLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  floatingCartRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  floatingCartPrice: {
    fontSize: 17,
    fontWeight: "800",
    color: "#FFFFFF",
  },

  // ── Modal Styles ──
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: "#FFFFFF",
    borderRadius: 30,
    overflow: "hidden",
  },
  modalHeader: {
    padding: 30,
    alignItems: "center",
  },
  modalCloseBtn: {
    position: "absolute",
    top: 20,
    right: 20,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  modalIconBox: {
    width: 80,
    height: 80,
    borderRadius: 25,
    backgroundColor: "rgba(255,255,255,0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
  },
  modalTitle: { fontSize: 24, fontWeight: "800", color: "#FFFFFF" },
  modalSub: {
    fontSize: 14,
    color: "rgba(255,255,255,0.7)",
    textAlign: "center",
    marginTop: 8,
    paddingHorizontal: 20,
  },
  modalBody: { padding: 30 },
  scannerSimulator: { alignItems: "center" },
  scannerFrame: {
    width: 200,
    height: 200,
    backgroundColor: "#3B2514",
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
    position: "relative",
  },
  simulateBtn: {
    width: "100%",
    height: 54,
    backgroundColor: "#F3F4F6",
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 15,
  },
  simulateBtnText: { fontSize: 15, fontWeight: "700", color: "#3B2514" },
  manualEntryBtn: {
    fontSize: 14,
    fontWeight: "600",
    color: "#3B2514",
    marginTop: 5,
  },
  manualEntryBox: { alignItems: "center", width: "100%" },
  manualLabel: {
    fontSize: 16,
    fontWeight: "700",
    color: "#3B2514",
    marginBottom: 15,
  },
  manualInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#F3F4F6",
    borderRadius: 15,
    paddingHorizontal: 15,
    marginBottom: 20,
    width: "100%",
  },
  manualInput: {
    flex: 1,
    height: 50,
    fontSize: 18,
    fontWeight: "700",
    color: "#3B2514",
  },
  submitTableBtn: {
    width: "100%",
    borderRadius: 15,
    overflow: "hidden",
    marginBottom: 15,
  },
  submitTableGrad: {
    height: 54,
    alignItems: "center",
    justifyContent: "center",
  },
  submitTableText: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
});
