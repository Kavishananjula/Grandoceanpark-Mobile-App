import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
    Alert,
    Animated,
    Dimensions,
    Image,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import {
    GestureHandlerRootView,
    Swipeable,
} from "react-native-gesture-handler";
import FooterNav from "../../components/FooterNav";
import { customerDisplayName } from "../../constants/headerDisplay";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const STATUSBAR_HEIGHT =
  StatusBar.currentHeight || (Platform.OS === "ios" ? 44 : 0);

type OrderType = "delivery" | "takeaway" | "dinein";
type PaymentType = "cash" | "card";

interface CartItem {
  /** Unique cart line (portion + addons) — use for qty/remove */
  lineKey: string;
  id: string;
  name: string;
  emoji: string;
  /** Resolved photo URL when `line.image` was a path or https URL */
  imageUri: string | null;
  portion: "half" | "full";
  quantity: number;
  /** Unit price for this line (addons already included in CartContext) */
  unitPrice: number;
  addons: { name: string; price: number }[];
}

function cartLineToThumb(
  image: string | undefined,
  apiHost: string,
): { imageUri: string | null; emoji: string } {
  const raw = String(image || "").trim();
  if (!raw) return { imageUri: null, emoji: "🍽️" };
  if (/^https?:\/\//i.test(raw)) return { imageUri: raw, emoji: "🍽️" };
  if (
    raw.startsWith("/") ||
    raw.includes("uploads") ||
    /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(raw)
  ) {
    const base = apiHost.replace(/\/$/, "");
    return {
      imageUri: `${base}${raw.startsWith("/") ? "" : "/"}${raw}`,
      emoji: "🍽️",
    };
  }
  return { imageUri: null, emoji: raw };
}

const MOCK_CART: CartItem[] = [
  {
    lineKey: "m1",
    id: "1",
    name: "Chicken Fried Rice",
    emoji: "🍚",
    imageUri: null,
    portion: "full",
    quantity: 2,
    unitPrice: 450,
    addons: [
      { name: "Extra Cheese", price: 100 },
      { name: "Egg", price: 50 },
    ],
  },
  {
    lineKey: "m2",
    id: "2",
    name: "Seafood Kottu",
    emoji: "🥘",
    imageUri: null,
    portion: "half",
    quantity: 1,
    unitPrice: 380,
    addons: [],
  },
  {
    lineKey: "m3",
    id: "3",
    name: "Chicken Submarine",
    emoji: "🥪",
    imageUri: null,
    portion: "full",
    quantity: 1,
    unitPrice: 650,
    addons: [{ name: "Extra Mayo", price: 50 }],
  },
];

const ORDER_TYPES = [
  {
    id: "delivery" as OrderType,
    label: "Delivery",
    emoji: "🛵",
    time: "30-45 min",
    gradient: ["#FF9347", "#FF7A3C"],
  },
  {
    id: "takeaway" as OrderType,
    label: "Takeaway",
    emoji: "🥡",
    time: "15-20 min",
    gradient: ["#667eea", "#764ba2"],
  },
  {
    id: "dinein" as OrderType,
    label: "Dine In",
    emoji: "🍽️",
    time: "Instant",
    gradient: ["#3B2514", "#5A371F", "#D4AF37"],
  },
];

const getGreeting = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { text: "Good Morning", icon: "☀️" };
  if (h >= 12 && h < 17) return { text: "Good Afternoon", icon: "🌤️" };
  if (h >= 17 && h < 21) return { text: "Good Evening", icon: "🌆" };
  return { text: "Good Night", icon: "🌙" };
};

// ─── Payment methods per order type ──────────────────────────────
const getPaymentMethods = (orderType: OrderType) => {
  switch (orderType) {
    case "delivery":
      return [
        {
          id: "cash" as PaymentType,
          label: "Cash on Delivery",
          description: "Pay when you receive",
          icon: "cash-outline",
          iconColor: "#4CAF50",
          bgColor: "#E8F5E9",
        },
        {
          id: "card" as PaymentType,
          label: "Credit / Debit Card",
          description: "Visa, Mastercard",
          icon: "card-outline",
          iconColor: "#2196F3",
          bgColor: "#E3F2FD",
        },
      ];
    case "takeaway":
      return [
        {
          id: "cash" as PaymentType,
          label: "Cash at Counter",
          description: "Pay at restaurant counter",
          icon: "cash-outline",
          iconColor: "#4CAF50",
          bgColor: "#E8F5E9",
        },
      ];
    case "dinein":
      return [
        {
          id: "cash" as PaymentType,
          label: "Cash Payment",
          description: "Pay to waiter at table",
          icon: "cash-outline",
          iconColor: "#4CAF50",
          bgColor: "#E8F5E9",
        },
      ];
    default:
      return [];
  }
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
          duration: 3500,
          delay,
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: 3500,
          useNativeDriver: true,
        }),
      ]),
    ).start();
  }, []);
  const translateY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -15],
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

// ─── HEADER ───────────────────────────────────────────────────────
const CheckoutHeader = ({
  customerName,
  restaurantName,
  orderType,
  itemCount,
  onBack,
  headerAnim,
}: {
  customerName: string;
  restaurantName: string;
  orderType: OrderType;
  itemCount: number;
  onBack: () => void;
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
          gradient: ["#FF9347", "#FF7A3C"],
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
          gradient: ["#3B2514", "#5A371F", "#D4AF37"],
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
        colors={["#3B2514", "#5A371F", "#D4AF37"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <FloatingCircle
          size={140}
          style={{ top: -45, right: -35, opacity: 0.1 }}
          delay={0}
        />
        <FloatingCircle
          size={80}
          style={{ top: 25, left: -20, opacity: 0.08 }}
          delay={1000}
        />
        <FloatingCircle
          size={50}
          style={{ bottom: 20, right: 70, opacity: 0.12 }}
          delay={600}
        />
        <View style={{ height: STATUSBAR_HEIGHT }} />

        {/* TOP ROW */}
        <View style={styles.headerTopRow}>
          <View style={styles.headerLeft}>
            <TouchableOpacity
              style={styles.backBtn}
              onPress={onBack}
              activeOpacity={0.8}
            >
              <View style={styles.backBtnInner}>
                <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
              </View>
            </TouchableOpacity>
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
          </View>

          <View style={styles.headerRight} />
        </View>

        {/* ORDER TYPE ROW */}
        <View style={styles.orderTypeRow}>
          <Text style={styles.pageTitleLabel}>Checkout</Text>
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

        <View style={{ height: 8 }} />
      </LinearGradient>
      <View style={styles.headerCurve} />
    </Animated.View>
  );
};

// ─── ORDER TYPE SWITCHER ──────────────────────────────────────────
const OrderTypeSwitcher = ({
  selected,
  onChange,
}: {
  selected: OrderType;
  onChange: (t: OrderType) => void;
}) => {
  const slideAnim = useRef(new Animated.Value(0)).current;
  const selectedIndex = ORDER_TYPES.findIndex((t) => t.id === selected);
  const tabWidth = (SCREEN_WIDTH - 32 - 8) / 3;
  const selectedType = ORDER_TYPES.find((t) => t.id === selected)!;

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: selectedIndex,
      friction: 8,
      tension: 60,
      useNativeDriver: true,
    }).start();
  }, [selectedIndex]);

  const translateX = slideAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0, tabWidth + 2, (tabWidth + 2) * 2],
  });

  return (
    <View style={styles.switcherSection}>
      <View style={styles.switcherContainer}>
        <Animated.View
          style={[
            styles.switcherSlider,
            { width: tabWidth, transform: [{ translateX }] },
          ]}
        >
          <LinearGradient
            colors={selectedType.gradient as any}
            style={StyleSheet.absoluteFillObject}
          />
        </Animated.View>
        {ORDER_TYPES.map((type) => {
          const isActive = selected === type.id;
          return (
            <TouchableOpacity
              key={type.id}
              style={[styles.switcherTab, { width: tabWidth }]}
              onPress={() => onChange(type.id)}
              activeOpacity={0.8}
            >
              <Text style={styles.switcherEmoji}>{type.emoji}</Text>
              <Text
                style={[
                  styles.switcherLabel,
                  isActive && styles.switcherLabelActive,
                ]}
              >
                {type.label}
              </Text>
              <Text
                style={[
                  styles.switcherSub,
                  isActive && styles.switcherSubActive,
                ]}
              >
                {type.time}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
      <View style={styles.switcherInfoCard}>
        <Text style={styles.switcherInfoEmoji}>{selectedType.emoji}</Text>
        <View style={styles.switcherInfoText}>
          <Text style={styles.switcherInfoTitle}>
            {selectedType.label} Selected
          </Text>
          <Text style={styles.switcherInfoSub}>Est. {selectedType.time}</Text>
        </View>
        <View
          style={[
            styles.switcherActiveBadge,
            { backgroundColor: selectedType.gradient[0] + "20" },
          ]}
        >
          <Text
            style={[
              styles.switcherActiveBadgeText,
              { color: selectedType.gradient[0] },
            ]}
          >
            Active
          </Text>
        </View>
      </View>
    </View>
  );
};

// ─── SECTION CARD ─────────────────────────────────────────────────
const SectionCard = ({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) => (
  <View style={styles.sectionCardWrapper}>
    <Text style={styles.sectionCardTitle}>{title}</Text>
    <View style={styles.sectionCardBody}>{children}</View>
  </View>
);

// ─── CART ITEM CARD ───────────────────────────────────────────────
const CartItemCard = ({
  item,
  onUpdateQty,
  onRemove,
}: {
  item: CartItem;
  onUpdateQty: (lineKey: string, qty: number) => void;
  onRemove: (lineKey: string) => void;
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const itemTotal = item.unitPrice * item.quantity;

  const handleQty = (delta: number) => {
    const newQty = item.quantity + delta;
    if (newQty < 1) {
      onRemove(item.lineKey);
      return;
    }
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 1.04,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 5,
        useNativeDriver: true,
      }),
    ]).start();
    onUpdateQty(item.lineKey, newQty);
  };

  const renderRightActions = () => (
    <TouchableOpacity
      style={styles.swipeDeleteBtn}
      onPress={() => onRemove(item.lineKey)}
      activeOpacity={0.9}
    >
      <LinearGradient
        colors={["#FF5252", "#D32F2F"]}
        style={styles.swipeDeleteGrad}
      >
        <Ionicons name="trash" size={20} color="#FFF" />
        <Text style={styles.swipeDeleteText}>Remove</Text>
      </LinearGradient>
    </TouchableOpacity>
  );

  return (
    <Swipeable
      renderRightActions={renderRightActions}
      friction={2}
      rightThreshold={80}
    >
      <Animated.View
        style={[styles.cartItemCard, { transform: [{ scale: scaleAnim }] }]}
      >
        <View style={styles.cartItemImg}>
          {item.imageUri ? (
            <Image
              source={{ uri: item.imageUri }}
              style={styles.cartItemImgPhoto}
              resizeMode="cover"
            />
          ) : (
            <LinearGradient
              colors={["#FFF5F0", "#FFE8D9"]}
              style={styles.cartItemImgGrad}
            >
              <Text style={styles.cartItemEmoji}>{item.emoji}</Text>
            </LinearGradient>
          )}
        </View>
        <View style={styles.cartItemBody}>
          <View style={styles.cartItemTopRow}>
            <Text style={styles.cartItemName} numberOfLines={1}>
              {item.name}
            </Text>
            <View
              style={[
                styles.portionBadge,
                item.portion === "half"
                  ? styles.portionHalf
                  : styles.portionFull,
              ]}
            >
              <Text style={styles.portionText}>
                {item.portion === "half" ? "½ Half" : "Full"}
              </Text>
            </View>
          </View>
          {item.addons.length > 0 && (
            <View style={styles.addonsRow}>
              <Ionicons name="add-circle" size={11} color="#FF7A3C" />
              <Text style={styles.addonsText} numberOfLines={1}>
                {item.addons.map((a) => a.name).join(", ")}
              </Text>
            </View>
          )}
          <View style={styles.cartItemBottomRow}>
            <View style={styles.itemPriceArea}>
              <Text style={styles.itemPricePrefix}>LKR</Text>
              <Text style={styles.itemPriceValue}>
                {itemTotal.toLocaleString()}
              </Text>
            </View>
            <View style={styles.qtyStepper}>
              <TouchableOpacity
                style={styles.qtyBtn}
                onPress={() => handleQty(-1)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name={item.quantity === 1 ? "trash-outline" : "remove"}
                  size={14}
                  color={item.quantity === 1 ? "#FF5252" : "#FF7A3C"}
                />
              </TouchableOpacity>
              <Text style={styles.qtyValue}>{item.quantity}</Text>
              <TouchableOpacity
                style={[styles.qtyBtn, styles.qtyBtnPlus]}
                onPress={() => handleQty(1)}
                activeOpacity={0.7}
              >
                <Ionicons name="add" size={14} color="#FFF" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Animated.View>
    </Swipeable>
  );
};

// ─── DELIVERY SECTION ─────────────────────────────────────────────
const DeliverySection = ({
  address,
  restaurantName,
  onAddressChange,
  onUseLocation,
  locating,
}: {
  address: string;
  restaurantName: string;
  onAddressChange: (t: string) => void;
  onUseLocation: () => void;
  locating: boolean;
}) => (
  <SectionCard title="Delivery Address">
    <View style={styles.deliveryCard}>
      <LinearGradient colors={["#E3F2FD", "#BBDEFB"]} style={styles.mapPreview}>
        <View style={styles.mapGridOverlay}>
          {[...Array(8)].map((_, i) => (
            <View key={i} style={styles.mapGridLine} />
          ))}
        </View>
        <View style={styles.mapPinWrapper}>
          <LinearGradient colors={["#FF9347", "#FF7A3C"]} style={styles.mapPin}>
            <View style={styles.mapPinDot} />
          </LinearGradient>
          <View style={styles.mapPinShadow} />
        </View>
      </LinearGradient>
      <View style={styles.addressContent}>
        <View style={styles.addressIconCol}>
          <View style={styles.addressDotGreen} />
          <View style={styles.addressConnectLine} />
          <View style={styles.addressDotOrange} />
        </View>
        <View style={styles.addressTextCol}>
          <View>
            <Text style={styles.addressLabel}>Your Location</Text>
            <TextInput
              value={address}
              onChangeText={onAddressChange}
              placeholder="Enter delivery address"
              placeholderTextColor="#B0B0B0"
              style={styles.addressInput}
              multiline
              textAlignVertical="top"
            />
          </View>
          <View style={{ height: 14 }} />
          <View>
            <Text style={styles.addressLabel}>Delivering From</Text>
            <Text style={styles.addressValue} numberOfLines={1}>
              {restaurantName}
            </Text>
          </View>
        </View>
      </View>
      <View style={styles.deliveryFooter}>
        <TouchableOpacity
          style={styles.changeAddressBtn}
          onPress={onUseLocation}
          activeOpacity={0.7}
        >
          <Ionicons
            name={locating ? "time-outline" : "locate-outline"}
            size={13}
            color="#FF7A3C"
          />
          <Text style={styles.changeAddressText}>
            {locating ? "Locating..." : "Use my location"}
          </Text>
        </TouchableOpacity>
        <View style={styles.deliveryFeeChip}>
          <Ionicons name="bicycle" size={14} color="#FF7A3C" />
          <Text style={styles.deliveryFeeText}>LKR 150</Text>
        </View>
        <View style={styles.deliveryTimeChip}>
          <Ionicons name="time-outline" size={14} color="#4CAF50" />
          <Text style={styles.deliveryTimeText}>30-45 min</Text>
        </View>
      </View>
    </View>
  </SectionCard>
);

// ─── TAKEAWAY SECTION ─────────────────────────────────────────────
const TakeawaySection = ({ restaurantName }: { restaurantName: string }) => (
  <SectionCard title="Pickup Details">
    <View style={styles.takeawayCard}>
      <View style={styles.takeawayRestaurantRow}>
        <LinearGradient
          colors={["#667eea", "#764ba2"]}
          style={styles.takeawayIconBox}
        >
          <Ionicons name="storefront" size={22} color="#FFFFFF" />
        </LinearGradient>
        <View style={styles.takeawayInfo}>
          <Text style={styles.takeawayName}>{restaurantName}</Text>
          <Text style={styles.takeawayAddr}>
            No. 45, Galle Road, Colombo 03
          </Text>
        </View>
      </View>
      <View style={styles.takeawayDivider} />
      {[
        {
          num: "1",
          icon: "phone-portrait-outline",
          title: "Place your order",
          desc: "Complete payment below",
          color: "#667eea",
        },
        {
          num: "2",
          icon: "notifications-outline",
          title: "Get notified",
          desc: "We'll SMS when ready",
          color: "#764ba2",
        },
        {
          num: "3",
          icon: "bag-handle-outline",
          title: "Pick it up & Pay Cash",
          desc: "Pay at the counter",
          color: "#9C27B0",
        },
      ].map((s, i) => (
        <View key={i} style={styles.takeawayStepRow}>
          {i < 2 && <View style={styles.takeawayStepConnector} />}
          <View
            style={[
              styles.takeawayStepBadge,
              { backgroundColor: s.color + "20" },
            ]}
          >
            <Text style={[styles.takeawayStepNum, { color: s.color }]}>
              {s.num}
            </Text>
          </View>
          <View
            style={[
              styles.takeawayStepIcon,
              { backgroundColor: s.color + "15" },
            ]}
          >
            <Ionicons name={s.icon as any} size={18} color={s.color} />
          </View>
          <View style={styles.takeawayStepText}>
            <Text style={styles.takeawayStepTitle}>{s.title}</Text>
            <Text style={styles.takeawayStepDesc}>{s.desc}</Text>
          </View>
        </View>
      ))}
      <View style={styles.takeawayCashNote}>
        <Ionicons name="cash-outline" size={16} color="#4CAF50" />
        <Text style={styles.takeawayCashNoteText}>
          Cash payment only at the counter
        </Text>
      </View>
    </View>
  </SectionCard>
);

// ─── DINE-IN SECTION ──────────────────────────────────────────────
const DineInSection = ({
  tableNumber,
  restaurantName,
  onScanAgain,
}: {
  tableNumber: number;
  restaurantName: string;
  onScanAgain: () => void;
}) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.07,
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
  }, []);

  return (
    <SectionCard title="Dine-In Details">
      <View style={styles.dineInCard}>
        <View style={styles.dineInTableRow}>
          <Animated.View
            style={[
              styles.dineInTableOuter,
              { transform: [{ scale: pulseAnim }] },
            ]}
          >
            <LinearGradient
              colors={["#3B2514", "#5A371F", "#D4AF37"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.dineInTableGrad}
            >
              <Text style={styles.dineInTableWord}>TABLE</Text>
              <Text style={styles.dineInTableNum}>{tableNumber}</Text>
            </LinearGradient>
          </Animated.View>
          <View style={styles.dineInTableInfo}>
            <Text style={styles.dineInRestaurantName}>{restaurantName}</Text>
            <View style={styles.dineInStatusRow}>
              <View style={styles.dineInDot} />
              <Text style={styles.dineInStatusText}>Table is ready</Text>
            </View>
            <TouchableOpacity
              style={styles.dineInScanBtn}
              onPress={onScanAgain}
              activeOpacity={0.7}
            >
              <Ionicons name="qr-code-outline" size={13} color="#5A371F" />
              <Text style={styles.dineInScanText}>Scan QR Again</Text>
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.dineInDivider} />
        {[
          { icon: "⚡", text: "Instant order at your table" },
          { icon: "🔔", text: "Staff notified immediately" },
          { icon: "🍽️", text: "Fresh food served directly" },
        ].map((f, i) => (
          <View key={i} style={styles.dineInFeatureRow}>
            <Text style={styles.dineInFeatureEmoji}>{f.icon}</Text>
            <Text style={styles.dineInFeatureText}>{f.text}</Text>
          </View>
        ))}
      </View>
    </SectionCard>
  );
};

// ─── PROMO CODE ───────────────────────────────────────────────────
const PromoSection = ({
  code,
  onCodeChange,
  onApply,
  isApplied,
  discount,
}: {
  code: string;
  onCodeChange: (t: string) => void;
  onApply: () => void;
  isApplied: boolean;
  discount: number;
}) => {
  const [focused, setFocused] = useState(false);
  return (
    <SectionCard title="Promo Code">
      {isApplied ? (
        <View style={styles.promoAppliedRow}>
          <View style={styles.promoCheckBox}>
            <Ionicons name="checkmark-circle" size={26} color="#4CAF50" />
          </View>
          <View style={styles.promoAppliedInfo}>
            <Text style={styles.promoAppliedCode}>{code}</Text>
            <Text style={styles.promoAppliedSave}>
              You save LKR {discount.toLocaleString()}!
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => onCodeChange("")}
            style={styles.promoCloseBtn}
            activeOpacity={0.7}
          >
            <View style={styles.promoCloseCircle}>
              <Ionicons name="close" size={14} color="#757575" />
            </View>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.promoRow}>
          <View
            style={[styles.promoInputBox, focused && styles.promoInputFocused]}
          >
            <Ionicons
              name="pricetag-outline"
              size={16}
              color={focused ? "#FF7A3C" : "#BDBDBD"}
            />
            <TextInput
              style={styles.promoInput}
              placeholder="Enter promo code"
              placeholderTextColor="#BDBDBD"
              value={code}
              onChangeText={onCodeChange}
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              autoCapitalize="characters"
            />
            {code.length > 0 && (
              <TouchableOpacity
                onPress={() => onCodeChange("")}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Ionicons name="close-circle" size={18} color="#BDBDBD" />
              </TouchableOpacity>
            )}
          </View>
          <TouchableOpacity
            onPress={onApply}
            activeOpacity={0.85}
            disabled={!code.trim()}
          >
            <LinearGradient
              colors={
                code.trim() ? ["#FF9347", "#FF7A3C"] : ["#E0E0E0", "#BDBDBD"]
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.promoApplyBtn}
            >
              <Text style={styles.promoApplyText}>Apply</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      )}
    </SectionCard>
  );
};

// ─── PAYMENT SECTION ──────────────────────────────────────────────
const PaymentSection = ({
  selected,
  onSelect,
  orderType,
}: {
  selected: PaymentType;
  onSelect: (id: PaymentType) => void;
  orderType: OrderType;
}) => {
  const methods = getPaymentMethods(orderType);
  return (
    <SectionCard title="Payment Method">
      <View style={styles.paymentCard}>
        {methods.map((m, i) => {
          const isSelected = selected === m.id;
          return (
            <TouchableOpacity
              key={m.id}
              style={[
                styles.paymentOption,
                isSelected && styles.paymentOptionActive,
                i < methods.length - 1 && styles.paymentOptionBorder,
              ]}
              onPress={() => onSelect(m.id)}
              activeOpacity={0.7}
            >
              <View
                style={[styles.radioCircle, isSelected && styles.radioActive]}
              >
                {isSelected && <View style={styles.radioInner} />}
              </View>
              <View
                style={[styles.paymentIconBox, { backgroundColor: m.bgColor }]}
              >
                <Ionicons name={m.icon as any} size={20} color={m.iconColor} />
              </View>
              <View style={styles.paymentTextBox}>
                <Text
                  style={[
                    styles.paymentLabel,
                    isSelected && styles.paymentLabelActive,
                  ]}
                >
                  {m.label}
                </Text>
                <Text style={styles.paymentDesc}>{m.description}</Text>
              </View>
              {m.id === "card" && isSelected && (
                <View style={styles.cardRequiredBadge}>
                  <Text style={styles.cardRequiredText}>Add Details</Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}

        {/* Takeaway cash note */}
        {orderType === "takeaway" && (
          <View style={styles.paymentNote}>
            <Ionicons
              name="information-circle-outline"
              size={14}
              color="#9E9E9E"
            />
            <Text style={styles.paymentNoteText}>
              Takeaway orders: pay cash at the restaurant counter
            </Text>
          </View>
        )}
      </View>
    </SectionCard>
  );
};

// ─── CARD PAYMENT NOTICE ──────────────────────────────────────────
const CardPaymentNotice = ({
  onAddCardDetails,
}: {
  onAddCardDetails: () => void;
}) => (
  <View style={styles.cardNoticeWrapper}>
    <LinearGradient
      colors={["#EBF5FF", "#E3F2FD"]}
      style={styles.cardNoticeGrad}
    >
      <View style={styles.cardNoticeLeft}>
        <View style={styles.cardNoticeIcon}>
          <Ionicons name="card" size={22} color="#2196F3" />
        </View>
        <View style={styles.cardNoticeText}>
          <Text style={styles.cardNoticeTitle}>Card Details Required</Text>
          <Text style={styles.cardNoticeDesc}>
            Add your card details to complete payment
          </Text>
        </View>
      </View>
      <TouchableOpacity
        style={styles.cardNoticeBtn}
        onPress={onAddCardDetails}
        activeOpacity={0.85}
      >
        <LinearGradient
          colors={["#2196F3", "#1976D2"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={styles.cardNoticeBtnGrad}
        >
          <Text style={styles.cardNoticeBtnText}>Add Card</Text>
          <Ionicons name="chevron-forward" size={14} color="#FFFFFF" />
        </LinearGradient>
      </TouchableOpacity>
    </LinearGradient>
  </View>
);

// ─── NOTES SECTION ────────────────────────────────────────────────
const NotesSection = ({
  note,
  onNoteChange,
}: {
  note: string;
  onNoteChange: (t: string) => void;
}) => {
  const [focused, setFocused] = useState(false);
  return (
    <SectionCard title="Special Instructions">
      <View style={[styles.notesCard, focused && styles.notesCardFocused]}>
        <TextInput
          style={styles.notesInput}
          placeholder="e.g., less spicy, no onions, extra sauce..."
          placeholderTextColor="#BDBDBD"
          value={note}
          onChangeText={onNoteChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          multiline
          numberOfLines={3}
          maxLength={200}
          textAlignVertical="top"
        />
        <Text style={styles.notesCounter}>{note.length}/200</Text>
      </View>
    </SectionCard>
  );
};

// ─── ORDER SUMMARY ────────────────────────────────────────────────
const SummarySection = ({
  subtotal,
  serviceCharge,
  deliveryFee,
  discount,
  total,
  orderType,
}: {
  subtotal: number;
  serviceCharge: number;
  deliveryFee: number;
  discount: number;
  total: number;
  orderType: OrderType;
}) => (
  <SectionCard title="Order Summary">
    <View style={styles.summaryCard}>
      {[
        {
          label: "Subtotal",
          value: `LKR ${subtotal.toLocaleString()}`,
          color: "#424242",
        },
        ...(serviceCharge > 0
          ? [
              {
                label: "Service Charge (5%)",
                value: `LKR ${serviceCharge.toLocaleString()}`,
                color: "#424242",
              },
            ]
          : []),
        ...(orderType === "delivery"
          ? [
              {
                label: "Delivery Fee",
                value: `LKR ${deliveryFee.toLocaleString()}`,
                color: "#424242",
              },
            ]
          : []),
        ...(discount > 0
          ? [
              {
                label: "🏷️ Promo Discount",
                value: `-LKR ${discount.toLocaleString()}`,
                color: "#4CAF50",
              },
            ]
          : []),
      ].map((row, i) => (
        <View key={i} style={styles.summaryRow}>
          <Text style={styles.summaryLabel}>{row.label}</Text>
          <Text style={[styles.summaryValue, { color: row.color }]}>
            {row.value}
          </Text>
        </View>
      ))}
      <View style={styles.summaryDivider} />
      <View style={styles.totalRow}>
        <View>
          <Text style={styles.totalLabel}>Total Amount</Text>
          <Text style={styles.totalSub}>
            {orderType === "delivery"
              ? "Includes delivery"
              : orderType === "takeaway"
                ? "Takeaway order"
                : "Dine-In order"}
          </Text>
        </View>
        <View style={styles.totalRight}>
          <Text style={styles.totalCurrency}>LKR</Text>
          <Text style={styles.totalAmount}>{total.toLocaleString()}</Text>
        </View>
      </View>
    </View>
  </SectionCard>
);

// ─── PLACE ORDER BUTTON ───────────────────────────────────────────
const PlaceOrderBtn = ({
  total,
  orderType,
  onPress,
  loading,
  isCardPayment,
  cardAdded,
}: {
  total: number;
  orderType: OrderType;
  onPress: () => void;
  loading: boolean;
  isCardPayment: boolean;
  cardAdded: boolean;
}) => {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const selectedType = ORDER_TYPES.find((t) => t.id === orderType)!;

  const isDisabled = false; // Never fully disabled, clicks handle logic

  const getLabel = () => {
    if (loading) return "Placing...";
    if (isCardPayment && !cardAdded) return "Pay Card";
    return "Place Your Order";
  };

  const handlePress = () => {
    if (isDisabled) return;
    Animated.sequence([
      Animated.timing(scaleAnim, {
        toValue: 0.96,
        duration: 80,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 5,
        useNativeDriver: true,
      }),
    ]).start(() => onPress());
  };

  return (
    <View style={styles.bottomBar}>
      <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
        <TouchableOpacity
          onPress={handlePress}
          activeOpacity={isDisabled ? 1 : 0.9}
          disabled={loading}
        >
          <LinearGradient
            colors={
              isDisabled
                ? ["#BDBDBD", "#9E9E9E"]
                : ["#3B2514", "#2A1A0E"]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.placeOrderBtn}
          >
            <View style={styles.placeOrderLeft}>
              <View style={styles.placeOrderIconCircle}>
                {isDisabled ? (
                  <Ionicons name="lock-closed" size={18} color="#9E9E9E" />
                ) : (
                  <Text style={{ fontSize: 18 }}>{selectedType.emoji}</Text>
                )}
              </View>
              <Text style={styles.placeOrderLabel}>{getLabel()}</Text>
            </View>
            {!isDisabled && (
              <>
                <View style={styles.placeOrderDivider} />
                <View style={styles.placeOrderRight}>
                  <Text style={styles.placeOrderCurrency}>LKR</Text>
                  <Text style={styles.placeOrderAmount}>
                    {total.toLocaleString()}
                  </Text>
                </View>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
      <View style={styles.secureRow}>
        <Ionicons name="shield-checkmark" size={13} color="#9E9E9E" />
        <Text style={styles.secureText}>Secure & encrypted payment</Text>
      </View>
    </View>
  );
};

// ══════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════
import { useCart } from "../../context/CartContext";

export default function CheckoutScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const {
    customerName,
    customerPhone,
    items: cartLines,
    pendingOrderMeta,
    restaurantName: ctxRestaurantName,
    orderType: ctxOrderType,
    placeOrder,
    activeSession,
    placeSessionOrder,
    isSessionActive,
    API_HOST,
  } = useCart();

  // Convert context items (CartLine) to local CartItem type
  const cartItems: CartItem[] = cartLines.map((line) => {
    const thumb = cartLineToThumb(line.image, API_HOST || "");
    return {
      lineKey: line.key,
      id: line.id,
      name: line.name,
      emoji: thumb.emoji,
      imageUri: thumb.imageUri,
      portion: (line.portion as any) || "full",
      quantity: line.quantity,
      unitPrice: line.price,
      addons: (line.addons || []).map((a) => ({
        name: a.label,
        price: a.price,
      })),
    };
  });

  const orderType: OrderType =
    (ctxOrderType as OrderType) || pendingOrderMeta?.orderType || "delivery";
  const tableNumber = pendingOrderMeta?.tableNo || 0;
  const restaurantName = ctxRestaurantName || "Eats";

  const [payment, setPayment] = useState<PaymentType>("cash");
  const [cardAdded, setCardAdded] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [address, setAddress] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [locating, setLocating] = useState(false);
  const didAutoFillRef = useRef(false);
  const headerAnim = useRef(new Animated.Value(0)).current;

  const resolveAddressFromCoords = useCallback(
    async (lat: number, lng: number) => {
      const list = await Location.reverseGeocodeAsync({
        latitude: lat,
        longitude: lng,
      });
      const a = list?.[0];
      const parts = [
        a?.name,
        a?.street,
        a?.district,
        a?.city,
        a?.region,
        a?.postalCode,
      ]
        .map((x) => String(x || "").trim())
        .filter(Boolean);
      const text = parts.join(", ");
      return text || `Lat ${lat.toFixed(5)}, Lng ${lng.toFixed(5)}`;
    },
    [],
  );

  const useMyLocation = useCallback(async () => {
    if (locating) return;
    setLocating(true);
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== "granted") {
        Alert.alert(
          "Location permission",
          "Please allow location access to auto-fill your delivery address.",
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const lat = Number(pos.coords.latitude);
      const lng = Number(pos.coords.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        throw new Error("Invalid location");
      }
      const text = await resolveAddressFromCoords(lat, lng);
      setAddress(text);
      setCoords({ lat, lng });
    } catch {
      Alert.alert(
        "Could not get location",
        "Turn on GPS and try again, or type your address manually.",
      );
    } finally {
      setLocating(false);
    }
  }, [locating, resolveAddressFromCoords]);

  // Check if we just returned from adding a card
  useEffect(() => {
    if (params.onSuccess === "true") {
      setCardAdded(true);
    }
  }, [params.onSuccess]);

  useEffect(() => {
    if (orderType === "dinein") {
      setPayment("cash");
      setCardAdded(false);
    }
  }, [orderType]);

  useEffect(() => {
    if (orderType === "dinein" && !isSessionActive) {
      router.replace("/dinein/scan");
    }
  }, [isSessionActive, orderType, router]);

  useEffect(() => {
    if (orderType !== "delivery") return;
    if (didAutoFillRef.current) return;
    if (String(address || "").trim()) return;
    didAutoFillRef.current = true;
    useMyLocation();
  }, [orderType, address, useMyLocation]);

  useEffect(() => {
    Animated.spring(headerAnim, {
      toValue: 1,
      friction: 8,
      tension: 50,
      useNativeDriver: true,
    }).start();
  }, []);

  const {
    setQuantity,
    removeItem,
    clearCart,
    subtotal,
    serviceCharge: ctxServiceCharge,
    total,
    deliveryFee: ctxDeliveryFee,
  } = useCart();

  const handleUpdateQty = (lineKey: string, qty: number) => {
    setQuantity(lineKey, qty);
  };

  const handleRemove = (lineKey: string) => removeItem(lineKey);

  const handleClearCart = () => {
    Alert.alert("Clear Cart?", "Remove all items?", [
      { text: "Cancel", style: "cancel" },
      { text: "Clear All", style: "destructive", onPress: () => clearCart() },
    ]);
  };

  const handlePaymentChange = (method: PaymentType) => {
    setPayment(method);
    if (method === "cash") setCardAdded(false);
  };

  const serviceCharge = ctxServiceCharge;
  const deliveryFee = ctxDeliveryFee;
  const itemCount = cartItems.reduce((s, i) => s + i.quantity, 0);

  const handlePlaceOrder = async () => {
    if (orderType === "dinein" && !isSessionActive) {
      router.replace("/dinein/scan");
      return;
    }

    if (orderType === "delivery" && !String(address || "").trim()) {
      Alert.alert(
        "Enter delivery address",
        "Please enter your delivery address before placing the order.",
      );
      return;
    }

    if (isCardPayment && !cardAdded) {
      handleAddCardDetails();
      return;
    }

    setPlacing(true);
    try {
      if (isSessionActive && orderType === "dinein") {
        await placeSessionOrder({
          items: cartLines,
          paymentMethod: "cod",
        });
        router.replace("/dinein/session");
      } else {
        const contact = {
          name: String(customerName || "Guest").trim(),
          phone: customerPhone || "0771234567",
          address: String(address || "").trim(),
          ...(coords ? { lat: coords.lat, lng: coords.lng } : {}),
        };
        await placeOrder(
          contact,
          orderType === "dinein"
            ? "cod"
            : payment === "card"
              ? "card"
              : "cod",
          {
          orderType,
          tableNo:
            orderType === "dinein"
              ? tableNumber > 0
                ? tableNumber
                : null
              : null,
          },
        );
        router.replace("/track");
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Order failed. Try again.";
      console.error("Checkout place order error:", e);
      if (msg === "Missing restaurant") {
        Alert.alert(
          "Select a restaurant",
          "Choose a restaurant on the home screen, then open the menu and checkout again.",
        );
      } else {
        Alert.alert("Could not place order", msg);
      }
    } finally {
      setPlacing(false);
    }
  };

  const handleAddCardDetails = () => {
    router.push({
      pathname: "/cart/card-details",
      params: { total: total.toString(), orderType, onSuccess: "true" },
    });
  };

  const isCardPayment = payment === "card";

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.screen}>
          <StatusBar
            translucent
            backgroundColor="transparent"
            barStyle="light-content"
          />

          <CheckoutHeader
            customerName={customerName}
            restaurantName={restaurantName}
            orderType={orderType}
            itemCount={itemCount}
            onBack={() => router.back()}
            headerAnim={headerAnim}
          />

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* CART ITEMS */}
            <SectionCard title="Your Order">
              <View style={styles.cartList}>
                {cartItems.map((item) => (
                  <CartItemCard
                    key={item.lineKey}
                    item={item}
                    onUpdateQty={handleUpdateQty}
                    onRemove={handleRemove}
                  />
                ))}
              </View>
              <TouchableOpacity
                style={styles.addMoreBtn}
                onPress={() => router.push("/menu")}
                activeOpacity={0.7}
              >
                <Ionicons name="add-circle-outline" size={15} color="#FF7A3C" />
                <Text style={styles.addMoreText}>Add more items</Text>
              </TouchableOpacity>
            </SectionCard>

            {/* SERVICE SPECIFIC */}
            {orderType === "delivery" && (
              <DeliverySection
                address={address}
                restaurantName={restaurantName}
                onAddressChange={setAddress}
                onUseLocation={useMyLocation}
                locating={locating}
              />
            )}
            {orderType === "takeaway" && (
              <TakeawaySection restaurantName={restaurantName} />
            )}
            {orderType === "dinein" && (
              <DineInSection
                tableNumber={tableNumber}
                restaurantName={restaurantName}
                onScanAgain={() => router.push("/dinein/scan")}
              />
            )}

            <PaymentSection
              selected={payment}
              onSelect={handlePaymentChange}
              orderType={orderType}
            />

            {/* Card added confirmation */}
            {isCardPayment && cardAdded && (
              <View style={styles.cardAddedBanner}>
                <LinearGradient
                  colors={["#E8F5E9", "#C8E6C9"]}
                  style={styles.cardAddedGrad}
                >
                  <View style={styles.cardAddedLeft}>
                    <View style={styles.cardAddedIcon}>
                      <Ionicons name="card" size={20} color="#4CAF50" />
                    </View>
                    <View>
                      <Text style={styles.cardAddedTitle}>
                        Card Details Added ✓
                      </Text>
                      <Text style={styles.cardAddedDesc}>
                        **** **** **** 4242
                      </Text>
                    </View>
                  </View>
                  <TouchableOpacity
                    onPress={handleAddCardDetails}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.cardAddedChange}>Change</Text>
                  </TouchableOpacity>
                </LinearGradient>
              </View>
            )}

            <SummarySection
              subtotal={subtotal}
              serviceCharge={serviceCharge}
              deliveryFee={deliveryFee}
              discount={0}
              total={total}
              orderType={orderType}
            />

            <View style={{ height: 160 }} />
          </ScrollView>

          <PlaceOrderBtn
            total={total}
            orderType={orderType}
            onPress={handlePlaceOrder}
            loading={placing}
            isCardPayment={isCardPayment}
            cardAdded={cardAdded}
          />
          <FooterNav />
        </View>
      </KeyboardAvoidingView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#F5F6FA" },
  headerWrapper: { zIndex: 10 },
  headerGradient: {
    paddingHorizontal: 20,
    paddingBottom: 20,
    overflow: "hidden",
  },
  headerCurve: {
    position: "absolute",
    bottom: -1,
    left: 0,
    right: 0,
    height: 20,
    backgroundColor: "#F5F6FA",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  headerTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    marginBottom: 14,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 8, flex: 1 },
  backBtn: { width: 40, height: 40, borderRadius: 12, overflow: "hidden" },
  backBtnInner: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 12,
  },
  profileAvatar: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.45)",
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  profileInitial: { fontSize: 17, fontWeight: "800", color: "#FFFFFF" },
  profileNameArea: { flex: 1 },
  greetingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    marginBottom: 1,
  },
  greetingIcon: { fontSize: 11 },
  greetingText: { fontSize: 11, color: "rgba(255,255,255,0.9)" },
  profileName: {
    fontSize: 15,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  headerRestaurantSub: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255,255,255,0.9)",
    marginTop: 2,
    maxWidth: SCREEN_WIDTH * 0.42,
  },
  headerRight: { alignItems: "flex-end", gap: 8 },
  clearBtn: { width: 38, height: 38, borderRadius: 11, overflow: "hidden" },
  clearBtnInner: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.2)",
    borderRadius: 11,
  },
  orderTypeRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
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
  orderTypeDivider: {
    width: 1,
    height: 14,
    backgroundColor: "rgba(255,255,255,0.3)",
  },
  orderTypeHintRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  orderTypeHint: {
    fontSize: 12,
    color: "rgba(255,255,255,0.85)",
    fontWeight: "500",
  },
  itemCountBadge: {
    backgroundColor: "rgba(255,255,255,0.22)",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  itemCountText: { fontSize: 11, fontWeight: "700", color: "#FFFFFF" },
  scroll: { flex: 1, marginTop: -8 },
  scrollContent: { paddingTop: 16, paddingHorizontal: 16 },
  sectionCardWrapper: { marginBottom: 20 },
  sectionCardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#212121",
    marginBottom: 10,
    letterSpacing: -0.2,
  },
  sectionCardBody: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  switcherSection: { marginBottom: 20 },
  switcherContainer: {
    flexDirection: "row",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 3,
    position: "relative",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    overflow: "hidden",
  },
  switcherSlider: {
    position: "absolute",
    top: 3,
    bottom: 3,
    borderRadius: 13,
    overflow: "hidden",
  },
  switcherTab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    borderRadius: 13,
    zIndex: 1,
  },
  switcherEmoji: { fontSize: 22, marginBottom: 2 },
  switcherLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#9E9E9E",
    marginBottom: 1,
  },
  switcherLabelActive: { color: "#FFFFFF", fontWeight: "700" },
  switcherSub: { fontSize: 10, color: "#BDBDBD" },
  switcherSubActive: { color: "rgba(255,255,255,0.85)" },
  switcherInfoCard: {
    marginTop: 10,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 1,
  },
  switcherInfoEmoji: { fontSize: 24 },
  switcherInfoText: { flex: 1 },
  switcherInfoTitle: { fontSize: 14, fontWeight: "700", color: "#212121" },
  switcherInfoSub: { fontSize: 11, color: "#9E9E9E", marginTop: 1 },
  switcherActiveBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  switcherActiveBadgeText: { fontSize: 12, fontWeight: "700" },
  cartList: { gap: 0 },
  cartItemCard: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F5F5F5",
    backgroundColor: "#FFFFFF",
  },
  cartItemImg: {
    width: 56,
    height: 56,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#FFF5F0",
  },
  cartItemImgGrad: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  cartItemImgPhoto: { width: "100%", height: "100%" },
  cartItemEmoji: { fontSize: 26 },
  cartItemBody: { flex: 1, marginLeft: 12 },
  cartItemTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 3,
  },
  cartItemName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#212121",
    flex: 1,
    marginRight: 6,
  },
  portionBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  portionHalf: { backgroundColor: "#E3F2FD" },
  portionFull: { backgroundColor: "#E8F5E9" },
  portionText: { fontSize: 10, fontWeight: "700", color: "#424242" },
  addonsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 6,
  },
  addonsText: { fontSize: 11, color: "#9E9E9E", flex: 1 },
  cartItemBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  itemPriceArea: { flexDirection: "row", alignItems: "baseline", gap: 2 },
  itemPricePrefix: { fontSize: 10, fontWeight: "500", color: "#9E9E9E" },
  itemPriceValue: { fontSize: 15, fontWeight: "800", color: "#FF7A3C" },
  qtyStepper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
    borderRadius: 10,
    padding: 2,
    gap: 2,
  },
  qtyBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  qtyBtnPlus: { backgroundColor: "#FF7A3C" },
  qtyValue: {
    width: 28,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
    color: "#212121",
  },
  swipeDeleteBtn: {
    width: 80,
    marginLeft: 8,
    borderRadius: 14,
    overflow: "hidden",
  },
  swipeDeleteGrad: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  swipeDeleteText: { fontSize: 11, fontWeight: "600", color: "#FFFFFF" },
  addMoreBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    margin: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#FFD0B8",
    borderStyle: "dashed",
    backgroundColor: "#FFFAF7",
  },
  addMoreText: { fontSize: 13, fontWeight: "600", color: "#FF7A3C" },
  deliveryCard: { overflow: "hidden" },
  mapPreview: { height: 80, alignItems: "center", justifyContent: "center" },
  mapGridOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: "row",
    flexWrap: "wrap",
    opacity: 0.3,
  },
  mapGridLine: {
    width: "25%",
    height: 1,
    backgroundColor: "#90CAF9",
    marginBottom: 12,
  },
  mapPinWrapper: { alignItems: "center" },
  mapPin: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  mapPinDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#FFFFFF",
  },
  mapPinShadow: {
    width: 14,
    height: 4,
    borderRadius: 7,
    backgroundColor: "rgba(255,122,60,0.25)",
    marginTop: 2,
  },
  addressContent: { flexDirection: "row", padding: 14, gap: 12 },
  addressIconCol: { alignItems: "center", paddingTop: 4, width: 14 },
  addressDotGreen: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#4CAF50",
  },
  addressConnectLine: {
    width: 2,
    flex: 1,
    backgroundColor: "#E0E0E0",
    marginVertical: 4,
    minHeight: 24,
  },
  addressDotOrange: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: "#FF7A3C",
  },
  addressTextCol: { flex: 1 },
  addressLabel: {
    fontSize: 11,
    color: "#9E9E9E",
    fontWeight: "500",
    marginBottom: 2,
  },
  addressValue: { fontSize: 13, fontWeight: "600", color: "#212121" },
  addressInput: {
    fontSize: 13,
    fontWeight: "600",
    color: "#212121",
    backgroundColor: "#FFFFFF",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: "#E6E6E6",
    minHeight: 44,
  },
  deliveryFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  changeAddressBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: "#FFF5F0",
    borderRadius: 10,
  },
  changeAddressText: { fontSize: 12, fontWeight: "600", color: "#FF7A3C" },
  deliveryFeeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#FFF5F0",
    borderRadius: 10,
  },
  deliveryFeeText: { fontSize: 12, fontWeight: "600", color: "#FF7A3C" },
  deliveryTimeChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: "#E8F5E9",
    borderRadius: 10,
  },
  deliveryTimeText: { fontSize: 12, fontWeight: "600", color: "#4CAF50" },
  takeawayCard: { padding: 16 },
  takeawayRestaurantRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 14,
  },
  takeawayIconBox: {
    width: 46,
    height: 46,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  takeawayInfo: { flex: 1 },
  takeawayName: { fontSize: 14, fontWeight: "700", color: "#212121" },
  takeawayAddr: { fontSize: 11, color: "#9E9E9E", marginTop: 2 },
  takeawayDivider: { height: 1, backgroundColor: "#F5F5F5", marginBottom: 14 },
  takeawayStepRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    position: "relative",
  },
  takeawayStepConnector: {
    position: "absolute",
    left: 12,
    top: 30,
    width: 2,
    height: 18,
    backgroundColor: "#E0E0E0",
    zIndex: 0,
  },
  takeawayStepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
    zIndex: 1,
  },
  takeawayStepNum: { fontSize: 11, fontWeight: "800" },
  takeawayStepIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  takeawayStepText: { flex: 1 },
  takeawayStepTitle: { fontSize: 13, fontWeight: "600", color: "#212121" },
  takeawayStepDesc: { fontSize: 11, color: "#9E9E9E", marginTop: 1 },
  takeawayCashNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 12,
    marginTop: 4,
    borderTopWidth: 1,
    borderTopColor: "#F5F5F5",
  },
  takeawayCashNoteText: { fontSize: 13, fontWeight: "600", color: "#4CAF50" },
  dineInCard: { padding: 16 },
  dineInTableRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  dineInTableOuter: {
    borderRadius: 18,
    overflow: "hidden",
    shadowColor: "#D4AF37",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  dineInTableGrad: {
    width: 76,
    height: 76,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  dineInTableWord: {
    fontSize: 8,
    fontWeight: "800",
    color: "rgba(255,255,255,0.8)",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  dineInTableNum: {
    fontSize: 34,
    fontWeight: "800",
    color: "#FFFFFF",
    lineHeight: 38,
  },
  dineInTableInfo: { flex: 1 },
  dineInRestaurantName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#212121",
    marginBottom: 5,
  },
  dineInStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  dineInDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#D4AF37",
  },
  dineInStatusText: { fontSize: 12, fontWeight: "600", color: "#5A371F" },
  dineInScanBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F6EBC0",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    alignSelf: "flex-start",
  },
  dineInScanText: { fontSize: 11, fontWeight: "600", color: "#5A371F" },
  dineInDivider: { height: 1, backgroundColor: "#F5F5F5", marginVertical: 14 },
  dineInFeatureRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 8,
  },
  dineInFeatureEmoji: { fontSize: 16 },
  dineInFeatureText: { fontSize: 13, color: "#757575", fontWeight: "500" },
  promoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
  },
  promoInputBox: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F5F5",
    borderRadius: 12,
    paddingHorizontal: 12,
    borderWidth: 1.5,
    borderColor: "transparent",
    gap: 8,
  },
  promoInputFocused: { borderColor: "#FF7A3C", backgroundColor: "#FFFFFF" },
  promoInput: {
    flex: 1,
    height: 44,
    fontSize: 13,
    fontWeight: "600",
    color: "#212121",
  },
  promoApplyBtn: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  promoApplyText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  promoAppliedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
  },
  promoAppliedLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  promoCheckBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#E8F5E9",
    alignItems: "center",
    justifyContent: "center",
  },
  promoAppliedInfo: { flex: 1 },
  promoAppliedCode: { fontSize: 15, fontWeight: "700", color: "#212121" },
  promoAppliedSave: {
    fontSize: 12,
    fontWeight: "600",
    color: "#4CAF50",
    marginTop: 1,
  },
  promoCloseBtn: { padding: 4 },
  promoCloseCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#F5F5F5",
    alignItems: "center",
    justifyContent: "center",
  },
  paymentCard: {},
  paymentOption: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    gap: 10,
  },
  paymentOptionActive: { backgroundColor: "#FFFAF7" },
  paymentOptionBorder: { borderBottomWidth: 1, borderBottomColor: "#F5F5F5" },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#E0E0E0",
    alignItems: "center",
    justifyContent: "center",
  },
  radioActive: { borderColor: "#FF7A3C" },
  radioInner: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#FF7A3C",
  },
  paymentIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  paymentTextBox: { flex: 1 },
  paymentLabel: { fontSize: 14, fontWeight: "600", color: "#424242" },
  paymentLabelActive: { color: "#212121", fontWeight: "700" },
  paymentDesc: { fontSize: 11, color: "#9E9E9E", marginTop: 1 },
  paymentNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: "#FAFAFA",
    borderTopWidth: 1,
    borderTopColor: "#F5F5F5",
  },
  paymentNoteText: { fontSize: 11, color: "#9E9E9E", flex: 1 },
  cardRequiredBadge: {
    backgroundColor: "#E3F2FD",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  cardRequiredText: { fontSize: 11, fontWeight: "700", color: "#2196F3" },
  cardNoticeWrapper: { marginBottom: 20, borderRadius: 16, overflow: "hidden" },
  cardNoticeGrad: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
  },
  cardNoticeLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flex: 1,
  },
  cardNoticeIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  cardNoticeText: { flex: 1 },
  cardNoticeTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#212121",
    marginBottom: 2,
  },
  cardNoticeDesc: { fontSize: 12, color: "#757575" },
  cardNoticeBtn: { borderRadius: 12, overflow: "hidden", marginLeft: 8 },
  cardNoticeBtnGrad: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  cardNoticeBtnText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  cardAddedBanner: { marginBottom: 20, borderRadius: 16, overflow: "hidden" },
  cardAddedGrad: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
  },
  cardAddedLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  cardAddedIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  cardAddedTitle: { fontSize: 14, fontWeight: "700", color: "#2E7D32" },
  cardAddedDesc: { fontSize: 12, color: "#4CAF50", marginTop: 2 },
  cardAddedChange: { fontSize: 13, fontWeight: "600", color: "#2196F3" },
  notesCard: {
    padding: 14,
    borderWidth: 1.5,
    borderColor: "transparent",
    backgroundColor: "#FFFFFF",
  },
  notesCardFocused: { borderColor: "#FF7A3C" },
  notesInput: { height: 65, fontSize: 14, color: "#212121", lineHeight: 20 },
  notesCounter: {
    textAlign: "right",
    fontSize: 11,
    color: "#BDBDBD",
    marginTop: 4,
  },
  summaryCard: { padding: 16 },
  summaryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 7,
  },
  summaryLabel: { fontSize: 13, color: "#757575" },
  summaryValue: { fontSize: 13, fontWeight: "600" },
  summaryDivider: {
    height: 1.5,
    backgroundColor: "#F0F0F0",
    marginVertical: 10,
    borderRadius: 1,
  },
  totalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  totalLabel: { fontSize: 17, fontWeight: "800", color: "#212121" },
  totalSub: { fontSize: 11, color: "#9E9E9E", marginTop: 2 },
  totalRight: { flexDirection: "row", alignItems: "baseline", gap: 4 },
  totalCurrency: { fontSize: 13, fontWeight: "600", color: "#9E9E9E" },
  totalAmount: { fontSize: 26, fontWeight: "800", color: "#FF7A3C" },
  bottomBar: {
    position: "absolute",
    bottom: 74,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "#F0F0F0",
  },
  placeOrderBtn: {
    height: 58,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    shadowColor: "#D4AF37",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 10,
  },
  placeOrderLeft: { flexDirection: "row", alignItems: "center", gap: 10 },
  placeOrderIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.95)",
    alignItems: "center",
    justifyContent: "center",
  },
  placeOrderLabel: { fontSize: 14, fontWeight: "700", color: "#FFFFFF" },
  placeOrderDivider: {
    width: 1,
    height: 28,
    backgroundColor: "rgba(255,255,255,0.3)",
  },
  placeOrderRight: { flexDirection: "row", alignItems: "baseline", gap: 3 },
  placeOrderCurrency: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255,255,255,0.85)",
  },
  placeOrderAmount: { fontSize: 22, fontWeight: "800", color: "#FFFFFF" },
  secureRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    marginTop: 8,
  },
  secureText: { fontSize: 11, color: "#9E9E9E" },
});
