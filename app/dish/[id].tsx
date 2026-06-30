import { Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Dimensions,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Modal,
  TouchableOpacity,
} from "react-native";
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCart } from "../../context/CartContext";
import { SINGLE_RESTAURANT } from "../../constants/appFeatures";

const { width: SW, height: SH } = Dimensions.get("window");
const BRAND = { a: "#3B2514", b: "#5A371F", gold: "#D4AF37" };

// API_HOST moved to context useCart

type Dish = {
  id: string;
  menuCode?: string;
  title: string;
  description: string;
  price: number;
  halfPrice?: number;
  image: string;
  allow_half: number;
  allow_full: number;
  addons: { id?: string; label: string; price: number; enabled?: boolean }[];
};

// toAbs logic moved inside component

// ─── Portion Card ───────────────────────────────────────────────
const PortionCard = ({
  label,
  sublabel,
  price,
  selected,
  onPress,
  disabled,
}: {
  label: string;
  sublabel: string;
  price: string;
  selected: boolean;
  onPress: () => void;
  disabled?: boolean;
}) => {
  const scale = useSharedValue(1);
  const borderAnim = useSharedValue(selected ? 1 : 0);

  useEffect(() => {
    borderAnim.value = withTiming(selected ? 1 : 0, { duration: 200 });
    if (selected) {
      scale.value = withSequence(withSpring(0.97), withSpring(1));
    }
  }, [selected]);

  const cardStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  return (
    <Animated.View style={[cardStyle, { flex: 1 }]}>
      <Pressable
        onPress={() => {
          if (disabled) return;
          Haptics.selectionAsync();
          scale.value = withSequence(withSpring(0.97), withSpring(1));
          onPress();
        }}
        style={[
          styles.portionCard,
          selected && styles.portionCardSelected,
          disabled && { opacity: 0.4 },
        ]}
      >
        {selected && (
          <View style={styles.portionCheckmark}>
            <Ionicons name="checkmark" size={12} color="#FFFFFF" />
          </View>
        )}
        <Text style={[styles.portionCardLabel, selected && styles.portionCardLabelSelected]}>
          {label}
        </Text>
        <Text style={[styles.portionCardSub, selected && { color: BRAND.gold }]}>
          {sublabel}
        </Text>
        <Text style={[styles.portionCardPrice, selected && styles.portionCardPriceSelected]}>
          {price}
        </Text>
      </Pressable>
    </Animated.View>
  );
};

// ─── Addon Item ─────────────────────────────────────────────────
const AddonItem = ({
  label,
  price,
  checked,
  onToggle,
  isLast,
}: {
  label: string;
  price: number;
  checked: boolean;
  onToggle: () => void;
  isLast: boolean;
}) => {
  const checkScale = useSharedValue(checked ? 1 : 0);

  useEffect(() => {
    checkScale.value = withSpring(checked ? 1 : 0, { damping: 12, stiffness: 200 });
  }, [checked]);

  const checkStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }],
    opacity: checkScale.value,
  }));

  return (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync();
        onToggle();
      }}
      style={[styles.addonItem, !isLast && styles.addonItemBorder]}
    >
      <View style={styles.addonLeft}>
        <View style={[styles.addonCheckbox, checked && styles.addonCheckboxChecked]}>
          <Animated.View style={checkStyle}>
            <Ionicons name="checkmark" size={14} color="#FFFFFF" />
          </Animated.View>
        </View>
        <Text style={styles.addonName}>{label}</Text>
      </View>
      <View style={styles.addonRight}>
        <Text style={styles.addonPricePrefix}>+ </Text>
        <Text style={styles.addonPrice}>Rs {price.toFixed(0)}</Text>
      </View>
    </Pressable>
  );
};

// ─── Quantity Selector ──────────────────────────────────────────
const QuantitySelector = ({
  value,
  onDecrement,
  onIncrement,
}: {
  value: number;
  onDecrement: () => void;
  onIncrement: () => void;
}) => {
  const numScale = useSharedValue(1);

  const triggerFlip = () => {
    numScale.value = withSequence(
      withTiming(0, { duration: 80, easing: Easing.in(Easing.ease) }),
      withTiming(1, { duration: 120, easing: Easing.out(Easing.ease) })
    );
  };

  const numStyle = useAnimatedStyle(() => ({
    transform: [{ scaleY: numScale.value }],
  }));

  return (
    <View style={styles.qtySelector}>
      <Pressable
        onPress={() => {
          if (value <= 0) return;
          Haptics.selectionAsync();
          triggerFlip();
          onDecrement();
        }}
        style={[styles.qtyBtn, value <= 0 && { opacity: 0.3 }]}
      >
        <Ionicons name="remove" size={20} color="#374151" />
      </Pressable>
      <View style={styles.qtyCountWrap}>
        <Animated.Text style={[styles.qtyCount, numStyle]}>{value}</Animated.Text>
      </View>
      <Pressable
        onPress={() => {
          Haptics.selectionAsync();
          triggerFlip();
          onIncrement();
        }}
        style={styles.qtyBtn}
      >
        <Ionicons name="add" size={20} color="#374151" />
      </Pressable>
    </View>
  );
};

// ─── Add to Cart Button ─────────────────────────────────────────
type CartBtnState = "default" | "loading" | "success";

const AddToCartButton = ({
  total,
  onPress,
}: {
  total: number;
  onPress: () => Promise<void>;
}) => {
  const [btnState, setBtnState] = useState<CartBtnState>("default");
  const width = useSharedValue(1);
  const borderRadius = useSharedValue(16);
  const scale = useSharedValue(1);

  const btnStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
  }));

  const handlePress = async () => {
    if (btnState !== "default") return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    scale.value = withSequence(withSpring(0.97), withSpring(1));
    setBtnState("loading");
    await onPress();
    setBtnState("success");
    setTimeout(() => setBtnState("default"), 1800);
  };

  return (
    <Animated.View style={[{ flex: 1, marginLeft: 16 }, btnStyle]}>
      <Pressable onPress={handlePress} style={{ borderRadius: 16, overflow: "hidden" }}>
        <LinearGradient
          colors={
            btnState === "success"
              ? ["#22C55E", "#16A34A"]
              : [BRAND.a, BRAND.b]
          }
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.cartBtn}
        >
          {btnState === "loading" ? (
            <LoadingDots />
          ) : btnState === "success" ? (
            <Animated.View entering={ZoomIn.springify()} style={styles.cartBtnInner}>
              <Ionicons name="checkmark" size={26} color="#FFFFFF" />
            </Animated.View>
          ) : (
            <View style={styles.cartBtnInner}>
              <Text style={styles.cartBtnText}>Add to Cart</Text>
              <View style={styles.cartBtnSep} />
              <Text style={styles.cartBtnPrice}>Rs {total}</Text>
            </View>
          )}
        </LinearGradient>
      </Pressable>
    </Animated.View>
  );
};

// Dots loading indicator
const LoadingDots = () => {
  const dot1 = useSharedValue(0);
  const dot2 = useSharedValue(0);
  const dot3 = useSharedValue(0);
  useEffect(() => {
    const animate = (val: any, delay: number) => {
      val.value = withRepeat(
        withSequence(
          withTiming(1, { duration: 300, easing: Easing.out(Easing.ease) }),
          withTiming(0, { duration: 300, easing: Easing.in(Easing.ease) })
        ),
        -1,
        false
      );
      setTimeout(() => {}, delay);
    };
    dot1.value = withRepeat(withSequence(withTiming(1, { duration: 300 }), withTiming(0, { duration: 300 })), -1);
    setTimeout(() => {
      dot2.value = withRepeat(withSequence(withTiming(1, { duration: 300 }), withTiming(0, { duration: 300 })), -1);
    }, 150);
    setTimeout(() => {
      dot3.value = withRepeat(withSequence(withTiming(1, { duration: 300 }), withTiming(0, { duration: 300 })), -1);
    }, 300);
  }, []);
  const d1Style = useAnimatedStyle(() => ({ opacity: 0.4 + dot1.value * 0.6, transform: [{ scale: 0.8 + dot1.value * 0.4 }] }));
  const d2Style = useAnimatedStyle(() => ({ opacity: 0.4 + dot2.value * 0.6, transform: [{ scale: 0.8 + dot2.value * 0.4 }] }));
  const d3Style = useAnimatedStyle(() => ({ opacity: 0.4 + dot3.value * 0.6, transform: [{ scale: 0.8 + dot3.value * 0.4 }] }));
  return (
    <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
      {([d1Style, d2Style, d3Style] as any[]).map((s, i) => (
        <Animated.View key={i} style={[{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#fff" }, s]} />
      ))}
    </View>
  );
};

// ════════════════════════════════════════════════════════════════
// MAIN DISH DETAIL PAGE
// ════════════════════════════════════════════════════════════════

export default function DishPage() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const {
    addItem,
    pendingOrderMeta,
    orderType: ctxOrderType,
    isSessionActive,
    restaurantId,
    itemCount,
    subtotal,
    API_HOST,
  } = useCart();

  const toAbs = (raw: string) => {
    const v = String(raw || "").trim();
    if (!v) return "";
    if (/^https?:\/\//i.test(v)) return v;
    return `${API_HOST}${v.startsWith("/") ? "" : "/"}${v}`;
  };

  const dishIdParam = useMemo(() => String(id || "").trim(), [id]);

  const [loading, setLoading] = useState(false);
  const [dish, setDish] = useState<Dish | null>(null);
  const [isFav, setIsFav] = useState(false);
  const [selectedPortion, setSelectedPortion] = useState<"half" | "full" | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<{ label: string; price: number }[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [note, setNote] = useState("");
  const [expanded, setExpanded] = useState(false);

  const scrollRef = useRef<ScrollView>(null);

  const heartScale = useSharedValue(1);
  const heartStyle = useAnimatedStyle(() => ({ transform: [{ scale: heartScale.value }] }));

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!dishIdParam || !restaurantId) {
        setDish(null);
        return;
      }
      setLoading(true);
      try {
        const res = await fetch(
          `${API_HOST}/api/restaurants/${restaurantId}/menu?t=${Date.now()}`,
          { cache: "no-store" }
        );
        if (!res.ok) throw new Error(String(res.status));
        const body = await res.json();
        if (cancelled) return;
        let found: any = null;
        for (const cat of body?.categories || []) {
          for (const row of cat?.dishes || []) {
            if (String(row?.id) === dishIdParam) {
              found = row;
              break;
            }
          }
          if (found) break;
        }
        if (!found) {
          setDish(null);
          return;
        }
        const addonRows = Array.isArray(found.addons) ? found.addons : [];
        const mappedAddons = addonRows.map((a: any) => ({
          id: String(a?.id || ""),
          label: String(a?.name || "").trim(),
          price: Number(a?.price ?? 0),
          enabled: a?.isAvailable !== false,
        })).filter((a: any) => a.label);

        const allowHalf = Boolean(found.isHalfAvailable);
        const allowFull = true;
        const basePrice = Number(found.price ?? 0);
        const hp =
          found.halfPrice != null && found.halfPrice !== ""
            ? Number(found.halfPrice)
            : undefined;
        const d: Dish = {
          id: String(found.id),
          menuCode:
            found.menuCode != null && String(found.menuCode).trim()
              ? String(found.menuCode).trim()
              : String(found.id),
          title: String(found.name || "Item"),
          description: String(found.description || ""),
          price: basePrice,
          halfPrice: hp,
          image: toAbs(String(found.image || "")),
          allow_half: allowHalf ? 1 : 0,
          allow_full: allowFull ? 1 : 0,
          addons: mappedAddons.length
            ? mappedAddons
            : [
                { label: "Extra Sauce", price: 50 },
                { label: "Add Cheese", price: 120 },
              ],
        };
        setDish(d);
        setSelectedAddons([]);
        setSelectedPortion(allowFull ? "full" : allowHalf ? "half" : null);
        setQuantity(1);
      } catch {
        if (!cancelled) setDish(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [dishIdParam, restaurantId, API_HOST]);

  const allowHalf = Number(dish?.allow_half || 0) > 0;
  const allowFull = dish ? Number(dish?.allow_full ?? 1) > 0 : true;

  const activeAddons = useMemo(() => {
    const list = Array.isArray(dish?.addons) ? dish!.addons : [];
    return list
      .map((a) => ({
        id: String((a as any)?.id || ""),
        label: String(a?.label || "").trim(),
        price: Number(a?.price || 0),
        enabled: a?.enabled === undefined ? true : Boolean(a.enabled),
      }))
      .filter((a) => a.label && Number.isFinite(a.price) && a.enabled !== false);
  }, [dish]);

  const addonsTotal = useMemo(() => selectedAddons.reduce((sum, a) => sum + Number(a.price || 0), 0), [selectedAddons]);

  const unitPrice = useMemo(() => {
    if (!dish) return 0;
    const base = Number(dish.price || 0);
    if (selectedPortion === "half") {
      if (dish.halfPrice != null && dish.halfPrice > 0) return Math.round(dish.halfPrice);
      return Math.round(base * 0.6);
    }
    return base;
  }, [dish, selectedPortion]);

  const total = useMemo(() => (unitPrice + addonsTotal) * quantity, [unitPrice, addonsTotal, quantity]);

  const desc = dish?.description || "";
  const showReadMore = desc.length > 120;
  const displayDesc = expanded || !showReadMore ? desc : desc.slice(0, 120) + "...";

  const handleAddToCart = async () => {
    if (!restaurantId) {
      router.replace({ pathname: "/service-select", params: { restaurantName: SINGLE_RESTAURANT.name } });
      return;
    }
    if (!dish || !selectedPortion) return;
    const orderType = pendingOrderMeta?.orderType ?? ctxOrderType ?? "delivery";
    const tableNumber = pendingOrderMeta?.tableNo;

    if (orderType === "dinein" && (!tableNumber || !isSessionActive)) {
      router.push("/dinein/scan");
      return;
    }

    addItem({
      id: `menu-${dish.id}`,
      menuCode: dish.menuCode || dish.id,
      name: `${dish.title} (${selectedPortion === "half" ? "HALF" : "FULL"})`,
      price: unitPrice + addonsTotal,
      image: dish.image,
      desc: dish.description,
      portion: selectedPortion,
      addons: selectedAddons.length ? selectedAddons.map((a) => ({ label: a.label, price: a.price })) : undefined,
      quantity,
    });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await new Promise(r => setTimeout(r, 400));
  };



  const imageUri = dish?.image || "https://images.unsplash.com/photo-1504674900247-0877df9cc836?q=80&w=800";

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scrollRef}
        contentContainerStyle={{ paddingBottom: itemCount > 0 ? 200 : 150 }}
        showsVerticalScrollIndicator={false}
      >
        {/* ─── Hero Image ─── */}
        <View style={styles.heroWrap}>
          <Animated.Image
            entering={FadeIn.duration(400)}
            source={{ uri: imageUri }}
            style={styles.heroImg}
          />
          <LinearGradient
            colors={["transparent", "rgba(0,0,0,0.25)", "rgba(0,0,0,0.65)"]}
            style={styles.heroGradient}
          />

          {/* Back Button */}
          <Pressable
            onPress={() => router.back()}
            style={[styles.heroBtn, { top: insets.top + 12, left: 16 }]}
          >
            <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
          </Pressable>

          {/* Action Buttons */}
          <View style={[styles.heroActions, { top: insets.top + 12, right: 16 }]}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                heartScale.value = withSequence(withSpring(1.3), withSpring(1));
                setIsFav(!isFav);
              }}
              style={[styles.heroBtn, isFav && styles.heroBtnFav]}
            >
              <Animated.View style={heartStyle}>
                <Ionicons name={isFav ? "heart" : "heart-outline"} size={22} color={isFav ? "#FF4444" : "#FFFFFF"} />
              </Animated.View>
            </Pressable>
            <Pressable style={styles.heroBtn}>
              <Ionicons name="share-outline" size={22} color="#FFFFFF" />
            </Pressable>
          </View>
        </View>

        {/* ─── Content Card ─── */}
        <Animated.View entering={FadeInUp.duration(500).delay(100)} style={styles.contentCard}>
          {/* Dish Name */}
          <Text style={styles.dishName}>
            {!restaurantId
              ? "Select a restaurant"
              : dish?.title || (loading ? "Loading…" : "Item not found")}
          </Text>
          {!restaurantId ? (
            <Text style={styles.warnHint}>
              Go back and choose a restaurant, then open this dish again.
            </Text>
          ) : null}

          {/* Description */}
          {restaurantId ? (
            <View style={styles.descWrap}>
              <Text style={styles.descText}>
                {String(dish?.description || "").trim() || "Freshly prepared to order."}
              </Text>
            </View>
          ) : null}

          {/* Rating Row */}
          <View style={styles.ratingRow}>
            {[1, 2, 3, 4, 5].map(s => (
              <Ionicons key={s} name={s <= 4 ? "star" : "star-outline"} size={16} color="#F59E0B" />
            ))}
            <Text style={styles.ratingText}>4.8</Text>
            <View style={styles.ratingSep} />
            <Ionicons name="time-outline" size={14} color="#9CA3AF" />
            <Text style={styles.prepTime}>25-30 min</Text>
          </View>

          {/* Price Display */}
          <View style={styles.priceRow}>
            <Text style={styles.currentPrice}>Rs {Number(dish?.price || 0).toFixed(0)}</Text>
          </View>

          <View style={styles.divider} />

          {/* Portion Selector */}
          {dish && (
            <Animated.View entering={FadeInDown.delay(150)}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionEmoji}>🍽️</Text>
                <Text style={styles.sectionTitle}>Choose Portion</Text>
                <View style={styles.requiredBadge}>
                  <Text style={styles.requiredText}>Required</Text>
                </View>
              </View>
              <View style={styles.portionCards}>
                <PortionCard
                  label="FULL"
                  sublabel="Standard portion"
                  price={`Rs ${Number(dish?.price || 0).toFixed(0)}`}
                  selected={selectedPortion === "full"}
                  onPress={() => setSelectedPortion("full")}
                  disabled={!allowFull}
                />
                <PortionCard
                  label="HALF"
                  sublabel={dish.halfPrice != null ? "Half portion" : "~60% of full"}
                  price={`Rs ${
                    dish.halfPrice != null && dish.halfPrice > 0
                      ? Math.round(dish.halfPrice)
                      : Math.round(Number(dish?.price || 0) * 0.6)
                  }`}
                  selected={selectedPortion === "half"}
                  onPress={() => setSelectedPortion("half")}
                  disabled={!allowHalf}
                />
              </View>
            </Animated.View>
          )}

          <View style={styles.divider} />

          {/* Addons Section */}
          <Animated.View entering={FadeInDown.delay(200)}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionEmoji}>➕</Text>
              <Text style={styles.sectionTitle}>Select Extra Addons</Text>
              <View style={styles.optionalBadge}>
                <Text style={styles.optionalText}>Optional</Text>
              </View>
            </View>
            <View style={styles.addonsList}>
              {activeAddons.map((a, i) => {
                const checked = selectedAddons.some((x) => x.label === a.label);
                return (
                  <AddonItem
                    key={a.id ? `${a.id}-${a.label}` : `addon-${a.label}-${i}`}
                    label={a.label}
                    price={a.price}
                    checked={checked}
                    onToggle={() =>
                      setSelectedAddons((prev) =>
                        checked
                          ? prev.filter((x) => x.label !== a.label)
                          : [...prev, { label: a.label, price: a.price }]
                      )
                    }
                    isLast={i === activeAddons.length - 1}
                  />
                );
              })}
            </View>
          </Animated.View>

        </Animated.View>
      </ScrollView>

      {itemCount > 0 ? (
        <Pressable
          onPress={() => {
            const orderType = pendingOrderMeta?.orderType ?? ctxOrderType ?? "delivery";
            const tableNumber = pendingOrderMeta?.tableNo;
            if (orderType === "dinein" && (!tableNumber || !isSessionActive)) {
              router.push("/dinein/scan");
              return;
            }
            router.push("/cart/checkout");
          }}
          style={[
            styles.viewOrdersStrip,
            { bottom: 78 + Math.max(insets.bottom, 10) },
          ]}
        >
          <Ionicons name="bag-handle-outline" size={20} color={BRAND.gold} />
          <View style={{ flex: 1, marginLeft: 10 }}>
            <Text style={styles.viewOrdersTitle}>View your order</Text>
            <Text style={styles.viewOrdersMeta}>
              {itemCount} {itemCount === 1 ? "item" : "items"} · Rs {Math.round(subtotal)}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
        </Pressable>
      ) : null}

      {/* ─── Fixed Bottom Bar (footer nav hidden on /dish — see FooterNav) ─── */}
      <View
        style={[
          styles.bottomBar,
          { paddingBottom: Math.max(insets.bottom, 12) },
        ]}
      >
        <QuantitySelector
          value={quantity}
          onDecrement={() => setQuantity(Math.max(1, quantity - 1))}
          onIncrement={() => setQuantity(quantity + 1)}
        />
        <AddToCartButton total={total} onPress={handleAddToCart} />
      </View>
    </View>
  );
}

const modalStyles = StyleSheet.create({
  modalOverlay: {
    flex: 1, backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center', alignItems: 'center', padding: 20,
  },
  modalContent: {
    width: '100%', maxWidth: 400,
    backgroundColor: '#FFFFFF', borderRadius: 30, overflow: 'hidden',
  },
  modalHeader: { padding: 30, alignItems: 'center' },
  modalCloseBtn: {
    position: 'absolute', top: 20, right: 20,
    width: 36, height: 36, borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },
  modalIconBox: {
    width: 80, height: 80, borderRadius: 25,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center', justifyContent: 'center', marginBottom: 15,
  },
  modalTitle: { fontSize: 24, fontWeight: '800', color: '#FFFFFF' },
  modalSub: {
    fontSize: 14, color: 'rgba(255,255,255,0.7)',
    textAlign: 'center', marginTop: 8, paddingHorizontal: 20,
  },
  modalBody: { padding: 30 },
  simulateBtn: {
    width: '100%', height: 54, backgroundColor: '#F3F4F6',
    borderRadius: 15, alignItems: 'center', justifyContent: 'center',
    marginBottom: 15,
  },
  simulateBtnText: { fontSize: 15, fontWeight: '700', color: '#1A2F4F' },
  manualEntryBtn: { fontSize: 14, fontWeight: "700", color: BRAND.gold, textAlign: "center" },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#FFFFFF" },

  // Hero
  heroWrap: { width: "100%", height: 260, position: "relative" },
  heroImg: { width: "100%", height: 260, resizeMode: "cover" },
  heroGradient: {
    position: "absolute", bottom: 0, left: 0, right: 0, height: "60%",
  },
  heroBtn: {
    position: "absolute",
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.3)",
    alignItems: "center", justifyContent: "center",
  },
  heroBtnFav: { backgroundColor: "rgba(255,68,68,0.25)" },
  heroActions: {
    position: "absolute",
    flexDirection: "row", gap: 10,
  },

  // Content Card
  demoOfferStrip: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
  },
  demoOfferRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 14,
    marginTop: 4,
  },
  demoOfferPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: "#FDF6E3",
    borderWidth: 1,
    borderColor: BRAND.gold,
  },
  demoOfferPillText: {
    fontSize: 11,
    fontWeight: "800",
    color: BRAND.a,
    letterSpacing: 0.5,
  },
  demoOfferHint: {
    flex: 1,
    fontSize: 12,
    color: "#78716C",
    fontWeight: "600",
    lineHeight: 16,
  },
  contentCard: {
    position: "relative",
    backgroundColor: "#FFFFFF",
    marginTop: -30,
    borderTopLeftRadius: 32,
    borderTopRightRadius: 32,
    paddingHorizontal: 24,
    paddingTop: 32,
    paddingBottom: 20,
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 6,
    minHeight: SH - 290,
  },

  dishName: {
    fontSize: 26, fontWeight: "900", color: "#111827",
    letterSpacing: -0.5, lineHeight: 32,
  },
  warnHint: { marginTop: 8, fontSize: 14, color: "#B45309", fontWeight: "600" },

  ratingRow: {
    flexDirection: "row", alignItems: "center", marginTop: 12, gap: 4,
  },
  ratingText: { fontSize: 15, fontWeight: "800", color: "#1F2937", marginLeft: 4 },
  reviewCount: { fontSize: 13, color: "#6B7280", marginLeft: 2 },
  ratingSep: { width: 4, height: 4, borderRadius: 2, backgroundColor: "#D1D5DB", marginHorizontal: 8 },
  prepTime: { fontSize: 13, color: "#6B7280", marginLeft: 4 },

  priceRow: { flexDirection: "row", alignItems: "center", marginTop: 16, gap: 12 },
  currentPrice: { fontSize: 30, fontWeight: "900", color: BRAND.gold },
  discountBadge: {
    paddingHorizontal: 10, paddingVertical: 4,
    borderRadius: 8, backgroundColor: "#FFFBEB",
    borderWidth: 1,
    borderColor: "#FDE68A",
  },
  discountText: { fontSize: 12, fontWeight: "800", color: "#B45309" },

  descWrap: { marginTop: 18 },
  descText: { fontSize: 15, color: "#6B7280", lineHeight: 24 },
  readMore: { fontSize: 13, fontWeight: "800", color: BRAND.b, marginTop: 6 },

  divider: { height: 1, backgroundColor: "#F3F4F6", marginVertical: 24 },

  // Section header
  sectionHeader: { flexDirection: "row", alignItems: "center", marginBottom: 16, gap: 8 },
  sectionEmoji: { fontSize: 20 },
  sectionTitle: { fontSize: 17, fontWeight: "800", color: "#111827", flex: 1 },
  requiredBadge: {
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 6, backgroundColor: "#FEE2E2",
  },
  requiredText: { fontSize: 11, fontWeight: "700", color: "#DC2626" },
  optionalBadge: {
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 6, backgroundColor: "#F3F4F6",
  },
  optionalText: { fontSize: 11, fontWeight: "700", color: "#6B7280" },

  // Portion cards
  portionCards: { flexDirection: "row", gap: 12 },
  portionCard: {
    flex: 1, height: 90, borderRadius: 16,
    alignItems: "center", justifyContent: "center",
    borderWidth: 2, borderColor: "#E5E7EB",
    backgroundColor: "#FFFFFF", gap: 2,
    position: "relative",
    paddingHorizontal: 8,
  },
  portionCardSelected: {
    borderColor: BRAND.a,
    backgroundColor: "#FBF6F0",
  },
  portionCheckmark: {
    position: "absolute", top: -1, right: -1,
    width: 22, height: 22,
    borderTopRightRadius: 14, borderBottomLeftRadius: 8,
    backgroundColor: BRAND.a,
    alignItems: "center", justifyContent: "center",
  },
  portionCardLabel: { fontSize: 15, fontWeight: "800", color: "#374151" },
  portionCardLabelSelected: { color: BRAND.b },
  portionCardSub: { fontSize: 11, color: "#9CA3AF", fontWeight: "600" },
  portionCardPrice: { fontSize: 17, fontWeight: "900", color: "#6B7280", marginTop: 2 },
  portionCardPriceSelected: { color: BRAND.gold },

  // Addons
  addonsList: {},
  addonItem: {
    flexDirection: "row", alignItems: "center",
    justifyContent: "space-between", paddingVertical: 14,
  },
  addonItemBorder: { borderBottomWidth: 1, borderBottomColor: "#F9FAFB" },
  addonLeft: { flexDirection: "row", alignItems: "center", flex: 1 },
  addonCheckbox: {
    width: 24, height: 24, borderRadius: 8,
    borderWidth: 2, borderColor: "#D1D5DB",
    backgroundColor: "#FFFFFF",
    alignItems: "center", justifyContent: "center",
  },
  addonCheckboxChecked: {
    borderColor: BRAND.a,
    backgroundColor: BRAND.a,
  },
  addonName: { fontSize: 15, fontWeight: "600", color: "#1F2937", marginLeft: 12 },
  addonRight: { flexDirection: "row", alignItems: "center" },
  addonPricePrefix: { fontSize: 11, color: "#9CA3AF" },
  addonPrice: { fontSize: 14, fontWeight: "700", color: "#6B7280" },

  // Notes
  noteWrap: { position: "relative" },
  noteInput: {
    height: 100, borderRadius: 16, borderWidth: 1.5,
    borderColor: "#E5E7EB", backgroundColor: "#F9FAFB",
    padding: 14, fontSize: 14, color: "#1F2937",
  },
  charCount: {
    position: "absolute", bottom: 10, right: 14,
    fontSize: 11, color: "#9CA3AF",
  },

  viewOrdersStrip: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "#E7D9C7",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 45,
  },
  viewOrdersTitle: { fontSize: 15, fontWeight: "800", color: "#111827" },
  viewOrdersMeta: { fontSize: 12, color: "#6B7280", marginTop: 2, fontWeight: "600" },

  // Bottom bar
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 15,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 12,
    zIndex: 50,
  },

  // Quantity selector
  qtySelector: {
    flexDirection: "row", alignItems: "center",
    height: 52, borderRadius: 16,
    borderWidth: 1.5, borderColor: "#E5E7EB",
    overflow: "hidden",
  },
  qtyBtn: {
    width: 46, height: "100%",
    alignItems: "center", justifyContent: "center",
    backgroundColor: "#F9FAFB",
  },
  qtyCountWrap: {
    width: 46, height: "100%",
    alignItems: "center", justifyContent: "center",
  },
  qtyCount: { fontSize: 19, fontWeight: "900", color: "#111827" },

  // Cart button
  cartBtn: {
    height: 56, borderRadius: 16,
    flexDirection: "row", alignItems: "center", justifyContent: "center",
    shadowColor: BRAND.a,
    shadowOpacity: 0.25,
    shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  cartBtnInner: { flexDirection: "row", alignItems: "center", gap: 0 },
  cartBtnText: { fontSize: 16, fontWeight: "900", color: "#FFFFFF" },
  cartBtnSep: {
    width: 1, height: 22,
    backgroundColor: "rgba(255,255,255,0.3)",
    marginHorizontal: 14,
  },
  cartBtnPrice: { fontSize: 17, fontWeight: "900", color: "#FFFFFF" },
});
