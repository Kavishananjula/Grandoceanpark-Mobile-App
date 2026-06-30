import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { usePathname, useRouter } from "expo-router";
import React, { useEffect, useRef } from "react";
import {
    Animated,
    Dimensions,
    Platform,
    Pressable,
    StyleSheet,
    Text,
    View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useCart } from "../context/CartContext";

const { width } = Dimensions.get("window");

export default function FooterNav() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { itemCount, total, isSessionActive, orderType } = useCart();
  const trackPath =
    isSessionActive && orderType === "dinein" ? "/dinein/session" : "/track";

  // Hooks MUST be at the top
  const mountAnim = useRef(new Animated.Value(100)).current;
  const cartBarY = useRef(new Animated.Value(100)).current;
  const fabScale = useRef(new Animated.Value(1)).current;
  const fabRotate = useRef(new Animated.Value(0)).current;

  const hideFooterOn = [
    "/auth",
    "/splash",
    "/otp",
    "/register",
    "/login",
    "/service-select",
    "/restaurant-select",
    "/dish/",
  ];
  const isHidden = hideFooterOn.some((route) => pathname.includes(route));
  /** Hide on offers flows so "View Your Order" does not block Grab Deal / add-to-cart */
  const hideFloatingCartBar =
    pathname.includes("/special") || pathname.includes("/offers");
  const showFloatingCart =
    itemCount > 0 && !pathname.includes("/cart") && !hideFloatingCartBar;

  useEffect(() => {
    Animated.spring(mountAnim, {
      toValue: 0,
      useNativeDriver: true,
      friction: 8,
      tension: 40,
    }).start();
  }, []);

  useEffect(() => {
    Animated.spring(cartBarY, {
      toValue: showFloatingCart ? 0 : 150,
      useNativeDriver: true,
      friction: 7,
      tension: 40,
    }).start();
  }, [showFloatingCart]);

  if (isHidden) return null;

  const handlePressFab = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    Animated.sequence([
      Animated.timing(fabScale, {
        toValue: 0.9,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(fabRotate, {
        toValue: -1,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(fabRotate, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(fabRotate, {
        toValue: 0,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.spring(fabScale, { toValue: 1, useNativeDriver: true }),
    ]).start();
    router.push("/cart/checkout");
  };

  const spin = fabRotate.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ["-10deg", "0deg", "10deg"],
  });

  return (
    <>
      {/* ── Floating Cart Bar ── */}
      <Animated.View
        style={[
          styles.floatingCartWrap,
          { transform: [{ translateY: cartBarY }] },
        ]}
      >
        <Pressable
          style={styles.floatingCartInner}
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push("/cart/checkout");
          }}
        >
          <LinearGradient
            colors={["#3B2514", "#5A371F"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.floatingCartGradient}
          >
            <View style={styles.cartLeft}>
              <Text style={styles.cartTitle}>View Your Order</Text>
              <Text style={styles.cartSub}>({itemCount} items)</Text>
            </View>
            <View style={styles.cartRight}>
              <Text style={styles.cartPricePrefix}>LKR</Text>
              <Text style={styles.cartPrice}>{total.toFixed(2)}</Text>
              <Ionicons name="chevron-forward" size={24} color="#fff" />
            </View>
          </LinearGradient>
        </Pressable>
      </Animated.View>

      {/* ── Main Nav Bar ── */}
      <Animated.View
        style={[
          styles.container,
          {
            paddingBottom:
              Platform.OS === "ios" ? Math.max(insets.bottom, 24) : 15,
            transform: [{ translateY: mountAnim }],
          },
        ]}
      >
        <NavTab
          icon="home"
          label="Home"
          path="/"
          pathname={pathname}
          router={router}
        />
        <NavTab
          icon="restaurant"
          label="Menu"
          path="/menu"
          pathname={pathname}
          router={router}
        />

        {/* Space for FAB */}
        <View style={styles.fabSpace} />

        <NavTab
          icon="person"
          label="My Profile"
          path="/profile"
          pathname={pathname}
          router={router}
        />
        <NavTab
          icon="bicycle"
          label="Track"
          path={trackPath}
          pathname={pathname}
          router={router}
        />

        {/* ── Center FAB ── */}
        <Animated.View
          style={[
            styles.fabWrap,
            { transform: [{ scale: fabScale }, { rotate: spin }] },
          ]}
        >
          <Pressable onPress={handlePressFab} style={styles.fabInner}>
            <LinearGradient
              colors={["#3B2514", "#5A371F", "#D4AF37"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.fabGradient}
            >
              <Ionicons name="cart" size={28} color="#fff" />
              {itemCount > 0 && (
                <View style={[styles.fabBadge, { backgroundColor: "#D4AF37" }]}>
                  <Text style={styles.badgeText}>{itemCount}</Text>
                </View>
              )}
            </LinearGradient>
          </Pressable>
        </Animated.View>
      </Animated.View>
    </>
  );
}

// ── Tab Item Component ──
function NavTab({ icon, label, path, pathname, router }: any) {
  const isActive =
    path === "/"
      ? pathname === "/" || pathname === "/home"
      : path === "/special"
        ? pathname.includes("/special")
        : pathname.startsWith(path);
  const scale = useRef(new Animated.Value(isActive ? 1.05 : 1)).current;
  const dotScale = useRef(new Animated.Value(isActive ? 1 : 0)).current;

  // React to prop changes
  useEffect(() => {
    Animated.spring(scale, {
      toValue: isActive ? 1.05 : 1,
      useNativeDriver: true,
    }).start();
    Animated.spring(dotScale, {
      toValue: isActive ? 1 : 0,
      useNativeDriver: true,
    }).start();
  }, [isActive]);

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    Animated.sequence([
      Animated.spring(scale, { toValue: 0.9, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1.05, useNativeDriver: true }),
    ]).start();
    router.push(path === "/special" ? "/special/1" : path);
  };

  return (
    <Pressable style={styles.tab} onPress={handlePress} disabled={isActive}>
      <Animated.View
        style={[
          styles.tabContent,
          { opacity: isActive ? 1 : 0.5, transform: [{ scale }] },
        ]}
      >
        <Ionicons
          name={isActive ? icon : `${icon}-outline`}
          size={24}
          color={isActive ? "#3B2514" : "#757575"}
        />
        <Text style={[styles.tabLabel, isActive && { color: "#3B2514" }]}>
          {label}
        </Text>
        <Animated.View
          style={[styles.activeDot, { transform: [{ scale: dotScale }] }]}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    bottom: 0,
    width: "100%",
    backgroundColor: "#fff",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-evenly",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 16,
    paddingTop: 10,
    zIndex: 100,
  },
  tab: {
    flex: 1,
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  tabContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: "600",
    color: "#757575",
    marginTop: 4,
  },
  activeDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: "#3B2514",
    marginTop: 2,
  },
  fabSpace: {
    flex: 1,
  },

  /* Center FAB */
  fabWrap: {
    position: "absolute",
    top: -28,
    alignSelf: "center",
    left: width / 2 - 34,
    zIndex: 101,
  },
  fabInner: {
    width: 62,
    height: 62,
    borderRadius: 20,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#3B2514",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 8,
  },
  fabGradient: {
    width: 54,
    height: 54,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.1)",
  },
  fabBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    backgroundColor: "#3B2514",
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "#fff",
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "800",
    color: "#fff",
  },

  /* Floating Cart Bar */
  floatingCartWrap: {
    position: "absolute",
    bottom: 90 + (Platform.OS === "ios" ? 20 : 0),
    width: "100%",
    alignItems: "center",
    zIndex: 90,
  },
  floatingCartInner: {
    width: "90%",
    height: 56,
    borderRadius: 16,
    shadowColor: "#3B2514",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 10,
  },
  floatingCartGradient: {
    flex: 1,
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
  },
  cartLeft: {
    flexDirection: "column",
  },
  cartTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#fff",
  },
  cartSub: {
    fontSize: 12,
    color: "rgba(255,255,255,0.8)",
    marginTop: 2,
  },
  cartRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  cartPricePrefix: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255,255,255,0.8)",
  },
  cartPrice: {
    fontSize: 18,
    fontWeight: "800",
    color: "#fff",
    marginRight: 4,
  },
});
