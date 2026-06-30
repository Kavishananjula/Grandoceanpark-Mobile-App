import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  StatusBar,
  Animated,
  Platform,
  TextInput,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import FooterNav from '../../components/FooterNav';
import { useCart } from '../../context/CartContext';
import { useOrderTracking } from '../../hooks/useOrderTracking';
import { customerDisplayName } from '../../constants/headerDisplay';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const STATUSBAR_HEIGHT =
  StatusBar.currentHeight || (Platform.OS === 'ios' ? 44 : 0);

// ─── Types ────────────────────────────────────────────────────────
type OrderType = 'delivery' | 'takeaway' | 'dinein';

type OrderStatus =
  | 'placed'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'delivering'
  | 'delivered';

interface OrderItem {
  id: string;
  name: string;
  emoji: string;
  portion: 'half' | 'full';
  quantity: number;
  price: number;
}

// ─── Fallback Data (only when no live order exists) ────────────────
const FALLBACK_ORDER = {
  orderId: 'IS-DEMO-0000',
  orderType: 'delivery' as OrderType,
  restaurantName: 'Eats',
  customerName: 'Customer',
  tableNumber: 0,
  estimatedTime: '30-45 mins',
  subtotal: 0,
  serviceCharge: 0,
  deliveryFee: 0,
  discount: 0,
  total: 0,
  paymentMethod: 'cash',
  items: [] as OrderItem[],
  address: '',
};

const ORDER_STATUSES: {
  key: OrderStatus;
  label: string;
  description: string;
  icon: string;
  color: string;
  gradient: string[];
}[] = [
  {
    key: 'placed',
    label: 'Order Placed',
    description: 'Your order has been received',
    icon: 'checkmark-circle',
    color: '#4CAF50',
    gradient: ['#4CAF50', '#66BB6A'],
  },
  {
    key: 'accepted',
    label: 'Order Accepted',
    description: 'Restaurant confirmed your order',
    icon: 'thumbs-up',
    color: '#2196F3',
    gradient: ['#2196F3', '#42A5F5'],
  },
  {
    key: 'preparing',
    label: 'Preparing',
    description: 'Chef is cooking your food',
    icon: 'restaurant',
    color: '#FF9800',
    gradient: ['#FF9800', '#FFB74D'],
  },
  {
    key: 'ready',
    label: 'Ready',
    description: 'Your order is ready!',
    icon: 'bag-check',
    color: '#9C27B0',
    gradient: ['#9C27B0', '#BA68C8'],
  },
  {
    key: 'delivering',
    label: 'On the Way',
    description: 'Driver is heading to you',
    icon: 'bicycle',
    color: '#FF7A3C',
    gradient: ['#FF7A3C', '#FF9347'],
  },
  {
    key: 'delivered',
    label: 'Delivered',
    description: 'Enjoy your meal! 🎉',
    icon: 'home',
    color: '#4CAF50',
    gradient: ['#4CAF50', '#66BB6A'],
  },
];

// Takeaway statuses (no delivering/delivered → pickup instead)
const TAKEAWAY_STATUSES: typeof ORDER_STATUSES = [
  ORDER_STATUSES[0],
  ORDER_STATUSES[1],
  ORDER_STATUSES[2],
  ORDER_STATUSES[3],
  {
    key: 'delivering',
    label: 'Ready to Pickup',
    description: 'Head to the counter!',
    icon: 'bag-handle',
    color: '#FF7A3C',
    gradient: ['#FF7A3C', '#FF9347'],
  },
  {
    key: 'delivered',
    label: 'Picked Up',
    description: 'Enjoy your meal! 🎉',
    icon: 'checkmark-done',
    color: '#4CAF50',
    gradient: ['#4CAF50', '#66BB6A'],
  },
];

// Dine-In statuses
const DINEIN_STATUSES: typeof ORDER_STATUSES = [
  ORDER_STATUSES[0],
  ORDER_STATUSES[1],
  ORDER_STATUSES[2],
  ORDER_STATUSES[3],
  {
    key: 'delivering',
    label: 'Being Served',
    description: 'Waiter is coming to you',
    icon: 'walk',
    color: '#FF7A3C',
    gradient: ['#FF7A3C', '#FF9347'],
  },
  {
    key: 'delivered',
    label: 'Served',
    description: 'Enjoy your meal! 🎉',
    icon: 'restaurant',
    color: '#4CAF50',
    gradient: ['#4CAF50', '#66BB6A'],
  },
];

// ─── Helpers ──────────────────────────────────────────────────────
const getGreeting = () => {
  const h = new Date().getHours();
  if (h >= 5 && h < 12) return { text: 'Good Morning', icon: '☀️' };
  if (h >= 12 && h < 17) return { text: 'Good Afternoon', icon: '🌤️' };
  if (h >= 17 && h < 21) return { text: 'Good Evening', icon: '🌆' };
  return { text: 'Good Night', icon: '🌙' };
};

const getStatusList = (orderType: OrderType) => {
  if (orderType === 'takeaway') return TAKEAWAY_STATUSES;
  if (orderType === 'dinein' || orderType === ('dine_in' as any)) return DINEIN_STATUSES;
  return ORDER_STATUSES;
};

const getStatusIndex = (status: OrderStatus) =>
  ORDER_STATUSES.findIndex((s) => s.key === status);

const normalizeBackendStatus = (raw?: string | null): OrderStatus => {
  const s = String(raw || '').toLowerCase().trim();
  if (!s) return 'placed';
  if (s === 'pending') return 'placed';
  if (s === 'out_for_delivery') return 'delivering';
  if (s === 'served') return 'delivered';
  if (s === 'completed') return 'delivered';
  if (s === 'delivered') return 'delivered';
  if (s === 'accepted') return 'accepted';
  if (s === 'preparing') return 'preparing';
  if (s === 'ready') return 'ready';
  if (s === 'cancelled' || s === 'rejected') return 'placed';
  return 'placed';
};

/** Backend uses dine_in; UI uses dinein */
const normalizeMobileOrderType = (raw: string | undefined | null, fallback: OrderType): OrderType => {
  const s = String(raw || '').toLowerCase();
  if (s === 'dine_in' || s === 'dinein' || s === 'dining') return 'dinein';
  if (s === 'takeaway' || s === 'pickup') return 'takeaway';
  if (s === 'delivery') return 'delivery';
  return fallback;
};

/** Human-friendly ref like #534058 (matches admin orderNumber) */
const formatDisplayOrderId = (orderNumber?: string | null, uuid?: string | null) => {
  const digits = (x: string) => x.replace(/\D/g, '');
  if (orderNumber) {
    const d = digits(orderNumber);
    if (d.length >= 6) return `#${d.slice(-6)}`;
    const tail = orderNumber.replace(/^IS-?/i, '').trim();
    if (tail) return `#${tail.slice(-8)}`;
  }
  const u = String(uuid || '').replace(/-/g, '');
  if (u.length >= 6) return `#${u.slice(-6)}`;
  return `#${String(uuid || '------').slice(-6)}`;
};

// ─── Floating Circle ──────────────────────────────────────────────
const FloatingCircle = ({
  size, style, delay,
}: { size: number; style: any; delay: number }) => {
  const anim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 4000, delay, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 4000, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [0, -18] });
  return (
    <Animated.View style={[{
      position: 'absolute', width: size, height: size,
      borderRadius: size / 2, backgroundColor: 'rgba(255,255,255,1)',
      transform: [{ translateY }],
    }, style]} />
  );
};

// ══════════════════════════════════════════════════════════════════
// HEADER - same style as Menu/Home/Checkout
// ══════════════════════════════════════════════════════════════════
const OrderHeader = ({
  customerName,
  restaurantName,
  orderType,
  displayOrderId,
  total,
  onBackToMenu,
  headerAnim,
}: {
  customerName: string;
  restaurantName: string;
  orderType: OrderType;
  displayOrderId: string;
  total: number;
  onBackToMenu: () => void;
  headerAnim: Animated.Value;
}) => {
  const greeting = getGreeting();
  const titleName = customerDisplayName(customerName);
  const initial = titleName.charAt(0).toUpperCase();

  const translateY = headerAnim.interpolate({
    inputRange: [0, 1], outputRange: [-80, 0],
  });

  const getOrderBadge = () => {
    switch (orderType as string) {
      case 'delivery': return { emoji: '🛵', label: 'Delivery', gradient: ['#FF9347', '#FF7A3C'] };
      case 'takeaway': return { emoji: '🥡', label: 'Takeaway', gradient: ['#667eea', '#764ba2'] };
      case 'dinein':
      case 'dine_in': 
        return { emoji: '🍽️', label: 'Dine-In', gradient: ['#11998e', '#38ef7d'] };
      default:
        return { emoji: '🍔', label: 'Order', gradient: ['#FF9347', '#FF7A3C'] };
    }
  };
  const badge = getOrderBadge();

  return (
    <Animated.View
      style={[styles.headerWrapper, { opacity: headerAnim, transform: [{ translateY }] }]}
    >
      <LinearGradient
        colors={['#FF9347', '#FF7A3C', '#FF6B2B']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <FloatingCircle size={140} style={{ top: -45, right: -35, opacity: 0.1 }} delay={0} />
        <FloatingCircle size={80} style={{ top: 25, left: -20, opacity: 0.08 }} delay={1000} />
        <FloatingCircle size={50} style={{ bottom: 20, right: 70, opacity: 0.12 }} delay={600} />

        <View style={{ height: STATUSBAR_HEIGHT }} />

        {/* TOP ROW */}
        <View style={styles.headerTopRow}>
          {/* LEFT: Profile */}
          <View style={styles.headerLeft}>
            <LinearGradient
              colors={['rgba(255,255,255,0.35)', 'rgba(255,255,255,0.18)']}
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

          {/* RIGHT: Menu button */}
          <View style={styles.headerRight}>
            <TouchableOpacity
              style={styles.menuBtn}
              onPress={onBackToMenu}
              activeOpacity={0.8}
            >
              <View style={styles.menuBtnInner}>
                <Ionicons name="restaurant-outline" size={18} color="#FFFFFF" />
              </View>
            </TouchableOpacity>
          </View>
        </View>

        {/* ORDER TYPE + ORDER ID ROW */}
        <View style={styles.orderInfoRow}>
          <Text style={styles.pageTitleLabel}>Tracking</Text>
          <View style={styles.verticalDivider} />
          <View style={styles.liveIndicator}>
            <View style={styles.liveDotSmall} />
            <Text style={styles.orderHintText}>Live Tracking</Text>
          </View>
          <View style={{ flex: 1 }} />
          <LinearGradient
            colors={badge.gradient as any}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.orderTypePill}
          >
            <Text style={styles.orderTypePillEmoji}>{badge.emoji}</Text>
            <Text style={styles.orderTypePillLabel}>{badge.label}</Text>
          </LinearGradient>
        </View>

          {/* Order ID */}
          <View style={styles.orderIdChip}>
            <Ionicons name="receipt-outline" size={11} color="rgba(255,255,255,0.9)" />
            <Text style={styles.orderIdText} numberOfLines={1}>
              {displayOrderId}
            </Text>
          </View>

        {/* SEARCH BAR (not active search - shows order summary) */}
        <View style={styles.headerSearchBar}>
          <Ionicons name="checkmark-circle" size={20} color="#4CAF50" />
          <Text style={styles.headerSearchText}>
            Order placed successfully!
          </Text>
          <View style={styles.headerSearchRight}>
            <Text style={styles.headerSearchAmount}>
              LKR {total.toLocaleString()}
            </Text>
          </View>
        </View>

        <View style={{ height: 8 }} />
      </LinearGradient>

      <View style={styles.headerCurve} />
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// SUCCESS ANIMATION (confetti + checkmark)
// ══════════════════════════════════════════════════════════════════
const SuccessBanner = ({
  orderType,
  displayOrderId,
  contentAnim,
}: {
  orderType: OrderType;
  displayOrderId: string;
  contentAnim: Animated.Value;
}) => {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.delay(300),
      Animated.spring(scaleAnim, {
        toValue: 1, friction: 5, tension: 80, useNativeDriver: true,
      }),
    ]).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(rotateAnim, { toValue: 1, duration: 3000, useNativeDriver: true }),
        Animated.timing(rotateAnim, { toValue: 0, duration: 3000, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const rotate = rotateAnim.interpolate({
    inputRange: [0, 1], outputRange: ['-5deg', '5deg'],
  });

  const getTitle = () => {
    switch (orderType) {
      case 'delivery': return "Order's on its way! 🛵";
      case 'takeaway': return "Order confirmed! 🥡";
      case 'dinein':
      case 'dine_in': return "Order placed! 🍽️";
      default: return 'Order confirmed!';
    }
  };

  const getSubtitle = () => {
    switch (orderType) {
      case 'delivery': return 'Your food will be delivered soon';
      case 'takeaway': return "We'll notify you when it's ready";
      case 'dinein':
      case 'dine_in': return "Our staff will bring it to your table";
      default: return 'Thank you for your order';
    }
  };

  const translateY = contentAnim.interpolate({
    inputRange: [0, 1], outputRange: [30, 0],
  });

  return (
    <Animated.View style={[styles.successBanner, { opacity: contentAnim, transform: [{ translateY }] }]}>
      <LinearGradient
        colors={['#FFFFFF', '#FFF5F0']}
        style={styles.successBannerGrad}
      >
        {/* Confetti decorations */}
        {['🎊', '🎉', '✨', '🌟', '🎈'].map((emoji, i) => (
          <Animated.Text
            key={i}
            style={[
              styles.confettiEmoji,
              {
                top: `${10 + i * 15}%`,
                left: i % 2 === 0 ? `${5 + i * 8}%` : undefined,
                right: i % 2 !== 0 ? `${5 + i * 8}%` : undefined,
                opacity: 0.3,
                transform: [{ rotate }],
              },
            ]}
          >
            {emoji}
          </Animated.Text>
        ))}

        {/* Success circle */}
        <Animated.View
          style={[styles.successCircleWrapper, { transform: [{ scale: scaleAnim }] }]}
        >
          <LinearGradient
            colors={['#E8F5E9', '#C8E6C9']}
            style={styles.successCircleOuter}
          >
            <LinearGradient
              colors={['#4CAF50', '#66BB6A']}
              style={styles.successCircleInner}
            >
              <Ionicons name="checkmark" size={42} color="#FFFFFF" />
            </LinearGradient>
          </LinearGradient>
        </Animated.View>

        <Text style={styles.successTitle}>{getTitle()}</Text>
        <Text style={styles.successSubtitle}>{getSubtitle()}</Text>

        {/* Order ID */}
        <View style={styles.successOrderId}>
          <Text style={styles.successOrderIdLabel}>Order ID</Text>
          <Text style={styles.successOrderIdValue}>{displayOrderId}</Text>
        </View>
      </LinearGradient>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// LIVE STATUS TRACKER
// ══════════════════════════════════════════════════════════════════
const LiveStatusTracker = ({
  currentStatus,
  orderType,
  estimatedTime,
  contentAnim,
}: {
  currentStatus: OrderStatus;
  orderType: OrderType;
  estimatedTime: string;
  contentAnim: Animated.Value;
}) => {
  const statuses = getStatusList(orderType);
  const currentIndex = statuses.findIndex((s) => s.key === currentStatus);

  const progressAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: currentIndex,
      duration: 800,
      useNativeDriver: false,
    }).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.15, duration: 700, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    ).start();
  }, [currentIndex]);

  const translateY = contentAnim.interpolate({
    inputRange: [0, 1], outputRange: [40, 0],
  });

  const currentStatusInfo = statuses[currentIndex];

  return (
    <Animated.View style={[styles.sectionWrapper, { opacity: contentAnim, transform: [{ translateY }] }]}>
      <Text style={styles.sectionTitle}>Live Order Status</Text>

      <View style={styles.trackerCard}>
        {/* Current status hero */}
        <LinearGradient
          colors={currentStatusInfo.gradient as any}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={styles.currentStatusHero}
        >
          <View style={styles.currentStatusBgCircle1} />
          <View style={styles.currentStatusBgCircle2} />

          {/* Icon */}
          <Animated.View style={[styles.currentStatusIcon, { transform: [{ scale: pulseAnim }] }]}>
            <View style={styles.currentStatusIconInner}>
              <Ionicons name={currentStatusInfo.icon as any} size={28} color={currentStatusInfo.color} />
            </View>
          </Animated.View>

          {/* Text */}
          <View style={styles.currentStatusText}>
            <View style={styles.currentStatusLiveRow}>
              <View style={styles.currentStatusLiveDot} />
              <Text style={styles.currentStatusLiveLabel}>Live Update</Text>
            </View>
            <Text style={styles.currentStatusLabel}>{currentStatusInfo.label}</Text>
            <Text style={styles.currentStatusDesc}>{currentStatusInfo.description}</Text>
          </View>

          {/* Estimated time */}
          <View style={styles.currentStatusTime}>
            <Ionicons name="time-outline" size={14} color="rgba(255,255,255,0.9)" />
            <Text style={styles.currentStatusTimeText}>
              {estimatedTime}
            </Text>
          </View>
        </LinearGradient>

        {/* Progress steps */}
        <View style={styles.stepsContainer}>
          {statuses.map((status, index) => {
            const isCompleted = index < currentIndex;
            const isCurrent = index === currentIndex;
            const isPending = index > currentIndex;

            return (
              <View key={status.key} style={styles.stepRow}>
                {/* Left: indicator */}
                <View style={styles.stepIndicatorCol}>
                  {/* Circle */}
                  {isCompleted ? (
                    <LinearGradient
                      colors={status.gradient as any}
                      style={styles.stepCircleCompleted}
                    >
                      <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                    </LinearGradient>
                  ) : isCurrent ? (
                    <View style={styles.stepCircleCurrentWrapper}>
                      <Animated.View
                        style={[styles.stepCirclePulse, {
                          transform: [{ scale: pulseAnim }],
                          backgroundColor: currentStatusInfo.color + '30',
                        }]}
                      />
                      <LinearGradient
                        colors={status.gradient as any}
                        style={styles.stepCircleCurrent}
                      >
                        <View style={styles.stepCircleCurrentDot} />
                      </LinearGradient>
                    </View>
                  ) : (
                    <View style={styles.stepCirclePending} />
                  )}

                  {/* Connector line */}
                  {index < statuses.length - 1 && (
                    <View
                      style={[
                        styles.stepConnector,
                        isCompleted && styles.stepConnectorCompleted,
                        isCurrent && styles.stepConnectorCurrent,
                      ]}
                    />
                  )}
                </View>

                {/* Right: content */}
                <View style={styles.stepContent}>
                  <View style={styles.stepContentRow}>
                    <View style={styles.stepTextArea}>
                      <Text style={[
                        styles.stepLabel,
                        isCompleted && styles.stepLabelCompleted,
                        isCurrent && styles.stepLabelCurrent,
                        isPending && styles.stepLabelPending,
                      ]}>
                        {status.label}
                      </Text>
                      {(isCompleted || isCurrent) && (
                        <Text style={[
                          styles.stepDesc,
                          isCurrent && styles.stepDescCurrent,
                        ]}>
                          {status.description}
                        </Text>
                      )}
                    </View>

                    {isCompleted && (
                      <Text style={styles.stepTime}>✓</Text>
                    )}
                    {isCurrent && (
                      <View style={[styles.stepCurrentBadge, { backgroundColor: currentStatusInfo.color + '15' }]}>
                        <Text style={[styles.stepCurrentBadgeText, { color: currentStatusInfo.color }]}>
                          Now
                        </Text>
                      </View>
                    )}
                  </View>
                </View>
              </View>
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// ORDER SUMMARY
// ══════════════════════════════════════════════════════════════════
const OrderSummary = ({
  order,
  contentAnim,
}: {
  order: typeof FALLBACK_ORDER;
  contentAnim: Animated.Value;
}) => {
  const translateY = contentAnim.interpolate({
    inputRange: [0, 1], outputRange: [50, 0],
  });

  return (
    <Animated.View style={[styles.sectionWrapper, { opacity: contentAnim, transform: [{ translateY }] }]}>
      <Text style={styles.sectionTitle}>Order Summary</Text>

      <View style={styles.summaryCard}>
        {/* Items */}
        {order.items.map((item, i) => (
          <View
            key={item.id}
            style={[styles.summaryItem, i < order.items.length - 1 && styles.summaryItemBorder]}
          >
            <LinearGradient colors={['#FFF5F0', '#FFE8D9']} style={styles.summaryItemEmoji}>
              <Text style={styles.summaryItemEmojiText}>{item.emoji}</Text>
            </LinearGradient>
            <View style={styles.summaryItemInfo}>
              <Text style={styles.summaryItemName} numberOfLines={1}>{item.name}</Text>
              <View style={styles.summaryItemMeta}>
                <View style={[
                  styles.summaryPortionBadge,
                  item.portion === 'half' ? styles.portionHalf : styles.portionFull,
                ]}>
                  <Text style={styles.summaryPortionText}>
                    {item.portion === 'half' ? '½ Half' : 'Full'}
                  </Text>
                </View>
                <Text style={styles.summaryItemQty}>× {item.quantity}</Text>
              </View>
            </View>
            <Text style={styles.summaryItemPrice}>
              LKR {item.price.toLocaleString()}
            </Text>
          </View>
        ))}

        {/* Bill breakdown */}
        <View style={styles.billSection}>
          {[
            { label: 'Subtotal', value: `LKR ${order.subtotal.toLocaleString()}`, color: '#424242' },
            ...(order.serviceCharge > 0 ? [
              { label: 'Service Charge (5%)', value: `LKR ${order.serviceCharge.toLocaleString()}`, color: '#424242' }
            ] : []),
            ...(order.orderType === 'delivery' ? [
              { label: 'Delivery Fee', value: `LKR ${order.deliveryFee.toLocaleString()}`, color: '#424242' }
            ] : []),
            ...(order.discount > 0 ? [
              { label: '🏷️ Discount', value: `-LKR ${order.discount.toLocaleString()}`, color: '#4CAF50' }
            ] : []),
          ].map((row, i) => (
            <View key={i} style={styles.billRow}>
              <Text style={styles.billLabel}>{row.label}</Text>
              <Text style={[styles.billValue, { color: row.color }]}>{row.value}</Text>
            </View>
          ))}

          <View style={styles.billDivider} />

          <View style={styles.billTotalRow}>
            <Text style={styles.billTotalLabel}>Total Paid</Text>
            <View style={styles.billTotalRight}>
              <Text style={styles.billTotalCurrency}>LKR</Text>
              <Text style={styles.billTotalAmount}>{order.total.toLocaleString()}</Text>
            </View>
          </View>

          {/* Payment method */}
          <View style={styles.paymentMethodRow}>
            <View style={styles.paymentMethodLeft}>
              <View style={[
                styles.paymentMethodIcon,
                { backgroundColor: order.paymentMethod === 'cash' ? '#E8F5E9' : '#E3F2FD' },
              ]}>
                <Ionicons
                  name={order.paymentMethod === 'cash' ? 'cash-outline' : 'card-outline'}
                  size={16}
                  color={order.paymentMethod === 'cash' ? '#4CAF50' : '#2196F3'}
                />
              </View>
              <Text style={styles.paymentMethodText}>
                {(() => {
                  const ot = String(order.orderType || '');
                  const card = order.paymentMethod !== 'cash';
                  if (ot === 'delivery') return card ? 'Credit / Debit Card' : 'Cash on Delivery';
                  if (ot === 'dinein' || ot === 'dine_in') return card ? 'Card at table' : 'Cash at table';
                  return card ? 'Card at counter' : 'Cash at counter';
                })()}
              </Text>
            </View>
            <View style={styles.paidBadge}>
              <Ionicons name="checkmark-circle" size={14} color="#4CAF50" />
              <Text style={styles.paidBadgeText}>Paid</Text>
            </View>
          </View>
        </View>
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// DELIVERY / TABLE INFO
// ══════════════════════════════════════════════════════════════════
const DeliveryInfo = ({
  order, contentAnim,
}: {
  order: typeof FALLBACK_ORDER;
  contentAnim: Animated.Value;
}) => {
  const translateY = contentAnim.interpolate({
    inputRange: [0, 1], outputRange: [60, 0],
  });
  const type = order.orderType as string;

  if (type === 'delivery') {
    return (
      <Animated.View style={[styles.sectionWrapper, { opacity: contentAnim, transform: [{ translateY }] }]}>
        <Text style={styles.sectionTitle}>Delivery Details</Text>
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <View style={[styles.infoIconBox, { backgroundColor: '#E8F5E9' }]}>
              <Ionicons name="location" size={20} color="#4CAF50" />
            </View>
            <View style={styles.infoText}>
              <Text style={styles.infoLabel}>Delivering to</Text>
              <Text style={styles.infoValue}>{order.address}</Text>
            </View>
          </View>

          <View style={styles.infoRowDivider} />

          <View style={styles.infoRow}>
            <View style={[styles.infoIconBox, { backgroundColor: '#FFF3E0' }]}>
              <Ionicons name="bicycle" size={20} color="#FF9800" />
            </View>
            <View style={styles.infoText}>
              <Text style={styles.infoLabel}>Delivery</Text>
              <Text style={styles.infoValue}>Est. {order.estimatedTime}</Text>
            </View>
          </View>
        </View>
      </Animated.View>
    );
  }

  if (type === 'dinein' || type === 'dine_in') {
    return (
      <Animated.View style={[styles.sectionWrapper, { opacity: contentAnim, transform: [{ translateY }] }]}>
        <Text style={styles.sectionTitle}>Table Details</Text>
        <View style={styles.infoCard}>
          <View style={styles.dineInInfoRow}>
            <LinearGradient
              colors={['#11998e', '#38ef7d']}
              style={styles.tableNumBox}
            >
              <Text style={styles.tableNumWord}>TABLE</Text>
              <Text style={styles.tableNumValue}>{order.tableNumber}</Text>
            </LinearGradient>
            <View style={styles.infoText}>
              <Text style={styles.infoLabel}>Dine-In at</Text>
              <Text style={styles.infoValue}>{order.restaurantName}</Text>
              <View style={styles.tableReadyRow}>
                <View style={styles.tableReadyDot} />
                <Text style={styles.tableReadyText}>Food being prepared</Text>
              </View>
            </View>
          </View>
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.sectionWrapper, { opacity: contentAnim, transform: [{ translateY }] }]}>
      <Text style={styles.sectionTitle}>Pickup Details</Text>
      <View style={styles.infoCard}>
        <View style={styles.infoRow}>
          <View style={[styles.infoIconBox, { backgroundColor: '#EDE7F6' }]}>
            <Ionicons name="storefront" size={20} color="#9C27B0" />
          </View>
          <View style={styles.infoText}>
            <Text style={styles.infoLabel}>Pick up from</Text>
            <Text style={styles.infoValue}>{order.restaurantName}</Text>
            <Text style={styles.infoSubValue}>We will notify you when it is ready</Text>
          </View>
        </View>
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// ACTION BUTTONS
// ══════════════════════════════════════════════════════════════════
const ActionButtons = ({
  onContinueShopping,
  onTrackOrder,
  contentAnim,
}: {
  onContinueShopping: () => void;
  onTrackOrder: () => void;
  contentAnim: Animated.Value;
}) => {
  const translateY = contentAnim.interpolate({
    inputRange: [0, 1], outputRange: [70, 0],
  });

  return (
    <Animated.View style={[styles.actionButtons, { opacity: contentAnim, transform: [{ translateY }] }]}>
      {/* Continue Shopping */}
      <TouchableOpacity
        style={styles.continueBtn}
        onPress={onContinueShopping}
        activeOpacity={0.8}
      >
        <Ionicons name="restaurant-outline" size={18} color="#FF7A3C" />
        <Text style={styles.continueBtnText}>Continue Shopping</Text>
      </TouchableOpacity>

      {/* Track Order */}
      <TouchableOpacity
        onPress={onTrackOrder}
        activeOpacity={0.9}
        style={styles.trackBtnWrapper}
      >
        <LinearGradient
          colors={['#FF9347', '#FF7A3C']}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={styles.trackBtn}
        >
          <Ionicons name="navigate" size={18} color="#FFFFFF" />
          <Text style={styles.trackBtnText}>Track Order</Text>
          <Ionicons name="chevron-forward" size={16} color="#FFFFFF" />
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
};



// ══════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════
export default function CartAddedScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const scrollRef = useRef<ScrollView>(null);
  const {
    customerName: ctxCustomerName,
    restaurantName: ctxRestaurantName,
    orderType: ctxOrderType,
    lastOrderId,
    orderStatus,
    API_HOST,
  } = useCart();

  const { status: socketStatus } = useOrderTracking(lastOrderId);

  // Determine order type from params
  const orderTypeParam = (params.orderType as OrderType) || 'delivery';
  const tableNumParam = params.tableNumber ? parseInt(params.tableNumber as string) : 0;
  const totalParam = params.total ? parseInt(params.total as string) : 0;

  const [orderFromApi, setOrderFromApi] = useState<any | null>(null);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (!lastOrderId) {
        setOrderFromApi(null);
        return;
      }
      try {
        const res = await fetch(`${API_HOST}/api/orders/${lastOrderId}/track`);
        if (!res.ok) return;
        const data = await res.json();
        if (!alive) return;
        setOrderFromApi(data?.order || null);
      } catch {
        // ignore (offline etc.)
      }
    };
    load();
    return () => {
      alive = false;
    };
  }, [API_HOST, lastOrderId, orderStatus]);

  const resolvedType = normalizeMobileOrderType(
    orderFromApi?.orderType,
    normalizeMobileOrderType(ctxOrderType as string, orderTypeParam),
  );

  const displayOrderId = formatDisplayOrderId(orderFromApi?.orderNumber, lastOrderId);

  const estimatedFromApi =
    orderFromApi?.estimatedPrepTime != null && orderFromApi.estimatedPrepTime !== ''
      ? `${orderFromApi.estimatedPrepTime} min`
      : null;

  const order = {
    ...FALLBACK_ORDER,
    orderId: lastOrderId || FALLBACK_ORDER.orderId,
    restaurantName:
      orderFromApi?.restaurant?.name ||
      ctxRestaurantName ||
      FALLBACK_ORDER.restaurantName,
    customerName:
      String(orderFromApi?.customer?.name || '').trim() ||
      ctxCustomerName ||
      FALLBACK_ORDER.customerName,
    orderType: resolvedType,
    tableNumber: Number(
      orderFromApi?.tableNumber != null ? orderFromApi.tableNumber : tableNumParam,
    ),
    subtotal: Number(orderFromApi?.subtotal ?? FALLBACK_ORDER.subtotal),
    serviceCharge: Number(orderFromApi?.serviceCharge ?? FALLBACK_ORDER.serviceCharge),
    deliveryFee: Number(orderFromApi?.deliveryFee ?? FALLBACK_ORDER.deliveryFee),
    total: Number(orderFromApi?.totalAmount ?? totalParam ?? FALLBACK_ORDER.total),
    address: String(orderFromApi?.deliveryAddress || FALLBACK_ORDER.address || ''),
    estimatedTime:
      estimatedFromApi ||
      (resolvedType === 'delivery'
        ? '30–45 mins'
        : resolvedType === 'takeaway'
          ? '15–25 mins'
          : '15–30 mins'),
    paymentMethod:
      String(orderFromApi?.paymentMethod || '').toLowerCase() === 'card' ? 'card' : 'cash',
    items: Array.isArray(orderFromApi?.items)
      ? orderFromApi.items.map((it: any) => ({
          id: String(it?.id || it?.dishId || Math.random()),
          name: String(it?.dishName || it?.name || 'Item'),
          emoji: '🍽️',
          portion: (String(it?.portionType || 'full') === 'half' ? 'half' : 'full') as 'half' | 'full',
          quantity: Number(it?.quantity || 1),
          price: Number(it?.lineTotal || it?.unitPrice || 0),
        }))
      : FALLBACK_ORDER.items,
  };

  const statuses = getStatusList(order.orderType);
  const statusKeys = statuses.map(s => s.key);

  const liveStatus = normalizeBackendStatus(
    socketStatus && String(socketStatus).trim() !== '' ? socketStatus : orderStatus,
  );
  const currentStatus: OrderStatus = statusKeys.includes(liveStatus) ? liveStatus : statusKeys[0];

  // Animations
  const headerAnim = useRef(new Animated.Value(0)).current;
  const contentAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Entrance animations
    Animated.stagger(150, [
      Animated.spring(headerAnim, {
        toValue: 1, friction: 8, tension: 50, useNativeDriver: true,
      }),
      Animated.timing(contentAnim, {
        toValue: 1, duration: 500, useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <View style={styles.screen}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      {/* HEADER */}
      <OrderHeader
        customerName={order.customerName}
        restaurantName={order.restaurantName}
        orderType={order.orderType}
        displayOrderId={displayOrderId}
        total={order.total}
        onBackToMenu={() => router.push('/menu')}
        headerAnim={headerAnim}
      />

      {/* SCROLL */}
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* SUCCESS BANNER */}
        <SuccessBanner orderType={order.orderType} displayOrderId={displayOrderId} contentAnim={contentAnim} />

        {/* LIVE STATUS TRACKER */}
        <LiveStatusTracker
          currentStatus={currentStatus}
          orderType={order.orderType}
          estimatedTime={order.estimatedTime}
          contentAnim={contentAnim}
        />

        {/* DELIVERY / TABLE INFO */}
        <DeliveryInfo order={order} contentAnim={contentAnim} />

        {/* ORDER SUMMARY */}
        <OrderSummary order={order} contentAnim={contentAnim} />

        {/* ACTION BUTTONS */}
        <ActionButtons
          onContinueShopping={() => router.push('/menu')}
          onTrackOrder={() => {
            scrollRef.current?.scrollTo({ y: 340, animated: true });
          }}
          contentAnim={contentAnim}
        />

        <View style={{ height: 120 }} />
      </ScrollView>

      <FooterNav />
    </View>
  );
}

// ─── STYLES ──────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F5F6FA' },

  // Header
  headerWrapper: { zIndex: 10 },
  headerGradient: {
    paddingHorizontal: 20, paddingBottom: 20, overflow: 'hidden',
  },
  headerCurve: {
    position: 'absolute', bottom: -1, left: 0, right: 0,
    height: 20, backgroundColor: '#F5F6FA',
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
  },
  headerTopRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginTop: 12, marginBottom: 14,
  },
  headerLeft: {
    flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1,
  },
  profileAvatar: {
    width: 44, height: 44, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.4)',
  },
  profileInitial: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  profileNameArea: { flex: 1 },
  greetingRow: { flexDirection: 'row', alignItems: 'center', gap: 3, marginBottom: 1 },
  greetingIcon: { fontSize: 11 },
  greetingText: { fontSize: 11, color: 'rgba(255,255,255,0.85)' },
  profileName: { fontSize: 15, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  headerRestaurantSub: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.88)',
    marginTop: 2,
    maxWidth: SCREEN_WIDTH * 0.42,
  },
  headerRight: { alignItems: 'flex-end', gap: 8 },
  menuBtn: { width: 38, height: 38, borderRadius: 11, overflow: 'hidden' },
  menuBtnInner: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 11,
  },

  // Order info row
  orderInfoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  pageTitleLabel: { fontSize: 20, fontWeight: '900', color: '#FFFFFF', letterSpacing: -0.3 },
  verticalDivider: { width: 1.5, height: 16, backgroundColor: 'rgba(255,255,255,0.3)', marginHorizontal: 10 },
  orderHintText: { fontSize: 13, color: 'rgba(255,255,255,0.85)', fontWeight: '600' },
  liveIndicator: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDotSmall: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#4CAF50' },
  orderTypePill: {
    flexDirection: 'row', alignItems: 'center', gap: 5,
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10,
  },
  orderTypePillEmoji: { fontSize: 13 },
  orderTypePillLabel: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },
  orderTypeDivider: { width: 1, height: 14, backgroundColor: 'rgba(255,255,255,0.3)' },
  orderSubRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },

  liveDot: {
    width: 8, height: 8, borderRadius: 4, backgroundColor: '#4CAF50',
  },
  liveText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },

  // Order ID chip
  orderIdChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10, paddingVertical: 5,
    borderRadius: 10, flex: 1,
  },
  orderIdText: { fontSize: 12, fontWeight: '600', color: '#FFFFFF' },

  // Header search bar (success display)
  headerSearchBar: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: '#FFFFFF', borderRadius: 16,
    paddingHorizontal: 16, paddingVertical: 4, gap: 10,
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1, shadowRadius: 10, elevation: 5,
    height: 52,
  },
  headerSearchText: {
    flex: 1, fontSize: 14, fontWeight: '600', color: '#212121',
  },
  headerSearchRight: {
    backgroundColor: '#FFF5F0', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10,
  },
  headerSearchAmount: { fontSize: 14, fontWeight: '800', color: '#FF7A3C' },

  // Scroll
  scroll: { flex: 1, marginTop: -8 },
  scrollContent: { paddingTop: 16, paddingHorizontal: 16 },

  // Section wrapper
  sectionWrapper: { marginBottom: 20 },
  sectionTitle: {
    fontSize: 15, fontWeight: '700', color: '#212121',
    marginBottom: 10, letterSpacing: -0.2,
  },

  // Success Banner
  successBanner: { marginBottom: 20 },
  successBannerGrad: {
    borderRadius: 20, padding: 28, alignItems: 'center',
    overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06, shadowRadius: 12, elevation: 4,
  },
  confettiEmoji: { position: 'absolute', fontSize: 20 },
  successCircleWrapper: { marginBottom: 20 },
  successCircleOuter: {
    width: 100, height: 100, borderRadius: 50,
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#4CAF50', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25, shadowRadius: 16, elevation: 8,
  },
  successCircleInner: {
    width: 76, height: 76, borderRadius: 38,
    alignItems: 'center', justifyContent: 'center',
  },
  successTitle: {
    fontSize: 22, fontWeight: '800', color: '#212121',
    textAlign: 'center', marginBottom: 6, letterSpacing: -0.3,
  },
  successSubtitle: {
    fontSize: 14, color: '#9E9E9E', textAlign: 'center', lineHeight: 20,
  },
  successOrderId: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    marginTop: 20, paddingHorizontal: 20, paddingVertical: 10,
    backgroundColor: '#F5F5F5', borderRadius: 12,
  },
  successOrderIdLabel: { fontSize: 13, color: '#9E9E9E', fontWeight: '500' },
  successOrderIdValue: { fontSize: 15, fontWeight: '800', color: '#212121' },

  // Live Tracker
  trackerCard: {
    backgroundColor: '#FFFFFF', borderRadius: 20, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06, shadowRadius: 10, elevation: 3,
  },

  // Current status hero
  currentStatusHero: {
    flexDirection: 'row', alignItems: 'center',
    padding: 16, gap: 14, overflow: 'hidden', position: 'relative',
  },
  currentStatusBgCircle1: {
    position: 'absolute', width: 120, height: 120,
    borderRadius: 60, backgroundColor: 'rgba(255,255,255,0.1)',
    top: -30, right: -20,
  },
  currentStatusBgCircle2: {
    position: 'absolute', width: 70, height: 70,
    borderRadius: 35, backgroundColor: 'rgba(255,255,255,0.06)',
    bottom: -15, left: 60,
  },
  currentStatusIcon: { zIndex: 1 },
  currentStatusIconInner: {
    width: 56, height: 56, borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center', justifyContent: 'center',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08, shadowRadius: 6, elevation: 3,
  },
  currentStatusText: { flex: 1, zIndex: 1 },
  currentStatusLiveRow: {
    flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4,
  },
  currentStatusLiveDot: {
    width: 7, height: 7, borderRadius: 3.5, backgroundColor: 'rgba(255,255,255,0.9)',
  },
  currentStatusLiveLabel: {
    fontSize: 11, fontWeight: '700', color: 'rgba(255,255,255,0.9)',
    textTransform: 'uppercase', letterSpacing: 0.5,
  },
  currentStatusLabel: {
    fontSize: 18, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3,
  },
  currentStatusDesc: {
    fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2,
  },
  currentStatusTime: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8, paddingVertical: 6, borderRadius: 10,
  },
  currentStatusTimeText: {
    fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.95)',
  },

  // Steps
  stepsContainer: { padding: 16 },
  stepRow: {
    flexDirection: 'row', minHeight: 50,
  },
  stepIndicatorCol: {
    width: 32, alignItems: 'center',
  },
  stepCircleCompleted: {
    width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  stepCircleCurrentWrapper: {
    width: 28, height: 28,
    alignItems: 'center', justifyContent: 'center',
    position: 'relative',
  },
  stepCirclePulse: {
    position: 'absolute', width: 36, height: 36, borderRadius: 18,
  },
  stepCircleCurrent: {
    width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
    zIndex: 1,
  },
  stepCircleCurrentDot: {
    width: 12, height: 12, borderRadius: 6, backgroundColor: '#FFFFFF',
  },
  stepCirclePending: {
    width: 28, height: 28, borderRadius: 14,
    backgroundColor: '#F0F0F0',
    borderWidth: 2, borderColor: '#E0E0E0',
  },
  stepConnector: {
    width: 2, flex: 1, backgroundColor: '#F0F0F0',
    marginVertical: 4, alignSelf: 'center',
  },
  stepConnectorCompleted: { backgroundColor: '#4CAF50' },
  stepConnectorCurrent: { backgroundColor: '#E0E0E0' },
  stepContent: {
    flex: 1, paddingLeft: 12, paddingBottom: 16,
    justifyContent: 'flex-start', paddingTop: 3,
  },
  stepContentRow: {
    flexDirection: 'row', alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  stepTextArea: { flex: 1 },
  stepLabel: { fontSize: 14, fontWeight: '600', color: '#9E9E9E' },
  stepLabelCompleted: { color: '#424242' },
  stepLabelCurrent: { color: '#212121', fontWeight: '700', fontSize: 15 },
  stepLabelPending: { color: '#BDBDBD' },
  stepDesc: { fontSize: 12, color: '#9E9E9E', marginTop: 3 },
  stepDescCurrent: { color: '#757575' },
  stepTime: { fontSize: 12, fontWeight: '700', color: '#4CAF50', paddingTop: 2 },
  stepCurrentBadge: {
    paddingHorizontal: 8, paddingVertical: 3,
    borderRadius: 8, marginLeft: 8,
  },
  stepCurrentBadgeText: { fontSize: 11, fontWeight: '700' },

  // Info cards
  infoCard: {
    backgroundColor: '#FFFFFF', borderRadius: 18,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
    overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row', alignItems: 'center',
    gap: 14, padding: 16,
  },
  infoRowDivider: { height: 1, backgroundColor: '#F5F5F5', marginHorizontal: 16 },
  infoIconBox: {
    width: 44, height: 44, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  infoText: { flex: 1 },
  infoLabel: { fontSize: 11, color: '#9E9E9E', fontWeight: '500', marginBottom: 3 },
  infoValue: { fontSize: 14, fontWeight: '600', color: '#212121' },
  infoSubValue: { fontSize: 12, color: '#9E9E9E', marginTop: 2 },
  dineInInfoRow: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  tableNumBox: {
    width: 70, height: 70, borderRadius: 16,
    alignItems: 'center', justifyContent: 'center',
  },
  tableNumWord: {
    fontSize: 8, fontWeight: '800', color: 'rgba(255,255,255,0.8)',
    letterSpacing: 1.2, textTransform: 'uppercase',
  },
  tableNumValue: { fontSize: 30, fontWeight: '800', color: '#FFFFFF' },
  tableReadyRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 4 },
  tableReadyDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#FF9800' },
  tableReadyText: { fontSize: 11, fontWeight: '600', color: '#FF9800' },

  // Order Summary
  summaryCard: {
    backgroundColor: '#FFFFFF', borderRadius: 20, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  summaryItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12, gap: 12,
  },
  summaryItemBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  summaryItemEmoji: {
    width: 48, height: 48, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
  },
  summaryItemEmojiText: { fontSize: 24 },
  summaryItemInfo: { flex: 1 },
  summaryItemName: { fontSize: 14, fontWeight: '600', color: '#212121', marginBottom: 4 },
  summaryItemMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  summaryPortionBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  portionHalf: { backgroundColor: '#E3F2FD' },
  portionFull: { backgroundColor: '#E8F5E9' },
  summaryPortionText: { fontSize: 10, fontWeight: '700', color: '#424242' },
  summaryItemQty: { fontSize: 13, color: '#9E9E9E', fontWeight: '500' },
  summaryItemPrice: { fontSize: 14, fontWeight: '700', color: '#FF7A3C' },

  // Bill
  billSection: { paddingHorizontal: 16, paddingBottom: 16 },
  billRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    alignItems: 'center', paddingVertical: 6,
  },
  billLabel: { fontSize: 13, color: '#757575' },
  billValue: { fontSize: 13, fontWeight: '600' },
  billDivider: {
    height: 1.5, backgroundColor: '#F0F0F0', marginVertical: 10, borderRadius: 1,
  },
  billTotalRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingVertical: 4,
  },
  billTotalLabel: { fontSize: 16, fontWeight: '800', color: '#212121' },
  billTotalRight: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  billTotalCurrency: { fontSize: 12, fontWeight: '600', color: '#9E9E9E' },
  billTotalAmount: { fontSize: 24, fontWeight: '800', color: '#FF7A3C' },

  // Payment method row
  paymentMethodRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 14, paddingTop: 14,
    borderTopWidth: 1, borderTopColor: '#F5F5F5',
  },
  paymentMethodLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  paymentMethodIcon: {
    width: 36, height: 36, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  paymentMethodText: { fontSize: 14, fontWeight: '600', color: '#424242' },
  paidBadge: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: '#E8F5E9', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10,
  },
  paidBadgeText: { fontSize: 12, fontWeight: '700', color: '#4CAF50' },

  // Action Buttons
  actionButtons: { gap: 12, marginBottom: 20 },
  continueBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 52, borderRadius: 16,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5, borderColor: '#FFD0B8',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 6, elevation: 2,
  },
  continueBtnText: { fontSize: 15, fontWeight: '700', color: '#FF7A3C' },
  trackBtnWrapper: { borderRadius: 16, overflow: 'hidden' },
  trackBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 56, borderRadius: 16,
    shadowColor: '#FF7A3C', shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3, shadowRadius: 14, elevation: 10,
  },
  trackBtnText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },


});
