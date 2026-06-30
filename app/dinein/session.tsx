import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, Dimensions, StatusBar,
  Animated, Platform, Alert,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useCart, SessionOrder } from '../../context/CartContext';
import { customerDisplayName } from '../../constants/headerDisplay';
import FooterNav from '../../components/FooterNav';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const STATUSBAR_HEIGHT =
  StatusBar.currentHeight || (Platform.OS === 'ios' ? 44 : 0);

// ─── Helpers ──────────────────────────────────────────────────────
const formatDuration = (secs: number): string => {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) {
    return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  }
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

const formatTime = (date: Date): string => {
  if (!(date instanceof Date)) date = new Date(date);
  return date.toLocaleTimeString([], {
    hour: '2-digit', minute: '2-digit',
  });
};

const getTimeAgo = (date: Date): string => {
  if (!(date instanceof Date)) date = new Date(date);
  const mins = Math.floor((Date.now() - date.getTime()) / 60000);
  if (mins < 1) return 'Just now';
  if (mins === 1) return '1 min ago';
  return `${mins} mins ago`;
};

const getPrepTimeLeft = (placedAt: Date, estimatedMins: number) => {
  if (!(placedAt instanceof Date)) placedAt = new Date(placedAt);
  const elapsed = (Date.now() - placedAt.getTime()) / 1000 / 60;
  const left = Math.max(0, estimatedMins - elapsed);
  return {
    minsLeft: Math.ceil(left),
    isOverdue: left <= 0,
    percent: Math.min(100, (elapsed / estimatedMins) * 100),
  };
};

const getStatusConfig = (status: string) => {
  switch (status) {
    case 'pending':
      return {
        label: 'Sent to Kitchen',
        desc: 'Waiting for kitchen to accept',
        icon: 'time-outline',
        color: '#FF9800',
        gradient: ['#FF9800', '#FFB74D'],
        bg: '#FFF3E0',
      };
    case 'accepted':
      return {
        label: 'Order Accepted',
        desc: 'Kitchen confirmed your order',
        icon: 'thumbs-up-outline',
        color: '#2196F3',
        gradient: ['#2196F3', '#42A5F5'],
        bg: '#E3F2FD',
      };
    case 'preparing':
      return {
        label: 'Being Prepared',
        desc: 'Chef is cooking your food',
        icon: 'restaurant-outline',
        color: '#FF7A3C',
        gradient: ['#FF7A3C', '#FF9347'],
        bg: '#FFF5F0',
      };
    case 'ready':
      return {
        label: 'Ready to Serve!',
        desc: 'Food is ready at the kitchen',
        icon: 'checkmark-circle',
        color: '#9C27B0',
        gradient: ['#9C27B0', '#BA68C8'],
        bg: '#F3E5F5',
      };
    case 'served':
      return {
        label: 'Served ✓',
        desc: 'Food has been served at your table',
        icon: 'checkmark-done',
        color: '#4CAF50',
        gradient: ['#4CAF50', '#66BB6A'],
        bg: '#E8F5E9',
      };
    default:
      return {
        label: 'Processing',
        desc: 'Please wait...',
        icon: 'ellipsis-horizontal',
        color: '#9E9E9E',
        gradient: ['#9E9E9E', '#BDBDBD'],
        bg: '#F5F5F5',
      };
  }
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
// HEADER
// ══════════════════════════════════════════════════════════════════
const SessionHeader = ({
  customerName, restaurantName, tableNumber,
  sessionDurationSecs, onBack, headerAnim,
}: {
  customerName: string; restaurantName: string; tableNumber: number;
  sessionDurationSecs: number; onBack: () => void;
  headerAnim: Animated.Value;
}) => {
  const titleName = customerDisplayName(customerName);
  const initial = titleName.charAt(0).toUpperCase();
  const translateY = headerAnim.interpolate({
    inputRange: [0, 1], outputRange: [-80, 0],
  });

  const pulseDot = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseDot, { toValue: 1.8, duration: 700, useNativeDriver: true }),
        Animated.timing(pulseDot, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  return (
    <Animated.View style={[
      styles.headerWrapper,
      { opacity: headerAnim, transform: [{ translateY }] },
    ]}>
      <LinearGradient
        colors={['#3B2514', '#5A371F', '#D4AF37']}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
        style={styles.headerGradient}
      >
        <FloatingCircle size={160} style={{ top: -50, right: -40, opacity: 0.08 }} delay={0} />
        <FloatingCircle size={90} style={{ top: 30, left: -25, opacity: 0.06 }} delay={1200} />
        <View style={styles.headerGreenBlob} />

        <View style={{ height: STATUSBAR_HEIGHT }} />

        {/* TOP ROW */}
        <View style={styles.headerTopRow}>
          <View style={styles.headerLeft}>
            <TouchableOpacity style={styles.backBtn} onPress={onBack} activeOpacity={0.8}>
              <View style={styles.backBtnInner}>
                <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
              </View>
            </TouchableOpacity>
            <LinearGradient
              colors={['rgba(255,255,255,0.25)', 'rgba(255,255,255,0.12)']}
              style={styles.profileAvatar}
            >
              <Text style={styles.profileInitial}>{initial}</Text>
            </LinearGradient>
            <View style={styles.profileNameArea}>
              <Text style={styles.profileSubText}>Dine-In Session</Text>
              <Text style={styles.profileName} numberOfLines={1}>{titleName}</Text>
              <Text style={styles.headerRestaurantSub} numberOfLines={1}>{restaurantName}</Text>
            </View>
          </View>
        </View>

        {/* LIVE + TABLE INFO ROW */}
        <View style={styles.liveInfoRow}>
          <LinearGradient
            colors={['#5A371F', '#D4AF37']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.tableNumPill}
          >
            <Text style={styles.tableNumPillLabel}>TABLE</Text>
            <Text style={styles.tableNumPillNum}>{tableNumber}</Text>
          </LinearGradient>
          <View style={styles.divider} />
          <View style={styles.liveBadge}>
            <View style={styles.liveDotWrapper}>
              <Animated.View style={[styles.liveDotPulse, { transform: [{ scale: pulseDot }] }]} />
              <View style={styles.liveDot} />
            </View>
            <Text style={styles.liveText}>LIVE SESSION</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.timerChip}>
            <Ionicons name="time-outline" size={12} color="rgba(255,255,255,0.8)" />
            <Text style={styles.timerText}>{formatDuration(sessionDurationSecs)}</Text>
          </View>
        </View>

        {/* HERO: Session status bar */}
        <View style={styles.heroStatusBar}>
          <View style={styles.heroStatusLeft}>
            <View style={styles.heroCheckIcon}>
              <Ionicons name="restaurant" size={18} color="#38ef7d" />
            </View>
            <View>
              <Text style={styles.heroStatusTitle}>Session Active</Text>
              <Text style={styles.heroStatusSub}>
                {restaurantName} • Table {tableNumber}
              </Text>
            </View>
          </View>
          <View style={styles.heroSessionTime}>
            <Text style={styles.heroSessionTimeLabel}>Duration</Text>
            <Text style={styles.heroSessionTimerValue}>
              {formatDuration(sessionDurationSecs)}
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
// SESSION STATS ROW
// ══════════════════════════════════════════════════════════════════
const SessionStatsRow = ({
  orders, sessionTotal, tableNumber, contentAnim,
}: {
  orders: SessionOrder[];
  sessionTotal: number;
  tableNumber: number;
  contentAnim: Animated.Value;
}) => {
  const translateY = contentAnim.interpolate({
    inputRange: [0, 1], outputRange: [30, 0],
  });

  return (
    <Animated.View style={[
      styles.statsSection,
      { opacity: contentAnim, transform: [{ translateY }] },
    ]}>
      <View style={styles.statsCard}>
        {[
          {
            icon: '📦', value: orders.length.toString(),
            label: 'Orders', color: '#FF7A3C',
          },
          {
            icon: '💰',
            value: `LKR ${sessionTotal.toLocaleString()}`,
            label: 'Total', color: '#2196F3',
          },
          {
            icon: '🪑', value: `#${tableNumber}`,
            label: 'Table', color: '#9C27B0',
          },
        ].map((stat, i) => (
          <React.Fragment key={i}>
            <View style={styles.statItem}>
              <Text style={styles.statEmoji}>{stat.icon}</Text>
              <Text style={[styles.statValue, { color: stat.color }]}>
                {stat.value}
              </Text>
              <Text style={styles.statLabel}>{stat.label}</Text>
            </View>
            {i < 2 && <View style={styles.statDivider} />}
          </React.Fragment>
        ))}
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// SESSION ITEMS
// ══════════════════════════════════════════════════════════════════
const SessionItems = ({
  orders,
  contentAnim,
}: {
  orders: SessionOrder[];
  contentAnim: Animated.Value;
}) => {
  const items = orders.flatMap((order) => order.items);
  if (items.length === 0) return null;

  return (
    <Animated.View style={{ opacity: contentAnim }}>
      <Text style={styles.sectionTitle}>Order Summary</Text>
      <View style={styles.sessionItemsCard}>
        {items.map((item, index) => (
          <View
            key={`${item.lineKey || item.id}-${index}`}
            style={[
              styles.sessionItemRow,
              index < items.length - 1 && styles.orderItemBorder,
            ]}
          >
            <Text style={styles.orderItemEmoji}>{item.emoji || '🍽️'}</Text>
            <View style={styles.orderItemInfo}>
              <Text style={styles.orderItemName}>{item.name}</Text>
              <Text style={styles.orderItemQty}>Qty: {item.quantity}</Text>
            </View>
            <Text style={styles.orderItemPrice}>
              LKR {(item.price * item.quantity).toLocaleString()}
            </Text>
          </View>
        ))}
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// LIVE ORDER STATUS
// ══════════════════════════════════════════════════════════════════
const LiveOrderStatus = ({
  status,
  orderId,
  contentAnim,
}: {
  status: string;
  orderId: string;
  contentAnim: Animated.Value;
}) => {
  const normalized =
    status === 'preparing'
      ? 'accepted'
      : status === 'served' || status === 'delivered'
        ? 'completed'
        : status || 'pending';
  const flow = ['pending', 'accepted', 'ready', 'completed'];
  const currentIndex = Math.max(0, flow.indexOf(normalized));
  const steps = [
    { key: 'pending', label: 'Placed', icon: 'checkmark-circle' },
    { key: 'accepted', label: 'Accepted', icon: 'thumbs-up' },
    { key: 'ready', label: 'Ready', icon: 'bag-check' },
    { key: 'completed', label: 'Completed', icon: 'checkmark-done' },
  ];

  return (
    <Animated.View style={{ opacity: contentAnim }}>
      <Text style={styles.sectionTitle}>Live Status</Text>
      <View style={styles.liveStatusCard}>
        <View style={styles.liveStatusHeader}>
          <View>
            <Text style={styles.liveStatusLabel}>LIVE ORDER</Text>
            <Text style={styles.liveStatusTitle}>
              {steps[currentIndex]?.label || 'Placed'}
            </Text>
          </View>
          <View style={styles.liveOrderIdPill}>
            <Text style={styles.liveOrderIdLabel}>ORDER ID</Text>
            <Text style={styles.liveOrderIdText}>
              #{String(orderId || '').slice(-6)}
            </Text>
          </View>
        </View>
        <View style={styles.liveStepsRow}>
          {steps.map((step, index) => {
            const done = index <= currentIndex;
            return (
              <React.Fragment key={step.key}>
                <View style={styles.liveStep}>
                  <View style={[styles.liveStepIcon, done && styles.liveStepIconDone]}>
                    <Ionicons
                      name={step.icon as any}
                      size={16}
                      color={done ? '#FFFFFF' : '#BDBDBD'}
                    />
                  </View>
                  <Text style={[styles.liveStepText, done && styles.liveStepTextDone]}>
                    {step.label}
                  </Text>
                </View>
                {index < steps.length - 1 && (
                  <View style={[styles.liveStepLine, index < currentIndex && styles.liveStepLineDone]} />
                )}
              </React.Fragment>
            );
          })}
        </View>
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// CURRENT ORDER CARD (Latest order with prep timer)
// ══════════════════════════════════════════════════════════════════
const CurrentOrderCard = ({
  order, isLatest, contentAnim,
}: {
  order: SessionOrder;
  isLatest: boolean;
  contentAnim: Animated.Value;
}) => {
  const [prepInfo, setPrepInfo] = useState(
    getPrepTimeLeft(order.placedAt, order.estimatedMins)
  );
  const progressAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const statusConfig = getStatusConfig(order.status);

  useEffect(() => {
    // Update prep time every 10 seconds
    const interval = setInterval(() => {
      setPrepInfo(getPrepTimeLeft(order.placedAt, order.estimatedMins));
    }, 10000);
    return () => clearInterval(interval);
  }, [order]);

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: prepInfo.percent / 100,
      duration: 800,
      useNativeDriver: false,
    }).start();
  }, [prepInfo.percent]);

  useEffect(() => {
    if (order.status === 'ready') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 1.02, duration: 600, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
        ])
      ).start();
    }
  }, [order.status]);

  const translateY = contentAnim.interpolate({
    inputRange: [0, 1], outputRange: [40, 0],
  });

  return (
    <Animated.View style={[
      styles.orderCardWrapper,
      {
        opacity: contentAnim,
        transform: [{ translateY }, { scale: pulseAnim }],
      },
    ]}>

      {/* Order card */}
      <View style={styles.orderCard}>
        {/* Header */}
        <LinearGradient
          colors={statusConfig.gradient as any}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
          style={styles.orderCardHeader}
        >
          <View style={styles.orderCardHeaderBgCircle} />

          <View style={styles.orderCardHeaderLeft}>
            <Ionicons name={statusConfig.icon as any} size={20} color="rgba(255,255,255,0.9)" />
            <View>
              {isLatest && (
                <Text style={styles.orderCardLatestLabel}>Latest Order</Text>
              )}
              <Text style={styles.orderCardStatus}>{statusConfig.label}</Text>
              <Text style={styles.orderCardStatusDesc}>{statusConfig.desc}</Text>
            </View>
          </View>

          <View style={styles.orderCardHeaderRight}>
            <Text style={styles.orderCardNum}>#{order.orderNumber.slice(-4)}</Text>
            <Text style={styles.orderCardTime}>{formatTime(order.placedAt)}</Text>
          </View>
        </LinearGradient>

        {/* Prep time progress (only if not served) */}
        {!['served', 'completed'].includes(order.status) && (
          <View style={styles.prepSection}>
            <View style={styles.prepInfoRow}>
              <View style={styles.prepInfoLeft}>
                <Ionicons name="time-outline" size={14} color="#9E9E9E" />
                <Text style={styles.prepLabel}>
                  {prepInfo.isOverdue
                    ? 'Should be ready soon!'
                    : `Ready in ~${prepInfo.minsLeft} min${prepInfo.minsLeft !== 1 ? 's' : ''}`}
                </Text>
              </View>
              <Text style={styles.prepPercent}>
                {Math.round(prepInfo.percent)}%
              </Text>
            </View>

            {/* Progress bar */}
            <View style={styles.progressBarBg}>
              <Animated.View
                style={[
                  styles.progressBarFill,
                  {
                    width: progressAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: ['0%', '100%'],
                    }),
                    backgroundColor: prepInfo.isOverdue
                      ? '#4CAF50'
                      : statusConfig.color,
                  },
                ]}
              />
            </View>

            <View style={styles.prepTimeRow}>
              <Text style={styles.prepTimeLabel}>
                Ordered: {formatTime(order.placedAt)}
              </Text>
              <Text style={styles.prepTimeLabel}>
                Est: {formatTime(
                  new Date(
                    new Date(order.placedAt).getTime() + order.estimatedMins * 60 * 1000
                  )
                )}
              </Text>
            </View>
          </View>
        )}

        {/* Items list */}
        <View style={styles.orderItemsList}>
          {order.items.map((item, i) => (
            <View
              key={item.id}
              style={[
                styles.orderItem,
                i < order.items.length - 1 && styles.orderItemBorder,
              ]}
            >
              <Text style={styles.orderItemEmoji}>
                {(() => {
                  const raw = String((item as any)?.image || '').trim();
                  if (!raw) return '🍽️';
                  if (/^https?:/i.test(raw)) return '🍽️';
                  if (raw.includes('/')) return '🍽️';
                  return raw;
                })()}
              </Text>
              <View style={styles.orderItemInfo}>
                <Text style={styles.orderItemName} numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={styles.orderItemMeta}>
                  <View style={[
                    styles.portionBadge,
                    item.portion === 'half' ? styles.portionHalf : styles.portionFull,
                  ]}>
                    <Text style={styles.portionText}>
                      {item.portion === 'half' ? '½ Half' : 'Full'}
                    </Text>
                  </View>
                  <Text style={styles.orderItemQty}>× {item.quantity}</Text>
                </View>
              </View>
              <Text style={styles.orderItemPrice}>
                LKR {(item.price * item.quantity).toLocaleString()}
              </Text>
            </View>
          ))}
        </View>

        {/* Order total */}
        <View style={styles.orderTotalRow}>
          <View style={styles.orderTotalLeft}>
            <Text style={styles.orderTotalLabel}>Order Total</Text>
            {order.note && (
              <Text style={styles.orderNote}>📝 {order.note}</Text>
            )}
          </View>
          <Text style={styles.orderTotalValue}>
            LKR {order.total.toLocaleString()}
          </Text>
        </View>
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// ADD MORE ITEMS SECTION
// ══════════════════════════════════════════════════════════════════
const AddMoreSection = ({
  onAddMore, contentAnim,
}: { onAddMore: () => void; contentAnim: Animated.Value }) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.02, duration: 1500, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const translateY = contentAnim.interpolate({
    inputRange: [0, 1], outputRange: [30, 0],
  });

  return (
    <Animated.View style={[
      styles.addMoreSection,
      { opacity: contentAnim, transform: [{ translateY }] },
    ]}>
      <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
        <TouchableOpacity onPress={onAddMore} activeOpacity={0.88}>
          <LinearGradient
            colors={['#3B2514', '#5A371F', '#D4AF37']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.addMoreBtn}
          >
            <View style={styles.addMoreIconCircle}>
              <Ionicons name="restaurant" size={22} color="#5A371F" />
            </View>
            <View style={styles.addMoreTextContent}>
              <Text style={styles.addMoreTitle}>Want something more?</Text>
              <Text style={styles.addMoreSub}>
                Browse menu & add to your session
              </Text>
            </View>
            <View style={styles.addMoreArrow}>
              <Ionicons name="add" size={20} color="#FFFFFF" />
            </View>
          </LinearGradient>
        </TouchableOpacity>
      </Animated.View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// SESSION TIMELINE
// ══════════════════════════════════════════════════════════════════
const SessionTimeline = ({
  orders, contentAnim,
}: { orders: SessionOrder[]; contentAnim: Animated.Value }) => {
  const translateY = contentAnim.interpolate({
    inputRange: [0, 1], outputRange: [40, 0],
  });

  return (
    <Animated.View style={[
      styles.timelineSection,
      { opacity: contentAnim, transform: [{ translateY }] },
    ]}>
      <Text style={styles.sectionTitle}>Session Timeline</Text>
      <View style={styles.timelineCard}>
        {orders.map((order, index) => {
          const statusConf = getStatusConfig(order.status);
          const isLast = index === orders.length - 1;

          return (
            <View key={order.id} style={styles.timelineItem}>
              {/* Left: dot + line */}
              <View style={styles.timelineIndicator}>
                <LinearGradient
                  colors={statusConf.gradient as any}
                  style={styles.timelineDot}
                >
                  <Ionicons name={statusConf.icon as any} size={12} color="#FFFFFF" />
                </LinearGradient>
                {!isLast && (
                  <View style={styles.timelineLine} />
                )}
              </View>

              {/* Right: content */}
              <View style={styles.timelineContent}>
                <View style={styles.timelineHeader}>
                  <Text style={styles.timelineOrderNum}>
                    Order #{index + 1}
                  </Text>
                  <Text style={styles.timelineTime}>
                    {formatTime(order.placedAt)}
                  </Text>
                </View>
                <View style={[
                  styles.timelineStatusBadge,
                  { backgroundColor: statusConf.bg },
                ]}>
                  <Text style={[
                    styles.timelineStatusText,
                    { color: statusConf.color },
                  ]}>
                    {statusConf.label}
                  </Text>
                </View>
                <Text style={styles.timelineItemsText}>
                  {order.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')}
                </Text>
                <Text style={styles.timelineTotal}>
                  LKR {order.total.toLocaleString()}
                </Text>
              </View>
            </View>
          );
        })}
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// REQUEST BILL SECTION
// ══════════════════════════════════════════════════════════════════
const RequestBillSection = ({
  orders, sessionTotal, tableNumber,
  onRequestBill, billRequested, contentAnim,
}: {
  orders: SessionOrder[];
  sessionTotal: number;
  tableNumber: number;
  onRequestBill: () => void;
  billRequested: boolean;
  contentAnim: Animated.Value;
}) => {
  const translateY = contentAnim.interpolate({
    inputRange: [0, 1], outputRange: [50, 0],
  });

  const grandTotal = sessionTotal;

  return (
    <Animated.View style={[
      styles.billSection,
      { opacity: contentAnim, transform: [{ translateY }] },
    ]}>
      <Text style={styles.sectionTitle}>Session Bill</Text>

      <View style={styles.billCard}>
        {/* Bill header */}
        <View style={styles.billHeader}>
          <View style={styles.billHeaderLeft}>
            <Ionicons name="receipt-outline" size={18} color="#FF7A3C" />
            <Text style={styles.billHeaderTitle}>Table {tableNumber} Bill</Text>
          </View>
          <Text style={styles.billHeaderOrders}>
            {orders.length} order{orders.length !== 1 ? 's' : ''}
          </Text>
        </View>

        {/* Orders breakdown */}
        {orders.map((order, i) => (
          <View key={order.id} style={styles.billOrderRow}>
            <Text style={styles.billOrderLabel}>
              Order #{i + 1} ({getTimeAgo(order.placedAt)})
            </Text>
            <Text style={styles.billOrderAmount}>
              LKR {order.total.toLocaleString()}
            </Text>
          </View>
        ))}

        <View style={styles.billDivider} />

        {/* Totals */}
        <View style={styles.billTotalRow}>
          <Text style={styles.billTotalLabel}>Grand Total</Text>
          <View style={styles.billTotalRight}>
            <Text style={styles.billTotalCurrency}>LKR</Text>
            <Text style={styles.billTotalAmount}>
              {grandTotal.toLocaleString()}
            </Text>
          </View>
        </View>

        {/* Request bill button */}
        <TouchableOpacity
          onPress={onRequestBill}
          activeOpacity={billRequested ? 1 : 0.85}
          disabled={billRequested}
          style={styles.requestBillBtnWrapper}
        >
          <LinearGradient
            colors={billRequested
              ? ['#4CAF50', '#66BB6A']
              : ['#3B2514', '#5A371F', '#D4AF37']}
            start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
            style={styles.requestBillBtn}
          >
            <View style={styles.requestBillIconCircle}>
              <Ionicons
                name={billRequested ? 'checkmark' : 'receipt'}
                size={18}
                color={billRequested ? '#4CAF50' : '#5A371F'}
              />
            </View>
            <Text style={styles.requestBillText}>
              {billRequested ? 'Bill Requested ✓' : 'Request Bill'}
            </Text>
            {!billRequested && (
              <View style={styles.requestBillAmount}>
                <Text style={styles.requestBillCurrency}>LKR</Text>
                <Text style={styles.requestBillAmountText}>
                  {grandTotal.toLocaleString()}
                </Text>
              </View>
            )}
          </LinearGradient>
        </TouchableOpacity>

        {billRequested && (
          <View style={styles.billRequestedNote}>
            <Ionicons name="information-circle-outline" size={16} color="#4CAF50" />
            <Text style={styles.billRequestedNoteText}>
              Waiter has been notified. They&apos;ll come to your table shortly.
            </Text>
          </View>
        )}
      </View>
    </Animated.View>
  );
};

// ══════════════════════════════════════════════════════════════════
// MAIN SCREEN
// ══════════════════════════════════════════════════════════════════
export default function DineInSessionScreen() {
  const router = useRouter();
  const {
    activeSession, sessionDurationSecs, isSessionActive,
    sessionTotal, requestBill, endSession, customerName,
    latestOrder, orderStatus, lastOrderId,
  } = useCart();

  const [billRequested, setBillRequested] = useState(false);
  const completionAlertShown = useRef(false);

  const headerAnim = useRef(new Animated.Value(0)).current;
  const contentAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(120, [
      Animated.spring(headerAnim, {
        toValue: 1, friction: 8, tension: 50, useNativeDriver: true,
      }),
      Animated.timing(contentAnim, {
        toValue: 1, duration: 400, useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handleRequestBill = async () => {
    Alert.alert(
      'Request Bill?',
      `Your total is LKR ${sessionTotal.toLocaleString()}. Request bill from waiter?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Request Bill',
          onPress: async () => {
            try {
              await requestBill();
              setBillRequested(true);
            } catch (error: any) {
              Alert.alert(
                'Request Failed',
                error?.message || 'Could not request bill. Please try again.',
              );
            }
          },
        },
      ]
    );
  };

  useEffect(() => {
    const status = String(orderStatus || latestOrder?.status || '')
      .toLowerCase()
      .trim();
    if (!['completed', 'served', 'delivered'].includes(status)) return;
    if (completionAlertShown.current) return;
    completionAlertShown.current = true;

    Alert.alert('Order Complete', 'Your order is complete.', [
      {
        text: 'OK',
        onPress: async () => {
          await endSession();
          router.replace('/');
        },
      },
    ]);
  }, [orderStatus, latestOrder?.status, endSession, router]);

  const handleEndSession = async () => {
    Alert.alert(
      'End Session?',
      'Are you sure you want to end this dine-in session?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'End Session',
          style: 'destructive',
          onPress: async () => {
            await endSession();
            router.push('/menu');
          },
        },
      ]
    );
  };

  if (!isSessionActive || !activeSession) {
    return (
      <View style={styles.noSessionWrapper}>
        <LinearGradient
          colors={['#0D1B2A', '#1B2A3B']}
          style={styles.noSessionGrad}
        >
          <Ionicons name="restaurant-outline" size={64} color="rgba(255,255,255,0.2)" />
          <Text style={styles.noSessionTitle}>No Active Session</Text>
          <Text style={styles.noSessionSub}>
            Scan a table QR code to start your dine-in session
          </Text>
          <TouchableOpacity
            style={styles.noSessionBtn}
            onPress={() => router.push('/dinein/scan' as any)}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={['#11998e', '#38ef7d']}
              start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
              style={styles.noSessionBtnGrad}
            >
              <Ionicons name="qr-code-outline" size={18} color="#FFFFFF" />
              <Text style={styles.noSessionBtnText}>Scan QR Code</Text>
            </LinearGradient>
          </TouchableOpacity>
        </LinearGradient>
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <StatusBar translucent backgroundColor="transparent" barStyle="light-content" />

      {/* HEADER */}
      <SessionHeader
        customerName={customerName || activeSession.customerName}
        restaurantName={activeSession.restaurantName}
        tableNumber={activeSession.tableNumber}
        sessionDurationSecs={sessionDurationSecs}
        onBack={() => router.back()}
        headerAnim={headerAnim}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* STATS */}
        <SessionStatsRow
          orders={activeSession.orders}
          sessionTotal={sessionTotal}
          tableNumber={activeSession.tableNumber}
          contentAnim={contentAnim}
        />

        {latestOrder && (
          <LiveOrderStatus
            status={orderStatus || latestOrder.status}
            orderId={lastOrderId || latestOrder.orderNumber}
            contentAnim={contentAnim}
          />
        )}

        {activeSession.orders.length === 0 && (
          <Animated.View style={[styles.noOrdersCard, { opacity: contentAnim }]}>
            <Text style={styles.noOrdersEmoji}>🍽️</Text>
            <Text style={styles.noOrdersTitle}>No orders yet</Text>
            <Text style={styles.noOrdersSub}>
              Browse the menu and place your first order!
            </Text>
          </Animated.View>
        )}

        <SessionItems
          orders={activeSession.orders}
          contentAnim={contentAnim}
        />

        {/* ADD MORE */}
        <AddMoreSection
          onAddMore={() => router.push('/menu')}
          contentAnim={contentAnim}
        />

        {/* BILL */}
        {activeSession.orders.length > 0 && (
          <RequestBillSection
            orders={activeSession.orders}
            sessionTotal={sessionTotal}
            tableNumber={activeSession.tableNumber}
            onRequestBill={handleRequestBill}
            billRequested={billRequested}
            contentAnim={contentAnim}
          />
        )}

        {/* End session */}
        {billRequested && (
          <Animated.View style={[styles.endSessionWrapper, { opacity: contentAnim }]}>
            <TouchableOpacity
              style={styles.endSessionBtn}
              onPress={handleEndSession}
              activeOpacity={0.8}
            >
              <Ionicons name="close-circle-outline" size={18} color="#FF5252" />
              <Text style={styles.endSessionText}>End Session</Text>
            </TouchableOpacity>
          </Animated.View>
        )}

        <View style={{ height: 100 }} />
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
  headerGradient: { paddingHorizontal: 20, paddingBottom: 20, overflow: 'hidden' },
  headerCurve: {
    position: 'absolute', bottom: -1, left: 0, right: 0,
    height: 20, backgroundColor: '#F5F6FA',
    borderTopLeftRadius: 20, borderTopRightRadius: 20,
  },
  headerGreenBlob: {
    position: 'absolute', width: 180, height: 180, borderRadius: 90,
    backgroundColor: 'rgba(212,175,55,0.12)', bottom: -40, right: -40,
  },
  headerTopRow: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', marginTop: 12, marginBottom: 14,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  backBtn: { width: 40, height: 40, borderRadius: 12, overflow: 'hidden' },
  backBtnInner: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: 12,
  },
  profileAvatar: {
    width: 42, height: 42, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)',
  },
  profileInitial: { fontSize: 17, fontWeight: '800', color: '#FFFFFF' },
  profileNameArea: { flex: 1 },
  profileSubText: { fontSize: 10, color: 'rgba(255,255,255,0.6)', marginBottom: 1 },
  profileName: { fontSize: 15, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.3 },
  headerRestaurantSub: {
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
    maxWidth: SCREEN_WIDTH * 0.55,
  },

  // Live info row
  liveInfoRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14,
  },
  tableNumPill: {
    paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12,
    alignItems: 'center',
  },
  tableNumPillLabel: { fontSize: 7, fontWeight: '800', color: 'rgba(255,255,255,0.75)', letterSpacing: 1 },
  tableNumPillNum: { fontSize: 18, fontWeight: '800', color: '#FFFFFF', lineHeight: 20 },
  divider: { width: 1, height: 12, backgroundColor: 'rgba(255,255,255,0.25)' },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  liveDotWrapper: { width: 12, height: 12, alignItems: 'center', justifyContent: 'center' },
  liveDotPulse: {
    position: 'absolute', width: 12, height: 12, borderRadius: 6,
    backgroundColor: 'rgba(212,175,55,0.4)',
  },
  liveDot: { width: 7, height: 7, borderRadius: 3.5, backgroundColor: '#D4AF37' },
  liveText: { fontSize: 11, fontWeight: '800', color: '#D4AF37', letterSpacing: 0.5 },
  timerChip: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10, flex: 1,
  },
  timerText: {
    fontSize: 14, fontWeight: '700', color: '#FFFFFF',
    fontVariant: ['tabular-nums'],
  },

  // Hero status bar
  heroStatusBar: {
    flexDirection: 'row', alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 14, paddingHorizontal: 14, paddingVertical: 10,
    justifyContent: 'space-between',
  },
  heroStatusLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  heroCheckIcon: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(212,175,55,0.18)',
    alignItems: 'center', justifyContent: 'center',
  },
  heroStatusTitle: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  heroStatusSub: { fontSize: 11, color: 'rgba(255,255,255,0.65)', marginTop: 2 },
  heroSessionTime: { alignItems: 'flex-end' },
  heroSessionTimeLabel: { fontSize: 10, color: 'rgba(255,255,255,0.5)' },
  heroSessionTimerValue: {
    fontSize: 18, fontWeight: '800', color: '#D4AF37',
    fontVariant: ['tabular-nums'],
  },

  // Scroll
  scroll: { flex: 1, marginTop: -8 },
  scrollContent: { paddingTop: 16, paddingHorizontal: 16 },
  sectionTitle: {
    fontSize: 15, fontWeight: '700', color: '#212121',
    marginBottom: 10, letterSpacing: -0.2,
  },

  // Stats
  statsSection: { marginBottom: 20 },
  statsCard: {
    flexDirection: 'row', backgroundColor: '#FFFFFF',
    borderRadius: 18, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  statItem: { flex: 1, alignItems: 'center', gap: 3 },
  statEmoji: { fontSize: 18, marginBottom: 2 },
  statValue: { fontSize: 14, fontWeight: '800' },
  statLabel: { fontSize: 10, color: '#9E9E9E' },
  statDivider: { width: 1, height: '80%', backgroundColor: '#F0F0F0', alignSelf: 'center' },

  sessionItemsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    paddingHorizontal: 14,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  sessionItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 10,
  },
  liveStatusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  liveStatusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  liveStatusLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#D4AF37',
    letterSpacing: 1,
  },
  liveStatusTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#3B2514',
    marginTop: 2,
  },
  liveOrderIdPill: {
    backgroundColor: '#FFF8E1',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
    alignItems: 'flex-end',
  },
  liveOrderIdLabel: { fontSize: 8, fontWeight: '700', color: '#9E8A55' },
  liveOrderIdText: { fontSize: 13, fontWeight: '800', color: '#5A371F' },
  liveStepsRow: { flexDirection: 'row', alignItems: 'flex-start' },
  liveStep: { alignItems: 'center', width: 58 },
  liveStepIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#EEEEEE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveStepIconDone: { backgroundColor: '#5A371F' },
  liveStepText: {
    fontSize: 9,
    fontWeight: '600',
    color: '#BDBDBD',
    marginTop: 5,
    textAlign: 'center',
  },
  liveStepTextDone: { color: '#5A371F', fontWeight: '800' },
  liveStepLine: {
    flex: 1,
    height: 3,
    backgroundColor: '#EEEEEE',
    marginTop: 14,
    marginHorizontal: -4,
  },
  liveStepLineDone: { backgroundColor: '#D4AF37' },

  // Order card
  orderCardWrapper: { marginBottom: 16 },
  orderCard: {
    backgroundColor: '#FFFFFF', borderRadius: 20, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06, shadowRadius: 10, elevation: 3,
  },
  orderCardHeader: {
    flexDirection: 'row', alignItems: 'center',
    padding: 14, gap: 10, overflow: 'hidden',
  },
  orderCardHeaderBgCircle: {
    position: 'absolute', width: 80, height: 80, borderRadius: 40,
    backgroundColor: 'rgba(255,255,255,0.1)', right: -20, top: -20,
  },
  orderCardHeaderLeft: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10,
  },
  orderCardLatestLabel: {
    fontSize: 9, fontWeight: '700', color: 'rgba(255,255,255,0.7)',
    textTransform: 'uppercase', letterSpacing: 0.5,
  },
  orderCardStatus: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
  orderCardStatusDesc: { fontSize: 11, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  orderCardHeaderRight: { alignItems: 'flex-end' },
  orderCardNum: { fontSize: 13, fontWeight: '700', color: 'rgba(255,255,255,0.9)' },
  orderCardTime: { fontSize: 11, color: 'rgba(255,255,255,0.7)', marginTop: 2 },

  // Prep section
  prepSection: { padding: 14, borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  prepInfoRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8,
  },
  prepInfoLeft: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  prepLabel: { fontSize: 12, color: '#757575', fontWeight: '500' },
  prepPercent: { fontSize: 12, fontWeight: '700', color: '#212121' },
  progressBarBg: {
    height: 6, backgroundColor: '#F0F0F0',
    borderRadius: 3, overflow: 'hidden', marginBottom: 6,
  },
  progressBarFill: { height: '100%', borderRadius: 3 },
  prepTimeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  prepTimeLabel: { fontSize: 10, color: '#BDBDBD' },

  // Order items
  orderItemsList: { padding: 14 },
  orderItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10, gap: 10,
  },
  orderItemBorder: { borderBottomWidth: 1, borderBottomColor: '#F5F5F5' },
  orderItemEmoji: { fontSize: 22, width: 32, textAlign: 'center' },
  orderItemInfo: { flex: 1 },
  orderItemName: { fontSize: 14, fontWeight: '600', color: '#212121', marginBottom: 4 },
  orderItemMeta: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  portionBadge: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6 },
  portionHalf: { backgroundColor: '#E3F2FD' },
  portionFull: { backgroundColor: '#E8F5E9' },
  portionText: { fontSize: 10, fontWeight: '700', color: '#424242' },
  orderItemQty: { fontSize: 12, color: '#9E9E9E' },
  orderItemPrice: { fontSize: 14, fontWeight: '700', color: '#FF7A3C' },

  // Order total
  orderTotalRow: {
    flexDirection: 'row', alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 14, paddingBottom: 14, paddingTop: 8,
    borderTopWidth: 1.5, borderTopColor: '#F0F0F0',
  },
  orderTotalLeft: { flex: 1 },
  orderTotalLabel: { fontSize: 15, fontWeight: '700', color: '#212121' },
  orderNote: { fontSize: 11, color: '#9E9E9E', marginTop: 3, fontStyle: 'italic' },
  orderTotalValue: { fontSize: 18, fontWeight: '800', color: '#FF7A3C' },

  // Add more
  addMoreSection: { marginBottom: 20 },
  addMoreBtn: {
    borderRadius: 18, overflow: 'hidden',
    shadowColor: '#D4AF37', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25, shadowRadius: 12, elevation: 8,
  },
  addMoreIconCircle: {
    width: 44, height: 44, borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center', justifyContent: 'center',
  },
  addMoreTextContent: { flex: 1, paddingHorizontal: 4 },
  addMoreTitle: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  addMoreSub: { fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  addMoreArrow: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    alignItems: 'center', justifyContent: 'center',
  },

  // Timeline
  timelineSection: { marginBottom: 20 },
  timelineCard: {
    backgroundColor: '#FFFFFF', borderRadius: 18, padding: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  timelineItem: { flexDirection: 'row', gap: 14 },
  timelineIndicator: { alignItems: 'center', width: 28 },
  timelineDot: {
    width: 28, height: 28, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center',
  },
  timelineLine: {
    width: 2, flex: 1, backgroundColor: '#F0F0F0',
    marginVertical: 4, minHeight: 20,
  },
  timelineContent: { flex: 1, paddingBottom: 20 },
  timelineHeader: {
    flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6,
  },
  timelineOrderNum: { fontSize: 14, fontWeight: '700', color: '#212121' },
  timelineTime: { fontSize: 12, color: '#9E9E9E' },
  timelineStatusBadge: {
    alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 3,
    borderRadius: 8, marginBottom: 5,
  },
  timelineStatusText: { fontSize: 11, fontWeight: '700' },
  timelineItemsText: { fontSize: 12, color: '#9E9E9E', marginBottom: 3 },
  timelineTotal: { fontSize: 13, fontWeight: '700', color: '#FF7A3C' },

  // Bill section
  billSection: { marginBottom: 20 },
  billCard: {
    backgroundColor: '#FFFFFF', borderRadius: 18, overflow: 'hidden',
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  billHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 14,
    borderBottomWidth: 1, borderBottomColor: '#F5F5F5',
  },
  billHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  billHeaderTitle: { fontSize: 15, fontWeight: '700', color: '#212121' },
  billHeaderOrders: { fontSize: 13, color: '#9E9E9E' },
  billOrderRow: {
    flexDirection: 'row', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 8,
  },
  billOrderLabel: { fontSize: 13, color: '#757575' },
  billOrderAmount: { fontSize: 13, fontWeight: '600', color: '#424242' },
  billDivider: { height: 1.5, backgroundColor: '#F0F0F0', marginHorizontal: 16, marginVertical: 8 },
  billTotalRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingBottom: 16,
  },
  billTotalLabel: { fontSize: 17, fontWeight: '800', color: '#212121' },
  billTotalRight: { flexDirection: 'row', alignItems: 'baseline', gap: 4 },
  billTotalCurrency: { fontSize: 13, fontWeight: '600', color: '#9E9E9E' },
  billTotalAmount: { fontSize: 26, fontWeight: '800', color: '#FF7A3C' },
  requestBillBtnWrapper: { marginHorizontal: 16, marginBottom: 16, borderRadius: 16, overflow: 'hidden' },
  requestBillBtn: {
    flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', height: 56,
    paddingHorizontal: 16, borderRadius: 16,
    shadowColor: '#5A371F', shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25, shadowRadius: 12, elevation: 8,
  },
  requestBillIconCircle: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.95)',
    alignItems: 'center', justifyContent: 'center',
  },
  requestBillText: { flex: 1, fontSize: 16, fontWeight: '700', color: '#FFFFFF', paddingLeft: 10 },
  requestBillAmount: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  requestBillCurrency: { fontSize: 11, fontWeight: '600', color: 'rgba(255,255,255,0.85)' },
  requestBillAmountText: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  billRequestedNote: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 8,
    marginHorizontal: 16, marginBottom: 16,
    backgroundColor: '#E8F5E9', borderRadius: 12, padding: 12,
  },
  billRequestedNoteText: { fontSize: 13, color: '#2E7D32', flex: 1, lineHeight: 18 },

  // End session
  endSessionWrapper: { marginBottom: 20 },
  endSessionBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, height: 48, borderRadius: 14,
    backgroundColor: '#FFEBEE',
    borderWidth: 1.5, borderColor: '#FFCDD2',
  },
  endSessionText: { fontSize: 15, fontWeight: '700', color: '#FF5252' },

  // No orders
  noOrdersCard: {
    alignItems: 'center', backgroundColor: '#FFFFFF',
    borderRadius: 18, padding: 32, marginBottom: 16,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04, shadowRadius: 8, elevation: 2,
  },
  noOrdersEmoji: { fontSize: 48, marginBottom: 12 },
  noOrdersTitle: { fontSize: 17, fontWeight: '700', color: '#212121', marginBottom: 6 },
  noOrdersSub: { fontSize: 13, color: '#9E9E9E', textAlign: 'center' },

  // No session
  noSessionWrapper: { flex: 1 },
  noSessionGrad: {
    flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40,
  },
  noSessionTitle: {
    fontSize: 24, fontWeight: '800', color: '#FFFFFF',
    marginTop: 20, marginBottom: 8,
  },
  noSessionSub: {
    fontSize: 15, color: 'rgba(255,255,255,0.6)',
    textAlign: 'center', lineHeight: 22, marginBottom: 32,
  },
  noSessionBtn: { borderRadius: 16, overflow: 'hidden' },
  noSessionBtnGrad: {
    flexDirection: 'row', alignItems: 'center', gap: 10,
    paddingHorizontal: 28, paddingVertical: 14,
  },
  noSessionBtnText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
});
