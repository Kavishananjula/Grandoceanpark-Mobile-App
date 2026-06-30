// app/menu.tsx

import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    Animated,
    Dimensions,
    Image,
    Platform,
    RefreshControl,
    ScrollView,
    SectionList,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { ActiveSessionBanner } from "../components/ActiveSessionBanner";
import FooterNav from "../components/FooterNav";
import { SINGLE_RESTAURANT } from "../constants/appFeatures";
import { customerDisplayName } from "../constants/headerDisplay";
import { useCart } from "../context/CartContext";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const STATUSBAR_HEIGHT =
  StatusBar.currentHeight || (Platform.OS === "ios" ? 44 : 0);

// ─── Types ────────────────────────────────────────────────────────
type OrderType = "delivery" | "takeaway" | "dinein";
type PortionType = "half" | "full";

interface Category {
  id: string;
  name: string;
  emoji: string;
  slug: string;
  description?: string | null;
  /** Category cover photo from admin (https or /uploads/...) */
  image?: string | null;
  updatedAt?: number;
}

function resolveCategoryImageUrl(
  raw: string | null | undefined,
  apiBase: string,
  updatedAt?: number,
): string | null {
  const v = String(raw || "").trim();
  if (!v) return null;
  const vTag = updatedAt ? `?v=${updatedAt}` : "";
  if (/^https?:\/\//i.test(v)) return `${v}${vTag}`;
  const b = apiBase.replace(/\/$/, "");
  return `${b}${v.startsWith("/") ? "" : "/"}${v}${vTag}`;
}

interface Addon {
  id: string;
  name: string;
  price: number;
}

interface Subcategory {
  id: string;
  categoryId: string;
  name: string;
}

interface MenuItem {
  id: string;
  menuCode?: string;
  /** Stable list key prefix so SectionList keys are unique per section */
  _sectionKey?: string;
  categoryId: string;
  subcategoryId?: string | null;
  name: string;
  shortDescription?: string;
  description: string;
  price: number;
  halfPrice?: number;
  isHalfAvailable: boolean;
  emoji: string;
  rating: number;
  reviewCount: number;
  prepTime: number;
  isSpicy?: boolean;
  isVeg?: boolean;
  isPopular?: boolean;
  isAvailable: boolean;
  addons: Addon[];
  totalOrders: number;
  image?: string;
}

interface CartItem {
  id: string;
  menuItemId: string;
  name: string;
  emoji: string;
  portion: PortionType;
  quantity: number;
  unitPrice: number;
  addons: Addon[];
}

// ─── Mock Data ────────────────────────────────────────────────────
// Dynamic categories and menu items are now managed via state

// ─── Theme Configs ────────────────────────────────────────────────
const THEME = {
  gradient: ["#3B2514", "#5A371F", "#D4AF37"],
  focusColor: "#66B2A6",
  btnGradient: ["#5A371F", "#3B2514", "#2A1A0E"],
  btnShadow: "#1A120B",
  iconColor: "#66B2A6",
  spinnerColor: "#F5EFE6",
  accentGold: "#D4AF37",
};

// ─── Helpers ──────────────────────────────────────────────────────
const getGreeting = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { text: "Good Morning", icon: "☀️" };
  if (h >= 12 && h < 17) return { text: "Good Afternoon", icon: "🌤️" };
  if (h >= 17 && h < 21) return { text: "Good Evening", icon: "🌆" };
  return { text: "Good Night", icon: "🌙" };
};

const getEmojiColors = (emoji: string): string[] => {
  const map: Record<string, string[]> = {
    "🍚": ["#FFF9F0", "#FFE8C2"],
    "🍤": ["#F0F8FF", "#C2DEFF"],
    "🍳": ["#FFFEF0", "#FFF5C2"],
    "🥘": ["#FFF0F0", "#FFD6D6"],
    "🍕": ["#FFF8F0", "#FFE5C2"],
    "🍜": ["#FFFFF0", "#FFFEC2"],
    "🍝": ["#FFFAF0", "#FFE4B5"],
    "🦐": ["#FFF0F5", "#FFD6E8"],
    "🍔": ["#F5F0E8", "#E8D5B0"],
    "🥭": ["#FFF8E1", "#FFE082"],
    "🍰": ["#FFF0F5", "#FFB6C1"],
    "🫕": ["#FFF0E8", "#FFDAB9"],
  };
  return map[emoji] || ["#F8F5FF", "#E8E0FF"];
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
// HEADER
// ══════════════════════════════════════════════════════════════════
const MenuHeader = ({
  customerName,
  restaurantName,
  orderType,
  cartCount,
  searchText,
  onSearchChange,
  onSearchFocus,
  onCartPress,
  onNotificationPress,
  onProfilePress,
  searchFocused,
  headerAnim,
}: {
  customerName: string;
  restaurantName: string;
  orderType: OrderType;
  cartCount: number;
  searchText: string;
  onSearchChange: (t: string) => void;
  onSearchFocus: (f: boolean) => void;
  onCartPress: () => void;
  onNotificationPress: () => void;
  onProfilePress: () => void;
  searchFocused: boolean;
  headerAnim: Animated.Value;
}) => {
  const greeting = getGreeting();
  const titleName = customerDisplayName(customerName);
  const initial = titleName.charAt(0).toUpperCase();
  const translateY = headerAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-80, 0],
  });

  const getBadge = () => {
    switch (orderType) {
      case "delivery":
        return {
          emoji: "🛵",
          label: "Delivery",
          gradient: ["#3B2514", "#5A371F"],
        };
      case "takeaway":
        return {
          emoji: "🥡",
          label: "Takeaway",
          gradient: ["#667eea", "#764ba2"],
        };
      case "dinein":
        return {
          emoji: "🍽️",
          label: "Dine-In",
          gradient: ["#66B2A6", "#4facfe"],
        };
    }
  };
  const badge = getBadge();

  return (
    <Animated.View
      style={[
        styles.headerWrapper,
        { opacity: headerAnim, transform: [{ translateY }] },
      ]}
    >
      <LinearGradient
        colors={THEME.gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <FloatingCircle
          size={160}
          style={{ top: -50, right: -40, opacity: 0.1 }}
          delay={0}
        />
        <FloatingCircle
          size={90}
          style={{ top: 30, left: -25, opacity: 0.08 }}
          delay={1200}
        />
        <FloatingCircle
          size={55}
          style={{ bottom: 25, right: 80, opacity: 0.12 }}
          delay={600}
        />
        <FloatingCircle
          size={40}
          style={{ top: 20, right: 130, opacity: 0.07 }}
          delay={1800}
        />

        <View style={{ height: STATUSBAR_HEIGHT }} />

        {/* Top row */}
        <View style={styles.headerTopRow}>
          <TouchableOpacity
            style={styles.profileArea}
            onPress={onProfilePress}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={["rgba(255,255,255,0.35)", "rgba(255,255,255,0.18)"]}
              style={styles.profileAvatar}
            >
              <Text style={styles.profileInitial}>{initial}</Text>
            </LinearGradient>
            <View style={styles.profileNameArea}>
              <View style={styles.greetingRow}>
                <Text style={styles.greetingIcon}>{greeting.icon}</Text>
                <Text style={styles.greetingText}>{greeting.text}</Text>
              </View>
              <Text style={styles.profileName} numberOfLines={1}>
                {titleName}
              </Text>
              <Text style={styles.headerRestaurantSub} numberOfLines={1}>
                {restaurantName}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={styles.headerRight}>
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
                <View style={styles.notifDot} />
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

        {/* Order type row */}
        <View style={styles.orderTypeRow}>
          <Text style={styles.pageTitleLabel}>Menu</Text>
          <View style={styles.verticalDivider} />
          <Text style={styles.inlineHint}>
            {orderType === "delivery"
              ? "Delivered to your address"
              : orderType === "takeaway"
                ? "Pick up at restaurant"
                : "Dine-In at your table"}
          </Text>
          <View style={{ flex: 1 }} />
          <LinearGradient
            colors={badge.gradient as any}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.orderTypePill}
          >
            <Text style={styles.orderTypePillEmoji}>{badge.emoji}</Text>
            <Text style={styles.orderTypePillLabel}>{badge.label}</Text>
          </LinearGradient>
        </View>

        {/* Search bar */}
        <View
          style={[styles.searchBar, searchFocused && styles.searchBarFocused]}
        >
          <Ionicons
            name="search-outline"
            size={20}
            color={searchFocused ? "#66B2A6" : "#9E9E9E"}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search dishes..."
            placeholderTextColor="#BDBDBD"
            value={searchText}
            onChangeText={onSearchChange}
            onFocus={() => onSearchFocus(true)}
            onBlur={() => onSearchFocus(false)}
            returnKeyType="search"
          />
          {searchText.length > 0 ? (
            <TouchableOpacity
              onPress={() => onSearchChange("")}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close-circle" size={18} color="#BDBDBD" />
            </TouchableOpacity>
          ) : (
            <View style={styles.searchMicBtn}>
              <Ionicons name="mic-outline" size={17} color="#66B2A6" />
            </View>
          )}
        </View>

        <View style={{ height: 8 }} />
      </LinearGradient>
      <View style={styles.headerCurve} />
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// CATEGORY TABS
// ══════════════════════════════════════════════════════════════════
const CategoryTabs = ({
  categories,
  activeId,
  onSelect,
  apiHost,
}: {
  categories: Category[];
  activeId: string;
  onSelect: (id: string) => void;
  apiHost: string;
}) => {
  const scrollRef = useRef<ScrollView>(null);

  const handleSelect = (id: string, index: number) => {
    onSelect(id);
    scrollRef.current?.scrollTo({
      x: Math.max(0, index * 100 - SCREEN_WIDTH / 3),
      animated: true,
    });
  };

  return (
    <View style={styles.categoryTabsWrapper}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryTabsContent}
        bounces={false}
      >
        {categories.map((cat, index) => {
          const isActive = activeId === cat.id;
          const thumb = resolveCategoryImageUrl(
            cat.image,
            apiHost,
            cat.updatedAt,
          );
          return (
            <TouchableOpacity
              key={cat.id}
              onPress={() => handleSelect(cat.id, index)}
              activeOpacity={0.8}
              style={styles.categoryTabItem}
            >
              {isActive ? (
                <LinearGradient
                  colors={["#3B2514", "#5A371F"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.categoryTabActive}
                >
                  {thumb ? (
                    <Image
                      source={{ uri: thumb }}
                      style={styles.categoryTabThumbActive}
                    />
                  ) : (
                    <Text style={styles.categoryTabEmojiActive}>
                      {cat.emoji}
                    </Text>
                  )}
                  <Text style={styles.categoryTabLabelActive}>{cat.name}</Text>
                </LinearGradient>
              ) : (
                <View style={styles.categoryTabDefault}>
                  {thumb ? (
                    <Image
                      source={{ uri: thumb }}
                      style={styles.categoryTabThumb}
                    />
                  ) : (
                    <Text style={styles.categoryTabEmoji}>{cat.emoji}</Text>
                  )}
                  <Text style={styles.categoryTabLabel}>{cat.name}</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════
// SUBCATEGORY TABS
// ══════════════════════════════════════════════════════════════════
const SubcategoryTabs = ({
  subcategories,
  activeId,
  onSelect,
}: {
  subcategories: Subcategory[];
  activeId: string | null;
  onSelect: (id: string) => void;
}) => {
  const scrollRef = useRef<ScrollView>(null);

  if (subcategories.length === 0) return null;

  return (
    <View style={styles.subcategoryTabsWrapper}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.subcategoryTabsContent}
        bounces={false}
      >
        {subcategories.map((sub, index) => {
          const isActive = activeId === sub.id;
          return (
            <TouchableOpacity
              key={sub.id}
              onPress={() => onSelect(sub.id)}
              activeOpacity={0.8}
              style={[
                styles.subcategoryTabItem,
                isActive && styles.subcategoryTabItemActive,
              ]}
            >
              <Text
                style={[
                  styles.subcategoryTabLabel,
                  isActive && styles.subcategoryTabLabelActive,
                ]}
              >
                {sub.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════
// FILTER CHIPS (Popular / Veg Only / Spicy) - shown below category
// ══════════════════════════════════════════════════════════════════
const FilterChips = ({
  activeFilters,
  onToggle,
}: {
  activeFilters: FilterType[];
  onToggle: (f: FilterType) => void;
}) => {
  const chips: {
    id: FilterType;
    label: string;
    emoji: string;
    activeColor: string;
    activeBg: string;
  }[] = [
    {
      id: "popular",
      label: "Popular",
      emoji: "🔥",
      activeColor: "#FF6B35",
      activeBg: "#FFF0EB",
    },
    {
      id: "veg",
      label: "Veg Only",
      emoji: "🥬",
      activeColor: "#2E7D32",
      activeBg: "#E8F5E9",
    },
    {
      id: "spicy",
      label: "Spicy",
      emoji: "🌶️",
      activeColor: "#C62828",
      activeBg: "#FFEBEE",
    },
  ];

  return (
    <View style={styles.filterChipsWrapper}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterChipsContent}
        bounces={false}
      >
        {chips.map((chip) => {
          const isActive = activeFilters.includes(chip.id);
          return (
            <TouchableOpacity
              key={chip.id}
              onPress={() => onToggle(chip.id)}
              activeOpacity={0.8}
              style={[
                styles.filterChip,
                isActive && {
                  backgroundColor: chip.activeBg,
                  borderColor: chip.activeColor,
                },
              ]}
            >
              <Text style={styles.filterChipEmoji}>{chip.emoji}</Text>
              <Text
                style={[
                  styles.filterChipText,
                  isActive && { color: chip.activeColor, fontWeight: "700" },
                ]}
              >
                {chip.label}
              </Text>
              {isActive && (
                <View
                  style={[
                    styles.filterChipCheck,
                    { backgroundColor: chip.activeColor },
                  ]}
                >
                  <Ionicons name="checkmark" size={10} color="#FFFFFF" />
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════
// MENU ITEM CARD
// ══════════════════════════════════════════════════════════════════
const MenuItemCard = ({
  item,
  onAddToCart,
  onPress,
}: {
  item: MenuItem;
  onAddToCart: (item: MenuItem, portion: PortionType, qty: number) => void;
  onPress: (item: MenuItem) => void;
}) => {
  const { API_HOST, items } = useCart();
  const [portion, setPortion] = useState<PortionType>("full");
  const addBtnScale = useRef(new Animated.Value(1)).current;
  const bgColors = getEmojiColors(item.emoji);

  // Derive qty from cart items
  const cartItem = items.find(
    (it) =>
      (it.id === `menu-${item.id}` || it.id === item.id) &&
      it.portion === portion,
  );
  const qty = cartItem ? cartItem.quantity : 0;

  const currentPrice =
    portion === "half" && item.halfPrice ? item.halfPrice : item.price;

  const rawImg = String(item.image || "").trim();
  const imageUri = rawImg
    ? /^https?:\/\//i.test(rawImg)
      ? rawImg
      : `${API_HOST.replace(/\/$/, "")}${rawImg.startsWith("/") ? "" : "/"}${rawImg}`
    : "";

  const handleAdd = () => {
    Animated.sequence([
      Animated.timing(addBtnScale, {
        toValue: 0.85,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.spring(addBtnScale, {
        toValue: 1,
        friction: 4,
        useNativeDriver: true,
      }),
    ]).start();
    onAddToCart(item, portion, 1);
  };

  const handleMinus = () => {
    onAddToCart(item, portion, -1);
  };

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={() => onPress(item)}
      style={styles.menuCard}
    >
      {/* LEFT image */}
      <View style={styles.menuCardImageArea}>
        <LinearGradient
          colors={bgColors as any}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.menuCardImageGrad}
        >
          <View style={styles.menuCardImgCircle} />
          {imageUri ? (
            <Image
              source={{ uri: imageUri }}
              style={styles.menuCardImgReal}
              resizeMode="cover"
            />
          ) : (
            <Text style={styles.menuCardEmoji}>{item.emoji}</Text>
          )}

          <View style={styles.menuCardBadges}>
            {item.isSpicy && (
              <View style={[styles.menuBadge, { backgroundColor: "#FF5252" }]}>
                <Text style={styles.menuBadgeText}>🌶️</Text>
              </View>
            )}
            {item.isVeg && (
              <View style={[styles.menuBadge, { backgroundColor: "#4CAF50" }]}>
                <Text style={styles.menuBadgeText}>🥬</Text>
              </View>
            )}
            {item.isPopular && (
              <View style={[styles.menuBadge, { backgroundColor: "#FF9800" }]}>
                <Text style={styles.menuBadgeText}>⭐</Text>
              </View>
            )}
          </View>

          {!item.isAvailable && (
            <View style={styles.unavailableOverlay}>
              <Text style={styles.unavailableText}>Unavailable</Text>
            </View>
          )}
        </LinearGradient>
      </View>

      {/* RIGHT content */}
      <View style={styles.menuCardContent}>
        <View>
          <Text style={styles.menuItemName} numberOfLines={1}>
            {item.name}
          </Text>
          <Text style={styles.menuItemDesc} numberOfLines={2}>
            {item.shortDescription || item.description}
          </Text>

          <View style={styles.menuRatingRow}>
            <Ionicons name="star" size={11} color="#FFD700" />
            <Text style={styles.menuRating}>{item.rating}</Text>
          </View>
        </View>

        {/* Portion selector */}
        {(item.isHalfAvailable || item.price > 0) && (
          <View style={styles.portionRow}>
            {item.isHalfAvailable && (
              <TouchableOpacity
                style={[
                  styles.portionBtn,
                  portion === "half" && styles.portionBtnActive,
                ]}
                onPress={() => {
                  setPortion("half");
                }}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.portionBtnLabel,
                    portion === "half" && styles.portionBtnLabelActive,
                  ]}
                >
                  ½ Half
                </Text>
                {item.halfPrice && (
                  <Text
                    style={[
                      styles.portionBtnPrice,
                      portion === "half" && styles.portionBtnPriceActive,
                    ]}
                  >
                    LKR {item.halfPrice}
                  </Text>
                )}
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[
                styles.portionBtn,
                portion === "full" && styles.portionBtnActive,
              ]}
              onPress={() => {
                setPortion("full");
              }}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.portionBtnLabel,
                  portion === "full" && styles.portionBtnLabelActive,
                ]}
              >
                Full
              </Text>
              <Text
                style={[
                  styles.portionBtnPrice,
                  portion === "full" && styles.portionBtnPriceActive,
                ]}
              >
                LKR {item.price}
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Price + Add */}
        <View style={styles.menuBottomRow}>
          <View>
            <Text style={styles.menuPricePrefix}>LKR</Text>
            <Text style={styles.menuPrice}>
              {currentPrice.toLocaleString()}
            </Text>
          </View>

          {!item.isAvailable ? (
            <View style={styles.soldOutPill}>
              <Text style={styles.soldOutText}>Sold Out</Text>
            </View>
          ) : qty === 0 ? (
            <Animated.View style={{ transform: [{ scale: addBtnScale }] }}>
              <TouchableOpacity
                onPress={handleAdd}
                activeOpacity={0.85}
                style={styles.addBtnWrapper}
              >
                <LinearGradient
                  colors={["#3B2514", "#5A371F"]}
                  style={styles.addBtnGrad}
                >
                  <Ionicons name="add" size={18} color="#FFFFFF" />
                  <Text style={styles.addBtnText}>Add</Text>
                </LinearGradient>
              </TouchableOpacity>
            </Animated.View>
          ) : (
            <View style={styles.qtyRow}>
              <TouchableOpacity
                style={styles.qtyMinus}
                onPress={handleMinus}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={qty === 1 ? "trash-outline" : "remove"}
                  size={14}
                  color={qty === 1 ? "#FF5252" : "#66B2A6"}
                />
              </TouchableOpacity>
              <Text style={styles.qtyNum}>{qty}</Text>
              <TouchableOpacity
                style={styles.qtyPlus}
                onPress={handleAdd}
                activeOpacity={0.8}
              >
                <Ionicons name="add" size={14} color="#FFF" />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};

// ══════════════════════════════════════════════════════════════════
// SECTION HEADER (Category name shown in list)
// ══════════════════════════════════════════════════════════════════
const CategorySectionHeader = ({
  category,
  title,
  count,
  apiHost,
}: {
  category: Category;
  title?: string;
  count: number;
  apiHost: string;
}) => {
  const displayTitle = title || category.name;
  const showCategoryDescription =
    displayTitle === category.name && !!category.description;
  const banner = resolveCategoryImageUrl(
    category.image,
    apiHost,
    category.updatedAt,
  );
  if (banner && !title) {
    // only show banner for main category headers, not sub-categories
    return (
      <View style={styles.categorySectionBanner}>
        <Image
          source={{ uri: banner }}
          style={styles.categorySectionBannerImage}
          resizeMode="cover"
        />
        <LinearGradient
          colors={["transparent", "rgba(0,0,0,0.78)"]}
          style={styles.categorySectionBannerGradient}
        />
        <View style={styles.categorySectionBannerTextBox} pointerEvents="none">
          <Text style={styles.categorySectionBannerTitle}>{displayTitle}</Text>
          {showCategoryDescription && (
            <Text style={styles.categorySectionBannerDescription}>
              {category.description}
            </Text>
          )}
          <Text style={styles.categorySectionBannerCount}>{count} items</Text>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.categorySectionHeader}>
      <LinearGradient
        colors={["#3B2514", "#5A371F"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.categorySectionIconBox}
      >
        <Text style={styles.categorySectionEmoji}>{category.emoji}</Text>
      </LinearGradient>
      <View style={styles.categorySectionTextArea}>
        <Text style={styles.categorySectionName}>{displayTitle}</Text>
        {showCategoryDescription && (
          <Text style={styles.categorySectionDescription}>
            {category.description}
          </Text>
        )}
        <Text style={styles.categorySectionCount}>{count} items</Text>
      </View>
      <View style={styles.categorySectionLine} />
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════
// FILTER SECTION HEADER (Popular / Veg / Spicy group header)
// ══════════════════════════════════════════════════════════════════
const FilterSectionHeader = ({ type }: { type: FilterType }) => {
  const config = {
    popular: {
      emoji: "🔥",
      label: "Popular Items",
      color: "#FF6B35",
      bg: "#FFF0EB",
    },
    veg: { emoji: "🥬", label: "Veg Only", color: "#2E7D32", bg: "#E8F5E9" },
    spicy: {
      emoji: "🌶️",
      label: "Spicy Items",
      color: "#C62828",
      bg: "#FFEBEE",
    },
  }[type];

  return (
    <View style={styles.filterSectionHeader}>
      <View
        style={[styles.filterSectionIconBox, { backgroundColor: config.bg }]}
      >
        <Text style={styles.filterSectionEmoji}>{config.emoji}</Text>
      </View>
      <View style={styles.categorySectionTextArea}>
        <Text style={[styles.filterSectionLabel, { color: config.color }]}>
          {config.label}
        </Text>
      </View>
      <View
        style={[
          styles.categorySectionLine,
          { backgroundColor: config.color + "30" },
        ]}
      />
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════
// SKELETON
// ══════════════════════════════════════════════════════════════════
const SkeletonCard = ({ index }: { index: number }) => {
  const shimmerAnim = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(shimmerAnim, {
          toValue: 0.9,
          duration: 900,
          delay: index * 100,
          useNativeDriver: true,
        }),
        Animated.timing(shimmerAnim, {
          toValue: 0.4,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, []);

  return (
    <Animated.View style={[styles.skeletonCard, { opacity: shimmerAnim }]}>
      <View style={styles.skeletonImage} />
      <View style={styles.skeletonContent}>
        <View style={styles.skeletonLine1} />
        <View style={styles.skeletonLine2} />
        <View style={styles.skeletonLine3} />
        <View style={styles.skeletonBottom} />
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// EMPTY STATE
// ══════════════════════════════════════════════════════════════════
const EmptyState = ({ onReset }: { onReset: () => void }) => (
  <View style={styles.emptyState}>
    <Text style={styles.emptyEmoji}>🔍</Text>
    <Text style={styles.emptyTitle}>No dishes found</Text>
    <Text style={styles.emptySubtitle}>Try different category or filters</Text>
    <TouchableOpacity onPress={onReset} activeOpacity={0.85}>
      <LinearGradient
        colors={["#3B2514", "#5A371F"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.emptyBtn}
      >
        <Text style={styles.emptyBtnText}>View All Items</Text>
      </LinearGradient>
    </TouchableOpacity>
  </View>
);

// ══════════════════════════════════════════════════════════════════
// FLOATING CART BAR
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
            <View
              style={[styles.floatingCartCount, { backgroundColor: "#D4AF37" }]}
            >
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
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════
/** When API returns no categories, show these placeholders */
const FALLBACK_CATEGORIES: Category[] = [
  { id: "c1", name: "Breakfast", emoji: "🥞", itemCount: 12 },
  { id: "c2", name: "Main Meals", emoji: "🍛", itemCount: 25 },
  { id: "c3", name: "Kottu", emoji: "🥘", itemCount: 8 },
  { id: "c4", name: "Appetizers & Snacks", emoji: "🍗", itemCount: 15 },
  { id: "c5", name: "Drinks", emoji: "🥤", itemCount: 10 },
  { id: "c6", name: "Tea & Coffee", emoji: "☕", itemCount: 6 },
  { id: "c7", name: "Ice Cream", emoji: "🍨", itemCount: 12 },
  { id: "c8", name: "Desserts", emoji: "🍰", itemCount: 9 },
];

export default function MenuScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    focusCategory?: string;
    focusCategorySlug?: string;
    focusCategoryName?: string;
  }>();
  const focusCategory =
    typeof params.focusCategory === "string" ? params.focusCategory : undefined;
  const focusCategorySlug =
    typeof params.focusCategorySlug === "string"
      ? params.focusCategorySlug
      : undefined;
  const focusCategoryName =
    typeof params.focusCategoryName === "string"
      ? params.focusCategoryName
      : undefined;

  const {
    customerName,
    pendingOrderMeta,
    setPendingOrderMeta,
    addItem,
    itemCount: cartCount,
    subtotal: cartTotal,
    restaurantId,
    restaurantName: ctxResName,
    setRestaurantId,
    orderType: cartOrderType,
    isSessionActive,
    API_HOST,
  } = useCart();

  /** Session (e.g. scanned table) overrides; otherwise use choice from Home / profile */
  const orderType = pendingOrderMeta?.orderType ?? cartOrderType ?? "delivery";
  const tableNumber = pendingOrderMeta?.tableNo;
  const restaurantName = ctxResName || "Eats";
  const ensureDineInSession = useCallback(() => {
    if (orderType === "dinein" && (!tableNumber || !isSessionActive)) {
      router.push("/dinein/scan");
      return false;
    }
    return true;
  }, [isSessionActive, orderType, router, tableNumber]);

  // State
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [activeCategoryId, setActiveCategoryId] = useState("all");
  const [activeSubcategoryId, setActiveSubcategoryId] = useState<string | null>(
    null,
  );
  const [searchText, setSearchText] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const headerAnim = useRef(new Animated.Value(0)).current;
  const listAnim = useRef(new Animated.Value(0)).current;
  const sectionListRef = useRef<any>(null);
  const menuFetchInFlightRef = useRef(false);

  const fetchMenu = useCallback(async () => {
    if (menuFetchInFlightRef.current) return;
    menuFetchInFlightRef.current = true;
    try {
      setLoading(true);
      setError(null);
      let resolvedRestaurantId = restaurantId;
      if (!resolvedRestaurantId) {
        let slugData: any = null;
        try {
          const slugRes = await fetch(
            `${API_HOST}/api/restaurants/slug/${encodeURIComponent(SINGLE_RESTAURANT.slug)}`,
          );
          slugData = await slugRes.json();
          if (!slugRes.ok || !slugData?.restaurant?.id) {
            slugData = null;
          }
        } catch {
          slugData = null;
        }
        resolvedRestaurantId = String(slugData?.restaurant?.id || "1");
        setRestaurantId(
          resolvedRestaurantId,
          slugData?.restaurant?.name || SINGLE_RESTAURANT.name,
        );
      }

      const url = `${API_HOST}/api/restaurants/${resolvedRestaurantId}/menu`;
      let res = await fetch(url);
      if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 1500));
        res = await fetch(url);
      }

      if (!res.ok) {
        throw new Error(`API error: ${res.status} ${res.statusText}`);
      }

      const data = await res.json();

      if (!data?.ok || !Array.isArray(data?.categories)) {
        console.error("Invalid menu response:", data);
        setError("Failed to load menu. Please try again.");
        return;
      }

      // Flatten dishes and categorize
      const allDishes: MenuItem[] = [];
      const allSubs: Subcategory[] = [];
      const allCats: Category[] = [
        { id: "all", name: "All Items", emoji: "🍽️", slug: "all" },
      ];

      data.categories.forEach((cat: any) => {
        const catId = String(cat?.id ?? "").trim();
        allCats.push({
          id: catId,
          name: cat.name,
          emoji: cat.emoji || "🍴",
          slug: cat.slug || catId,
          description: cat.description || null,
          image: cat.image ?? null,
          updatedAt: cat.updatedAt
            ? new Date(cat.updatedAt).getTime()
            : undefined,
        });

        if (Array.isArray(cat.subcategories)) {
          cat.subcategories.forEach((sub: any) => {
            allSubs.push({
              id: String(sub?.id ?? "").trim(),
              categoryId: catId,
              name: String(sub?.name ?? "").trim(),
            });
          });
        }

        if (Array.isArray(cat.dishes)) {
          cat.dishes.forEach((d: any) => {
            allDishes.push({
              ...d,
              id: String(d?.id ?? "").trim(),
              menuCode:
                d?.menuCode != null && String(d.menuCode).trim()
                  ? String(d.menuCode).trim()
                  : undefined,
              categoryId: catId,
              subcategoryId:
                d?.subcategoryId != null && String(d.subcategoryId).trim()
                  ? String(d.subcategoryId).trim()
                  : null,
              prepTime: d.prepTimeMins || 15,
              emoji: d.emoji || "🥘",
              price: Number(d.price),
              halfPrice: d.halfPrice ? Number(d.halfPrice) : undefined,
              isPopular: Boolean(
                d.isPopular ?? d.is_popular ?? d.is_best_seller ?? false,
              ),
              isVeg: Boolean(d.isVeg ?? d.is_veg ?? false),
              isSpicy: Boolean(d.isSpicy ?? d.is_spicy ?? false),
              rating: Number(d.rating) || 4.8,
              reviewCount: d.totalReviews || 0,
              totalOrders: Number(d.totalOrders ?? d.total_orders ?? 0),
            });
          });
        }
      });

      setCategories(allCats);
      setSubcategories(allSubs);
      setMenuItems(allDishes);
      setError(null);

      Animated.stagger(120, [
        Animated.spring(headerAnim, {
          toValue: 1,
          friction: 8,
          tension: 50,
          useNativeDriver: true,
        }),
        Animated.timing(listAnim, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }),
      ]).start();
    } catch (e) {
      const errorMsg = e instanceof Error ? e.message : "Failed to load menu";
      console.error("Error fetching menu:", errorMsg, e);
      setError(errorMsg);
    } finally {
      setLoading(false);
      menuFetchInFlightRef.current = false;
    }
  }, [restaurantId, API_HOST, setRestaurantId]);

  useEffect(() => {
    fetchMenu();
  }, [restaurantId, fetchMenu]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchMenu();
    setRefreshing(false);
  }, [fetchMenu]);

  // ── Category tab press → scroll to section ──
  const handleCategorySelect = (id: string) => {
    setActiveCategoryId(id);
    setActiveSubcategoryId(null); // Reset subcategory when category changes
    setSearchText("");

    // Small delay for state update then scroll
    setTimeout(() => {
      if (id === "all") {
        // Scroll to top
        sectionListRef.current?.scrollToLocation({
          sectionIndex: 0,
          itemIndex: 0,
          animated: true,
          viewOffset: 0,
        });
      } else {
        // Find section index for this category
        const sections = buildSections();
        const sectionIndex = sections.findIndex((s) => s.categoryId === id);
        if (sectionIndex >= 0) {
          try {
            sectionListRef.current?.scrollToLocation({
              sectionIndex,
              itemIndex: 0,
              animated: true,
              viewOffset: 0,
            });
          } catch (_) {}
        }
      }
    }, 100);
  };

  const handleSubcategorySelect = (id: string) => {
    setActiveSubcategoryId(id);
    // Find section index for this subcategory
    const sections = buildSections();
    const sectionIndex = sections.findIndex((s) => s.key === `sub:${id}`);
    if (sectionIndex >= 0) {
      try {
        sectionListRef.current?.scrollToLocation({
          sectionIndex,
          itemIndex: 0,
          animated: true,
          viewOffset: 0,
        });
      } catch (_) {}
    }
  };

  const normalizeCategoryKey = (value?: string | null) =>
    String(value || "")
      .trim()
      .toLowerCase()
      .replace(/&/g, "and")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

  /** Home → Categories: open menu on the matching section */
  useEffect(() => {
    if (!focusCategory || loading) return;
    const target = categories.find((c) => {
      if (c.id === focusCategory) return true;
      const wantedKeys = [
        focusCategory,
        focusCategorySlug,
        focusCategoryName,
      ].map(normalizeCategoryKey);
      const currentKeys = [c.id, c.slug, c.name].map(normalizeCategoryKey);
      return wantedKeys.some(
        (wanted) => wanted && currentKeys.includes(wanted),
      );
    });
    if (!target) return;
    const t = setTimeout(() => handleCategorySelect(target.id), 280);
    return () => clearTimeout(t);
  }, [
    focusCategory,
    focusCategorySlug,
    focusCategoryName,
    loading,
    categories,
  ]);

  // ── Build sections for SectionList ──
  const buildSections = () => {
    // Get base items filtered by search
    let baseItems = menuItems.filter((item) => {
      if (searchText === "") return true;
      return (
        item.name.toLowerCase().includes(searchText.toLowerCase()) ||
        item.description.toLowerCase().includes(searchText.toLowerCase())
      );
    });

    // No filter → group by category
    const categoriesToShow =
      activeCategoryId === "all"
        ? categories.filter((c) => c.id !== "all")
        : categories.filter((c) => c.id === activeCategoryId);

    const sections: {
      key: string;
      categoryId: string;
      title: string;
      data: MenuItem[];
    }[] = [];

    if (activeCategoryId === "all" && searchText.trim() === "") {
      const popularItems = baseItems
        .filter((item) => item.totalOrders > 0 || item.isPopular)
        .sort((a, b) => {
          if (b.totalOrders !== a.totalOrders) {
            return b.totalOrders - a.totalOrders;
          }
          if (Number(b.rating) !== Number(a.rating)) {
            return Number(b.rating) - Number(a.rating);
          }
          return a.name.localeCompare(b.name);
        })
        .slice(0, 12);
      if (popularItems.length > 0) {
        sections.push({
          key: "popular",
          categoryId: "popular",
          title: "Popular Items",
          data: popularItems.map((item) => ({
            ...item,
            _sectionKey: "popular",
          })),
        });
      }
    }

    categoriesToShow.forEach((cat) => {
      let catItems = baseItems.filter((item) => item.categoryId === cat.id);
      if (activeCategoryId !== "all" && activeSubcategoryId) {
        catItems = catItems.filter(
          (item) => item.subcategoryId === activeSubcategoryId,
        );
      }
      if (catItems.length > 0) {
        // Group by subcategory
        const subsInCat = subcategories
          .filter((sub) => sub.categoryId === cat.id)
          .map((sub) => sub.id)
          .filter((sid) => catItems.some((item) => item.subcategoryId === sid));

        if (subsInCat.length > 0) {
          // Add items without subcategory first
          const noSubItems = catItems.filter((i) => !i.subcategoryId);
          if (noSubItems.length > 0) {
            sections.push({
              key: `${cat.id}-nosub`,
              categoryId: cat.id,
              title: cat.name,
              data: noSubItems.map((item) => ({
                ...item,
                _sectionKey: `cat:${cat.id}:nosub`,
              })),
            });
          }

          // Add subcategory sections
          subsInCat.forEach((sid) => {
            const sub = subcategories.find((s) => s.id === sid);
            const subItems = catItems.filter((i) => i.subcategoryId === sid);
            if (subItems.length > 0) {
              sections.push({
                key: `sub:${sid}`,
                categoryId: cat.id,
                title: sub ? sub.name : cat.name,
                data: subItems.map((item) => ({
                  ...item,
                  _sectionKey: `sub:${sid}`,
                })),
              });
            }
          });
        } else {
          sections.push({
            key: cat.id,
            categoryId: cat.id,
            title: cat.name,
            data: catItems.map((item) => ({
              ...item,
              _sectionKey: `cat:${cat.id}`,
            })),
          });
        }
      }
    });

    return sections;
  };

  const sections = buildSections();
  const totalItems = sections.reduce((s, sec) => s + sec.data.length, 0);

  // Add to cart
  const handleAddToCart = (
    item: MenuItem,
    portion: PortionType,
    qty: number,
  ) => {
    if (!ensureDineInSession()) return;

    const price =
      portion === "half" && item.halfPrice ? item.halfPrice : item.price;

    const rawImg = String(item.image || "").trim();
    let cartImage: string | undefined;
    if (rawImg) {
      cartImage = /^https?:\/\//i.test(rawImg)
        ? rawImg
        : `${API_HOST.replace(/\/$/, "")}${rawImg.startsWith("/") ? "" : "/"}${rawImg}`;
    } else {
      cartImage = item.emoji;
    }

    addItem({
      id: `menu-${item.id}`,
      menuCode: item.menuCode || item.id,
      name: `${item.name} (${portion.toUpperCase()})`,
      price: price,
      image: cartImage,
      desc: item.description,
      portion: portion,
      quantity: qty,
    });
  };

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={styles.screen}>
        <StatusBar
          translucent
          backgroundColor="transparent"
          barStyle="light-content"
        />

        {/* HEADER */}
        <MenuHeader
          customerName={customerName}
          restaurantName={restaurantName}
          orderType={orderType}
          cartCount={cartCount}
          searchText={searchText}
          onSearchChange={(t) => {
            setSearchText(t);
          }}
          onSearchFocus={setSearchFocused}
          onCartPress={() => {
            if (ensureDineInSession()) router.push("/cart/checkout");
          }}
          onNotificationPress={() => {}}
          onProfilePress={() => router.push("/profile")}
          searchFocused={searchFocused}
          headerAnim={headerAnim}
        />

        {/* CATEGORY TABS */}
        <CategoryTabs
          categories={categories}
          activeId={activeCategoryId}
          onSelect={handleCategorySelect}
          apiHost={API_HOST}
        />

        {/* SUBCATEGORY TABS */}
        {activeCategoryId !== "all" && (
          <SubcategoryTabs
            subcategories={subcategories.filter(
              (sub) =>
                sub.categoryId === activeCategoryId &&
                menuItems.some((item) => item.subcategoryId === sub.id),
            )}
            activeId={activeSubcategoryId}
            onSelect={handleSubcategorySelect}
          />
        )}

        {/* RESULTS BAR */}
        {!loading && (
          <View style={styles.resultsBar}>
            <Text style={styles.resultsText}>
              {totalItems} item{totalItems !== 1 ? "s" : ""}
              {searchText ? ` for "${searchText}"` : ""}
            </Text>
            {searchText && (
              <TouchableOpacity
                onPress={() => {
                  setSearchText("");
                }}
                activeOpacity={0.7}
                style={styles.clearFiltersBtn}
              >
                <Ionicons name="close-circle" size={14} color="#FF7A3C" />
                <Text style={styles.clearFiltersText}>Clear</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {/* CONTENT */}
        <Animated.View style={[{ flex: 1 }, { opacity: listAnim }]}>
          {loading ? (
            <ScrollView
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
            >
              {[0, 1, 2, 3].map((i) => (
                <SkeletonCard key={i} index={i} />
              ))}
            </ScrollView>
          ) : error ? (
            <ScrollView
              contentContainerStyle={[
                styles.listContent,
                { justifyContent: "center" },
              ]}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  colors={["#FF7A3C"]}
                  tintColor="#FF7A3C"
                />
              }
            >
              <View style={{ alignItems: "center", justifyContent: "center" }}>
                <Ionicons
                  name="alert-circle-outline"
                  size={64}
                  color="#FF7A3C"
                />
                <Text
                  style={[
                    styles.emptyStateText,
                    { marginTop: 16, textAlign: "center" },
                  ]}
                >
                  {error}
                </Text>
                <TouchableOpacity
                  onPress={() => fetchMenu()}
                  style={[
                    styles.retryBtn,
                    {
                      marginTop: 16,
                      paddingHorizontal: 24,
                      paddingVertical: 12,
                      backgroundColor: "#FF7A3C",
                      borderRadius: 8,
                    },
                  ]}
                >
                  <Text style={{ color: "#fff", fontWeight: "600" }}>
                    Try Again
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          ) : sections.length === 0 ? (
            <EmptyState
              onReset={() => {
                setSearchText("");
                setActiveCategoryId("all");
              }}
            />
          ) : (
            <SectionList
              ref={sectionListRef}
              sections={sections}
              keyExtractor={(item, index) =>
                `${item._sectionKey ?? "row"}-${item.id}-${index}`
              }
              contentContainerStyle={[
                styles.listContent,
                { paddingBottom: cartCount > 0 ? 200 : 140 },
              ]}
              showsVerticalScrollIndicator={false}
              stickySectionHeadersEnabled={false}
              refreshControl={
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={onRefresh}
                  colors={["#FF7A3C"]}
                  tintColor="#FF7A3C"
                />
              }
              // ── Section Header ──
              renderSectionHeader={({ section }) => {
                if (section.key === "popular") {
                  return (
                    <View style={styles.categorySectionHeader}>
                      <View style={styles.categorySectionInfo}>
                        <Text style={styles.categorySectionEmoji}>🔥</Text>
                        <View>
                          <Text style={styles.categorySectionTitle}>
                            Popular Items
                          </Text>
                          <Text style={styles.categorySectionCount}>
                            {section.data.length} items
                          </Text>
                        </View>
                      </View>
                      <View style={styles.categorySectionLine} />
                    </View>
                  );
                }
                const cat = categories.find((c) => c.id === section.categoryId);
                if (!cat) return null;
                return (
                  <CategorySectionHeader
                    category={cat}
                    title={section.title}
                    count={section.data.length}
                    apiHost={API_HOST}
                  />
                );
              }}
              // ── Item ──
              renderItem={({ item }) => (
                <View style={{ marginBottom: 14 }}>
                  <MenuItemCard
                    item={item}
                    onAddToCart={handleAddToCart}
                    onPress={(item) => router.push(`/dish/${item.id}`)}
                  />
                </View>
              )}
              // ── Section footer spacer ──
              renderSectionFooter={() => <View style={{ height: 8 }} />}
              // ── Scroll to top on scroll error ──
              onScrollToIndexFailed={() => {
                sectionListRef.current?.scrollToLocation({
                  sectionIndex: 0,
                  itemIndex: 0,
                  animated: true,
                });
              }}
            />
          )}
        </Animated.View>

        {/* ACTIVE DINE-IN SESSION BANNER */}
        <ActiveSessionBanner />

        {/* FLOATING CART BAR */}
        <FloatingCartBar
          cartCount={cartCount}
          cartTotal={cartTotal}
          onPress={() => {
            if (ensureDineInSession()) router.push("/cart/checkout");
          }}
          visible={cartCount > 0}
        />

        <FooterNav />
      </View>
    </GestureHandlerRootView>
  );
}

// ─── STYLES ──────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F5F6FA" },

  // Header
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
    backgroundColor: "#F5F6FA",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    marginBottom: 14,
  },
  profileArea: { flexDirection: "row", alignItems: "center", gap: 10, flex: 1 },
  profileAvatar: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.4)",
  },
  profileInitial: { fontSize: 20, fontWeight: "800", color: "#FFFFFF" },
  profileNameArea: { flex: 1 },
  greetingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 2,
  },
  greetingIcon: { fontSize: 12 },
  greetingText: {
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
    marginTop: 2,
    maxWidth: SCREEN_WIDTH * 0.48,
  },
  headerRight: { alignItems: "flex-end", gap: 8 },
  iconsRow: { flexDirection: "row", alignItems: "center", gap: 8 },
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
    backgroundColor: "#FF5252",
    borderWidth: 1.5,
    borderColor: "#3B2514",
  },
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
  cartBadgeText: { fontSize: 9, fontWeight: "800", color: "#FFFFFF" },
  orderTypeRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  pageTitleLabel: {
    fontSize: 20,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  verticalDivider: {
    width: 1.5,
    height: 16,
    backgroundColor: "rgba(255,255,255,0.3)",
    mx: 10,
    marginHorizontal: 10,
  },
  inlineHint: {
    fontSize: 13,
    color: "rgba(255,255,255,0.85)",
    fontWeight: "600",
  },
  orderTypePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  orderTypePillEmoji: { fontSize: 13 },
  orderTypePillLabel: { fontSize: 11, fontWeight: "700", color: "#FFFFFF" },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 4,
    gap: 10,
    borderWidth: 1.5,
    borderColor: "transparent",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  searchBarFocused: {
    borderColor: "#66B2A6",
    shadowColor: "#66B2A6",
    shadowOpacity: 0.15,
  },
  searchInput: { flex: 1, height: 46, fontSize: 14, color: "#212121" },
  searchMicBtn: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#F5EFE6",
    alignItems: "center",
    justifyContent: "center",
  },

  // Category Tabs
  categoryTabsWrapper: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    zIndex: 9,
    marginTop: -8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 3,
  },
  categoryTabsContent: { paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  categoryTabItem: { borderRadius: 20, overflow: "hidden" },
  categoryTabActive: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
  },
  categoryTabDefault: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
    backgroundColor: "#F5F5F5",
  },
  categoryTabEmojiActive: { fontSize: 16 },
  categoryTabEmoji: { fontSize: 16 },
  categoryTabLabelActive: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  categoryTabLabel: { fontSize: 13, fontWeight: "500", color: "#757575" },
  categoryTabThumb: {
    width: 22,
    height: 22,
    borderRadius: 7,
    backgroundColor: "#EEE",
  },
  categoryTabThumbActive: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.85)",
    backgroundColor: "rgba(255,255,255,0.25)",
  },

  // Subcategory Tabs
  subcategoryTabsWrapper: {
    backgroundColor: "#FFFFFF",
    borderBottomWidth: 1,
    borderBottomColor: "#F0F0F0",
    zIndex: 8,
  },
  subcategoryTabsContent: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
  },
  subcategoryTabItem: {
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 12,
    backgroundColor: "#F8F9FA",
    borderWidth: 1.5,
    borderColor: "#F0F0F0",
  },
  subcategoryTabItemActive: {
    backgroundColor: "#F5EFE6",
    borderColor: "#D4AF37",
  },
  subcategoryTabLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#757575",
  },
  subcategoryTabLabelActive: {
    color: "#3B2514",
  },

  // Results Bar
  resultsBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: "#F5F6FA",
  },
  resultsText: { fontSize: 13, fontWeight: "500", color: "#9E9E9E" },
  clearFiltersBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: "#F5EFE6",
  },
  clearFiltersText: { fontSize: 13, fontWeight: "700", color: "#3B2514" },

  // List
  listContent: { paddingHorizontal: 16, paddingTop: 8 },

  // Category Section Header
  categorySectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    gap: 12,
  },
  categorySectionIconBox: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  categorySectionEmoji: { fontSize: 18 },
  categorySectionTextArea: { flex: 0 },
  categorySectionName: {
    fontSize: 16,
    fontWeight: "800",
    color: "#212121",
    letterSpacing: -0.2,
  },
  categorySectionDescription: {
    maxWidth: SCREEN_WIDTH - 112,
    fontSize: 11,
    color: "#757575",
    lineHeight: 15,
    marginTop: 2,
  },
  categorySectionCount: {
    fontSize: 11,
    color: "#9E9E9E",
    marginTop: 1,
  },
  categorySectionLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: "#F0F0F0",
    marginLeft: 8,
  },
  categorySectionBanner: {
    width: SCREEN_WIDTH,
    marginLeft: -16,
    marginRight: -16,
    marginBottom: 14,
    height: Math.min(240, SCREEN_WIDTH * 0.48),
    overflow: "hidden",
    backgroundColor: "#E8E8E8",
  },
  categorySectionBannerImage: {
    ...StyleSheet.absoluteFillObject,
    width: SCREEN_WIDTH,
  },
  categorySectionBannerGradient: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    height: 100,
  },
  categorySectionBannerTextBox: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 14,
  },
  categorySectionBannerTitle: {
    fontSize: 20,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: -0.3,
    textShadowColor: "rgba(0,0,0,0.35)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  categorySectionBannerDescription: {
    maxWidth: SCREEN_WIDTH - 32,
    fontSize: 11,
    fontWeight: "600",
    color: "rgba(255,255,255,0.9)",
    lineHeight: 15,
    marginTop: 3,
  },
  categorySectionBannerCount: {
    fontSize: 12,
    fontWeight: "700",
    color: "rgba(255,255,255,0.92)",
    marginTop: 4,
  },

  // Menu Card
  menuCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    flexDirection: "row",
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 3,
  },
  menuCardImageArea: { width: 120 },
  menuCardImageGrad: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    minHeight: 135,
    overflow: "hidden",
    position: "relative",
  },
  menuCardImgCircle: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: "rgba(255,255,255,0.45)",
    top: -20,
    right: -20,
  },
  menuCardImgReal: {
    width: "100%",
    height: "100%",
    position: "absolute",
  },
  menuCardEmoji: { fontSize: 52, zIndex: 1 },
  menuCardBadges: {
    position: "absolute",
    top: 8,
    left: 8,
    flexDirection: "column",
    gap: 3,
  },
  menuBadge: {
    paddingHorizontal: 5,
    paddingVertical: 3,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  menuBadgeText: { fontSize: 10 },
  unavailableOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  unavailableText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
  },
  menuCardContent: { flex: 1, padding: 14, justifyContent: "space-between" },
  menuItemName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#212121",
    marginBottom: 3,
  },
  menuItemDesc: {
    fontSize: 12,
    color: "#9E9E9E",
    lineHeight: 16,
    marginBottom: 6,
  },
  menuRatingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginBottom: 8,
  },
  menuRating: { fontSize: 11, fontWeight: "700", color: "#424242" },
  menuReviews: { fontSize: 10, color: "#BDBDBD" },
  menuDot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: "#BDBDBD",
    marginHorizontal: 2,
  },
  menuOrders: { fontSize: 10, color: "#BDBDBD" },
  portionRow: { flexDirection: "row", gap: 6, marginBottom: 8 },
  portionBtn: {
    flex: 1,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#E8E8E8",
    backgroundColor: "#FAFAFA",
    alignItems: "center",
  },
  portionBtnActive: { borderColor: "#D4AF37", backgroundColor: "#F5EFE6" },
  portionBtnLabel: { fontSize: 11, fontWeight: "600", color: "#9E9E9E" },
  portionBtnLabelActive: { color: "#3B2514" },
  portionBtnPrice: { fontSize: 10, color: "#BDBDBD", marginTop: 1 },
  portionBtnPriceActive: { color: "#3B2514" },
  menuBottomRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
  },
  menuPricePrefix: { fontSize: 10, color: "#9E9E9E", fontWeight: "500" },
  menuPrice: { fontSize: 17, fontWeight: "800", color: "#3B2514" },
  addBtnWrapper: { borderRadius: 12, overflow: "hidden" },
  addBtnGrad: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
  },
  addBtnText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  qtyRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
    borderRadius: 10,
    padding: 2,
    gap: 1,
  },
  qtyMinus: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  qtyNum: {
    width: 26,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "700",
    color: "#212121",
  },
  qtyPlus: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "#3B2514",
    alignItems: "center",
    justifyContent: "center",
  },
  addonsHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 6,
  },
  addonsHintText: { fontSize: 11, fontWeight: "500", color: "#66B2A6" },
  soldOutPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: "#F5F5F5",
  },
  soldOutText: { fontSize: 12, fontWeight: "600", color: "#BDBDBD" },

  // Skeleton
  skeletonCard: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 14,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 2,
    height: 155,
  },
  skeletonImage: { width: 120, height: "100%", backgroundColor: "#EEEEEE" },
  skeletonContent: { flex: 1, padding: 14, gap: 8, justifyContent: "center" },
  skeletonLine1: {
    height: 16,
    width: "80%",
    borderRadius: 8,
    backgroundColor: "#EEEEEE",
  },
  skeletonLine2: {
    height: 12,
    width: "100%",
    borderRadius: 6,
    backgroundColor: "#F5F5F5",
  },
  skeletonLine3: {
    height: 12,
    width: "60%",
    borderRadius: 6,
    backgroundColor: "#F5F5F5",
  },
  skeletonBottom: {
    height: 36,
    width: "100%",
    borderRadius: 10,
    backgroundColor: "#EEEEEE",
    marginTop: 4,
  },

  // Empty State
  emptyState: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    paddingVertical: 60,
  },
  emptyEmoji: { fontSize: 64, marginBottom: 16 },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#424242",
    marginBottom: 8,
    textAlign: "center",
  },
  emptySubtitle: {
    fontSize: 14,
    color: "#9E9E9E",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 22,
  },
  emptyBtn: { paddingHorizontal: 28, paddingVertical: 14, borderRadius: 14 },
  emptyBtnText: { fontSize: 15, fontWeight: "700", color: "#FFFFFF" },

  // Floating Cart Bar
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
  floatingCartLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  floatingCartCount: {
    width: 28,
    height: 28,
    borderRadius: 9,
    backgroundColor: "#D4AF37",
    alignItems: "center",
    justifyContent: "center",
  },
  floatingCartCountText: { fontSize: 13, fontWeight: "800", color: "#FFFFFF" },
  floatingCartLabel: { fontSize: 15, fontWeight: "600", color: "#FFFFFF" },
  floatingCartRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  floatingCartPrice: { fontSize: 17, fontWeight: "800", color: "#FFFFFF" },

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
  modalHeader: { padding: 30, alignItems: "center" },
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
    textAlign: "center",
    width: "100%",
  },
});
