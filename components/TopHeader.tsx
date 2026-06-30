import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Dimensions,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useCart } from "../context/CartContext";
import { customerDisplayName } from "../constants/headerDisplay";
import { COLORS, SHADOWS } from "../constants/DesignTokens";

const { width } = Dimensions.get("window");

interface TopHeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  showSearch?: boolean;
  showCart?: boolean;
  searchQuery?: string;
  onSearch?: (q: string) => void;
  sectionLabel?: string;
  restaurantName?: string;
  simpleHome?: boolean;
}

export default function TopHeader({
  title = "Good Morning ☀️",
  subtitle = "Kasun Perera",
  showBack = false,
  showSearch = true,
  showCart = true,
  searchQuery = "",
  onSearch,
  sectionLabel,
  restaurantName = "Grand Oceanpark Restaurant",
  simpleHome = false,
}: TopHeaderProps) {
  const router = useRouter();
  const { itemCount, restaurantName: ctxRestaurantName } = useCart();
  const resolvedRestaurant = (restaurantName && restaurantName.trim()) || ctxRestaurantName || "Restaurant";
  const mainLine = customerDisplayName(subtitle);

  // Floating background animation
  const floatAnim1 = useRef(new Animated.Value(0)).current;
  const floatAnim2 = useRef(new Animated.Value(0)).current;
  
  // Cart badge bounce
  const badgeScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Parallax background floating blobs
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim1, { toValue: 1, duration: 8000, useNativeDriver: true }),
        Animated.timing(floatAnim1, { toValue: 0, duration: 8000, useNativeDriver: true }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim2, { toValue: 1, duration: 6000, useNativeDriver: true }),
        Animated.timing(floatAnim2, { toValue: 0, duration: 6000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  useEffect(() => {
    if (itemCount > 0) {
      Animated.sequence([
        Animated.spring(badgeScale, { toValue: 1.3, useNativeDriver: true }),
        Animated.spring(badgeScale, { toValue: 1, useNativeDriver: true, friction: 3 }),
      ]).start();
    }
  }, [itemCount]);

  const y1 = floatAnim1.interpolate({ inputRange: [0, 1], outputRange: [-10, 20] });
  const y2 = floatAnim2.interpolate({ inputRange: [0, 1], outputRange: [20, -10] });

  return (
    <View style={styles.container}>
      <LinearGradient
        colors={["#3B2514", "#5A371F", "#D4AF37"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.gradientBg}
      >
        {/* Floating blobs */}
        <Animated.View style={[styles.blob, styles.blob1, { transform: [{ translateY: y1 }] }]} />
        <Animated.View style={[styles.blob, styles.blob2, { transform: [{ translateY: y2 }] }]} />

        <SafeAreaView>
          <View style={styles.content}>
            
            {/* ── Top Row ── */}
            <View style={styles.topRow}>
              {showBack ? (
                <Pressable
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    router.back();
                  }}
                  style={styles.iconBtn}
                >
                  <Ionicons name="chevron-back" size={24} color="#fff" />
                </Pressable>
              ) : (
                <View style={{ width: 40 }} />
              )}

              <View style={styles.centerTitleWrapper}>
                <Text style={styles.topTitle}>{title}</Text>
              </View>

              {showCart ? (
                <Pressable
                  onPress={() => router.push("/cart/checkout")}
                  style={styles.iconBtn}
                >
                  <Ionicons name="cart-outline" size={22} color="#fff" />
                  {itemCount > 0 && (
                    <Animated.View style={[styles.badge, { transform: [{ scale: badgeScale }] }]}>
                      <Text style={styles.badgeText}>{itemCount}</Text>
                    </Animated.View>
                  )}
                </Pressable>
              ) : (
                <View style={{ width: 40 }} />
              )}
            </View>

            {/* ── Customer + restaurant (no restaurant pill) ── */}
            {!simpleHome && (
              <>
                <Text style={styles.mainName}>{mainLine}</Text>
              </>
            )}

            {/* ── Optional section chip only ── */}
            {!simpleHome && sectionLabel ? (
              <View style={styles.pillsRow}>
                <View style={styles.pill}>
                  <Ionicons name="apps" size={14} color="#fff" />
                  <Text style={styles.pillText}>{sectionLabel}</Text>
                </View>
              </View>
            ) : null}

            {/* ── Search Bar ── */}
            {showSearch && (
              <View style={styles.searchWrap}>
                <Ionicons name="search" size={20} color="#BDBDBD" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search your favorite..."
                  placeholderTextColor="#BDBDBD"
                  value={searchQuery}
                  onChangeText={onSearch}
                />
                <Pressable onPress={() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}>
                  <Ionicons name="mic" size={20} color="#D4AF37" />
                </Pressable>
              </View>
            )}

          </View>
        </SafeAreaView>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: "transparent",
  },
  gradientBg: {
    paddingBottom: 20,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: "hidden",
    ...SHADOWS.md,
  },
  blob: {
    position: "absolute",
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 999,
  },
  blob1: { width: 120, height: 120, top: -20, right: -20 },
  blob2: { width: 80, height: 80, top: 60, right: width * 0.4 },
  
  content: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === "android" ? 40 : 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  centerTitleWrapper: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 10,
  },
  topTitle: {
    fontSize: 15,
    fontWeight: "600",
    color: "rgba(255,255,255,0.95)",
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#3B2514",
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#D4AF37",
  },
  badgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "800",
  },

  /* Name */
  mainName: {
    fontSize: 26,
    fontWeight: "800",
    color: "#fff",
    marginTop: 12,
    textShadowColor: "rgba(0,0,0,0.1)",
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  restaurantSub: {
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255,255,255,0.88)",
    marginTop: 4,
    maxWidth: width - 40,
  },

  /* Pills */
  pillsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    gap: 12,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.25)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 6,
    gap: 6,
  },
  pillText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#fff",
    maxWidth: 140,
  },

  /* Search */
  searchWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    height: 48,
    borderRadius: 24,
    paddingHorizontal: 16,
    marginTop: 16,
    gap: 12,
    ...SHADOWS.md,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: COLORS.gray[800],
    fontWeight: "500",
  },
});
